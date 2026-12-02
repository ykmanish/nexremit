import "server-only";
import dns from "node:dns";
import { MongoClient } from "mongodb";

/*
 * MongoDB (Atlas) connection for the app.
 *
 * Documents keep the same numeric `id` fields the app has always used (users,
 * accounts, transactions), so sessions, forms and URLs don't change. New ids come
 * from the `counters` collection. `_id` is never sent to the browser.
 */

const DB_NAME = process.env.MONGODB_DB || "remit";

/**
 * Some Windows setups give Node a DNS server that can't answer the SRV lookup
 * behind mongodb+srv:// URLs. With MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8 we resolve
 * the SRV/TXT records ourselves and connect with the plain host list instead.
 */
async function resolveUri(uri) {
  const servers = process.env.MONGODB_DNS_SERVERS;
  if (!servers || !uri.startsWith("mongodb+srv://")) return uri;
  const url = new URL(uri);
  const resolver = new dns.promises.Resolver();
  resolver.setServers(servers.split(",").map((s) => s.trim()));
  const [srv, txt] = await Promise.all([
    resolver.resolveSrv(`_mongodb._tcp.${url.hostname}`),
    resolver.resolveTxt(url.hostname).catch(() => []),
  ]);
  const params = new URLSearchParams(txt.map((parts) => parts.join("")).join("&"));
  for (const [k, v] of url.searchParams) params.set(k, v);
  if (!params.has("tls") && !params.has("ssl")) params.set("tls", "true");
  const auth = url.username ? `${url.username}:${url.password}@` : "";
  const hosts = srv.map((r) => `${r.name}:${r.port}`).join(",");
  return `mongodb://${auth}${hosts}${url.pathname || "/"}?${params}`;
}

/**
 * A member's email is unique only while their login is active, so an email
 * freed by "Remove login" can be given to someone else. Replaces the older
 * index that kept every email unique forever.
 */
async function ensureMemberEmailIndex(db) {
  const members = db.collection("members");
  const existing = await members.indexes().catch(() => []);
  if (existing.some((i) => i.name === "email_1")) await members.dropIndex("email_1");
  await members.createIndex(
    { email: 1 },
    { name: "email_active", unique: true, partialFilterExpression: { has_login: true } },
  );
}

async function ensureIndexes(db) {
  await ensureMemberEmailIndex(db);
  await Promise.all([
    db.collection("users").createIndex({ id: 1 }, { unique: true }),
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("accounts").createIndex({ id: 1 }, { unique: true }),
    db.collection("accounts").createIndex({ user_id: 1 }),
    db.collection("transactions").createIndex({ id: 1 }, { unique: true }),
    db.collection("transactions").createIndex({ user_id: 1, remit_date: -1, id: -1 }),
    db.collection("transactions").createIndex({ account_id: 1 }),
    // People the owner pays (account holders) who can log in to sign payouts.
    db.collection("members").createIndex({ id: 1 }, { unique: true }),
    db.collection("members").createIndex({ owner_id: 1, holder_name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } }),
    db.collection("payouts").createIndex({ id: 1 }, { unique: true }),
    db.collection("payouts").createIndex({ owner_id: 1, pay_date: -1, id: -1 }),
    db.collection("payouts").createIndex({ sign_token: 1 }, { unique: true, sparse: true }),
    db.collection("payouts").createIndex({ "signature.code": 1 }, { sparse: true }),
    // Monthly card charges and money sent, added by the people the owner pays.
    db.collection("member_entries").createIndex({ id: 1 }, { unique: true }),
    db.collection("member_entries").createIndex({ owner_id: 1, member_id: 1, month: -1 }),
    // Investment volume coming in and being returned, each signed by the investor.
    db.collection("volume_moves").createIndex({ id: 1 }, { unique: true }),
    db.collection("volume_moves").createIndex({ owner_id: 1, holder_name: 1, date: -1 }),
    db.collection("volume_moves").createIndex({ sign_token: 1 }, { unique: true, sparse: true }),
    db.collection("volume_moves").createIndex({ "signature.code": 1 }, { sparse: true }),
    // A person's saved signature, reused on every document they sign.
    db.collection("member_signatures").createIndex({ member_id: 1 }, { unique: true }),
  ]);
}

// One client per server process, reused across hot reloads in development.
const g = globalThis;
function connect() {
  if (!g.__remitMongo) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set. Add it to .env.local.");
    g.__remitMongo = resolveUri(uri)
      .then((resolved) => new MongoClient(resolved, { appName: "nexarrow-remit", maxPoolSize: 10 }).connect())
      .then(async (c) => {
        await ensureIndexes(c.db(DB_NAME));
        return c;
      })
      .catch((error) => {
        g.__remitMongo = null; // let the next request try again
        throw error;
      });
  }
  return g.__remitMongo;
}

/** The app's collections. */
export async function collections() {
  const db = (await connect()).db(DB_NAME);
  return {
    users: db.collection("users"),
    accounts: db.collection("accounts"),
    transactions: db.collection("transactions"),
    members: db.collection("members"),
    payouts: db.collection("payouts"),
    member_entries: db.collection("member_entries"),
    volume_moves: db.collection("volume_moves"),
    member_signatures: db.collection("member_signatures"),
    counters: db.collection("counters"),
  };
}

/** Next numeric id for a collection (users, accounts, transactions, members, payouts). */
export async function nextId(name) {
  const { counters } = await collections();
  const doc = await counters.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return doc.seq;
}

/** Timestamp in the same "YYYY-MM-DD HH:MM:SS" (UTC) shape the app stored before. */
export function nowStamp() {
  return new Date().toISOString().replace("T", " ").slice(0, 19);
}

/** Projection that keeps Mongo's ObjectId out of everything we hand to React. */
export const NO_ID = { projection: { _id: 0 } };
