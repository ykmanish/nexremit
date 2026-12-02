// Creates a demo investor login for the investor portal, with payouts and an
// investment record waiting to be signed, so signing and saved signatures can be tried.
//   npm run seed:portal-demo
// It writes to the demo database (MONGODB_DEMO_DB, default "remit_demo"), under the
// demo owner made by `npm run seed:demo`. Running it again resets the demo investor:
// their records and saved signature are wiped and fresh ones are added.
// Demo investor login (demo database only):
//   email:    demo@nexarrow.com
//   password: demo123
import crypto from "node:crypto";
import dns from "node:dns";
import bcrypt from "bcryptjs";
import { MongoClient } from "mongodb";

const OWNER_EMAIL = "demo@nexarrow.test";
const EMAIL = "demo@nexarrow.com";
const PASSWORD = "demo123";
const HOLDER = "Demo Investor";
const DB_NAME = process.env.MONGODB_DEMO_DB || "remit_demo";

if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. Run with: npm run seed:portal-demo");
  process.exit(1);
}
if (DB_NAME === (process.env.MONGODB_DB || "remit") && !process.argv.includes("--force")) {
  console.error(`Refusing to seed demo data into the app's main database "${DB_NAME}". Pass --force if you really mean it.`);
  process.exit(1);
}
if (process.env.MONGODB_DNS_SERVERS) dns.setServers(process.env.MONGODB_DNS_SERVERS.split(",").map((s) => s.trim()));

const client = await new MongoClient(process.env.MONGODB_URI, { appName: "nexarrow-remit-seed" }).connect();
const db = client.db(DB_NAME);
const col = (name) => db.collection(name);
const nextId = async (name) =>
  (await col("counters").findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" })).seq;
const stamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);
const day = (offsetDays) => {
  const t = new Date();
  t.setDate(t.getDate() - offsetDays);
  return t.toISOString().slice(0, 10);
};
const signToken = () => crypto.randomBytes(24).toString("base64url");
const CI = { locale: "en", strength: 2 };

try {
  const owner = await col("users").findOne({ email: OWNER_EMAIL }, { projection: { _id: 0, id: 1 } });
  if (!owner) {
    console.error(`No demo owner (${OWNER_EMAIL}) in "${DB_NAME}". Run npm run seed:demo first.`);
    process.exit(1);
  }

  const clash = await col("members").findOne({ email: EMAIL, has_login: true }, { projection: { _id: 0, owner_id: 1, holder_name: 1 } });
  if (clash && !(clash.owner_id === owner.id && clash.holder_name.toLowerCase() === HOLDER.toLowerCase())) {
    console.error(`${EMAIL} is already the login of ${clash.holder_name}. Remove that login first.`);
    process.exit(1);
  }

  const existing = await col("members").findOne({ owner_id: owner.id, holder_name: HOLDER }, { collation: CI, projection: { _id: 0, id: 1 } });
  await col("members").updateOne(
    { owner_id: owner.id, holder_name: HOLDER },
    {
      $set: {
        email: EMAIL,
        has_login: true,
        password_hash: bcrypt.hashSync(PASSWORD, 10),
        must_change_password: false,
        password_changed_at: stamp(),
        updated_at: stamp(),
      },
      $setOnInsert: { id: existing?.id ?? (await nextId("members")), owner_id: owner.id, holder_name: HOLDER, volume_migrated: true, created_at: stamp(), last_login_at: null },
      $unset: { otp: "", password_unlock_until: "" },
    },
    { upsert: true, collation: CI },
  );
  const member = await col("members").findOne({ owner_id: owner.id, holder_name: HOLDER }, { collation: CI });

  // Start clean: old demo records and the saved signature go.
  await Promise.all([
    col("payouts").deleteMany({ owner_id: owner.id, holder_name: HOLDER }, { collation: CI }),
    col("volume_moves").deleteMany({ owner_id: owner.id, holder_name: HOLDER }, { collation: CI }),
    col("member_entries").deleteMany({ owner_id: owner.id, member_id: member.id }),
    col("member_signatures").deleteMany({ member_id: member.id }),
  ]);

  const toSign = () => ({ sign_token: signToken(), member_id: member.id, recipient_email: EMAIL, sign_requested_at: stamp() });

  const payouts = [
    { pay_date: day(48), emi_amount: 12500, profit_amount: 0, reference: "UPI 418823", notes: "October EMI" },
    { pay_date: day(19), emi_amount: 12500, profit_amount: 4200, reference: "UPI 420917", notes: null },
    { pay_date: day(4), emi_amount: 0, profit_amount: 3800, reference: null, notes: "Profit share" },
  ];
  for (const p of payouts) {
    await col("payouts").insertOne({ id: await nextId("payouts"), owner_id: owner.id, holder_name: HOLDER, ...p, created_at: stamp(), updated_at: stamp(), ...toSign() });
  }

  await col("volume_moves").insertOne({
    id: await nextId("volume_moves"),
    owner_id: owner.id,
    holder_name: HOLDER,
    kind: "in",
    date: day(70),
    amount: 200000,
    note: "First investment",
    created_at: stamp(),
    ...toSign(),
  });

  console.log(`Demo investor ${EMAIL} (${HOLDER}) is ready in "${DB_NAME}" with ${payouts.length} payouts and 1 investment record to sign.`);
} finally {
  await client.close();
}
