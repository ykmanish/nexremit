// Creates a demo login with sample accounts and records so the dashboard has data.
//   npm run seed:demo
// It writes to a separate database (MONGODB_DEMO_DB, default "remit_demo") so it can
// never mix sample data into real records. To browse it locally, set
// MONGODB_DB=remit_demo in .env.local and restart the dev server.
// Demo login (local development only):
//   email:    demo@nexarrow.test
//   password: DemoRemit2026
import dns from "node:dns";
import bcrypt from "bcryptjs";
import { MongoClient } from "mongodb";

const DEMO_EMAIL = "demo@nexarrow.test";
const DEMO_PASSWORD = "DemoRemit2026";
const DB_NAME = process.env.MONGODB_DEMO_DB || "remit_demo";

if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. Run with: npm run seed:demo");
  process.exit(1);
}
if (DB_NAME === (process.env.MONGODB_DB || "remit") && !process.argv.includes("--force")) {
  console.error(`Refusing to seed demo data into the app's main database "${DB_NAME}". Pass --force if you really mean it.`);
  process.exit(1);
}
if (process.env.MONGODB_DNS_SERVERS) dns.setServers(process.env.MONGODB_DNS_SERVERS.split(",").map((s) => s.trim()));

const client = await new MongoClient(process.env.MONGODB_URI, { appName: "nexarrow-remit-seed" }).connect();
const db = client.db(DB_NAME);
const nextId = async (name) =>
  (await db.collection("counters").findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" }))
    .seq;
const stamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);

try {
  const old = await db.collection("users").findOne({ email: DEMO_EMAIL });
  if (old) {
    await db.collection("transactions").deleteMany({ user_id: old.id });
    await db.collection("accounts").deleteMany({ user_id: old.id });
    await db.collection("users").deleteOne({ id: old.id });
  }

  const userId = await nextId("users");
  await db.collection("users").insertOne({
    id: userId,
    name: "Mayur Demo",
    email: DEMO_EMAIL,
    password_hash: bcrypt.hashSync(DEMO_PASSWORD, 10),
    created_at: stamp(),
  });

  const fy = (() => {
    const d = new Date();
    const start = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
    return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
  })();

  const addAccount = async (holder, platform, exhausted = 0, opening = 0) => {
    const id = await nextId("accounts");
    await db.collection("accounts").insertOne({
      id,
      user_id: userId,
      holder_name: holder,
      platform,
      free_limit: 1000000,
      limit_exhausted: exhausted,
      opening_used: opening,
      limit_fy: fy,
      created_at: stamp(),
    });
    return id;
  };

  const mayurWise = await addAccount("Mayur", "Wise");
  const mayurSkrill = await addAccount("Mayur", "Skrill", 1, 1000000);
  const priyaWise = await addAccount("Priya", "Wise", 0, 250000);

  const r2 = (n) => Math.round(n * 100) / 100;
  const r4 = (n) => Math.round(n * 10000) / 10000;

  async function add(account, remitDate, inr, rate, tds, price, sell, receivedDate) {
    const eur = r2((inr - tds) / rate);
    const usdt = price ? r4(eur / price) : null;
    await db.collection("transactions").insertOne({
      id: await nextId("transactions"),
      user_id: userId,
      account_id: account,
      remit_date: remitDate,
      inr_amount: inr,
      eur_inr_rate: rate,
      tds_applied: tds ? 1 : 0,
      tds_amount: tds,
      eur_received: eur,
      status: price ? "completed" : "in_progress",
      usdt_price_eur: price || null,
      usdt_received: usdt,
      usdt_sell_inr: price ? sell : null,
      inr_final: price ? r2(usdt * sell) : null,
      received_date: receivedDate,
      notes: null,
      created_at: stamp(),
      completed_at: receivedDate,
    });
  }

  const d = (offsetDays) => {
    const t = new Date();
    t.setDate(t.getDate() - offsetDays);
    return t.toISOString().slice(0, 10);
  };

  await add(mayurWise, d(170), 200000, 96.4, 0, 0.912, 92.1, d(167));
  await add(mayurWise, d(150), 250000, 97.1, 0, 0.905, 92.6, d(148));
  await add(priyaWise, d(128), 180000, 97.8, 0, 0.9, 92.9, d(125));
  await add(mayurWise, d(104), 300000, 98.2, 0, 0.893, 93.4, d(101));
  await add(priyaWise, d(86), 220000, 98.9, 0, 0.887, 94.0, d(84));
  await add(mayurSkrill, d(66), 150000, 99.4, 30000, 0.879, 94.6, d(63));
  await add(mayurWise, d(45), 200000, 99.8, 0, 0.872, 95.2, d(42));
  await add(priyaWise, d(24), 160000, 100.3, 0, 0.866, 95.6, d(21));
  await add(mayurSkrill, d(9), 120000, 100.9, 24000, 0.861, 96.0, d(6));
  await add(mayurWise, d(2), 50000, 101.2, 0, 0, 0, null);

  console.log(`Seeded demo user ${DEMO_EMAIL} with 3 accounts and 10 records in database "${DB_NAME}".`);
} finally {
  await client.close();
}
