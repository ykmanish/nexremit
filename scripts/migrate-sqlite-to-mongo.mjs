// Copies users, remittance accounts and records from the old SQLite file into MongoDB.
//
//   node --env-file=.env.local scripts/migrate-sqlite-to-mongo.mjs [sqlite-path] [--dry-run] [--include-demo]
//
// - Keeps every numeric id, so sessions and links keep working, and keeps password
//   hashes, so everyone logs in with the same password.
// - Safe to run again: documents are upserted by id.
// - Skips the seeded demo login (demo@nexarrow.test) unless --include-demo is passed.
import dns from "node:dns";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { MongoClient } from "mongodb";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const includeDemo = args.includes("--include-demo");
const file = args.find((a) => !a.startsWith("--")) ?? path.join(process.cwd(), "data", "remit.db");
const DEMO_EMAIL = "demo@nexarrow.test";

if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. Run with: node --env-file=.env.local scripts/migrate-sqlite-to-mongo.mjs");
  process.exit(1);
}
if (process.env.MONGODB_DNS_SERVERS) dns.setServers(process.env.MONGODB_DNS_SERVERS.split(",").map((s) => s.trim()));

const sqlite = new DatabaseSync(file, { readOnly: true });
const all = (sql, ...params) => sqlite.prepare(sql).all(...params).map((r) => ({ ...r }));

const users = all("SELECT * FROM users ORDER BY id").filter((u) => includeDemo || u.email.toLowerCase() !== DEMO_EMAIL);
const keep = new Set(users.map((u) => u.id));
const accounts = all("SELECT * FROM accounts ORDER BY id").filter((a) => keep.has(a.user_id));
const transactions = all("SELECT * FROM transactions ORDER BY id").filter((t) => keep.has(t.user_id));
const skipped = all("SELECT COUNT(*) AS n FROM users")[0].n - users.length;

console.log(`From ${file}:`);
console.log(`  ${users.length} users, ${accounts.length} accounts, ${transactions.length} records${skipped ? ` (skipping ${skipped} demo user)` : ""}`);
for (const u of users) {
  const n = transactions.filter((t) => t.user_id === u.id).length;
  console.log(`  user #${u.id} ${u.name}: ${accounts.filter((a) => a.user_id === u.id).length} accounts, ${n} records`);
}
if (dryRun) {
  console.log("Dry run: nothing written.");
  process.exit(0);
}

const client = new MongoClient(process.env.MONGODB_URI, { appName: "nexarrow-remit-migrate" });
await client.connect();
try {
  const db = client.db(process.env.MONGODB_DB || "remit");
  await Promise.all([
    db.collection("users").createIndex({ id: 1 }, { unique: true }),
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("accounts").createIndex({ id: 1 }, { unique: true }),
    db.collection("accounts").createIndex({ user_id: 1 }),
    db.collection("transactions").createIndex({ id: 1 }, { unique: true }),
    db.collection("transactions").createIndex({ user_id: 1, remit_date: -1, id: -1 }),
    db.collection("transactions").createIndex({ account_id: 1 }),
  ]);

  const upsertAll = async (name, docs) => {
    if (!docs.length) return 0;
    const res = await db
      .collection(name)
      .bulkWrite(docs.map((doc) => ({ replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true } })));
    return res.upsertedCount + res.modifiedCount + res.matchedCount - res.modifiedCount;
  };

  const wrote = {
    users: await upsertAll("users", users.map((u) => ({ ...u, email: u.email.toLowerCase() }))),
    accounts: await upsertAll("accounts", accounts),
    transactions: await upsertAll("transactions", transactions),
  };

  // New ids continue after the highest one copied (or already in Mongo).
  for (const name of ["users", "accounts", "transactions"]) {
    const top = await db.collection(name).find({}, { projection: { id: 1 } }).sort({ id: -1 }).limit(1).next();
    const seq = top?.id ?? 0;
    await db.collection("counters").updateOne({ _id: name }, { $max: { seq } }, { upsert: true });
  }

  const counts = {};
  for (const name of ["users", "accounts", "transactions"]) counts[name] = await db.collection(name).countDocuments();
  console.log("Written:", wrote);
  console.log("Now in MongoDB:", counts);
} finally {
  await client.close();
}
