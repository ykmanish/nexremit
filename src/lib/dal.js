import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NO_ID, collections, nextId, nowStamp } from "./mongo";
import { SESSION_COOKIE, decrypt } from "./session";
import { breakdown, financialYear, limitUsage } from "./calc";

/** Reads and verifies the session cookie. Redirects to /login when missing. */
export const verifySession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await decrypt(token);
  if (session?.memberId) redirect("/portal");
  if (!session?.userId) redirect("/login");
  return { userId: Number(session.userId) };
});

export const getUser = cache(async () => {
  const { userId } = await verifySession();
  const { users } = await collections();
  const user = await users.findOne({ id: userId }, { projection: { _id: 0, id: 1, name: 1, email: 1 } });
  if (!user) redirect("/api/auth/signout");
  return { id: user.id, name: user.name, email: user.email };
});

export function todayIST() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

// Holder, then platform, ignoring case.
const BY_NAME = { locale: "en", strength: 2 };

export const getAccounts = cache(async () => {
  const { userId } = await verifySession();
  const { accounts } = await collections();
  return accounts.find({ user_id: userId }, NO_ID).sort({ holder_name: 1, platform: 1 }).collation(BY_NAME).toArray();
});

export const getTransactions = cache(async () => {
  const { userId } = await verifySession();
  const { transactions } = await collections();
  const [rows, accounts] = await Promise.all([
    transactions.find({ user_id: userId }, NO_ID).sort({ remit_date: -1, id: -1 }).toArray(),
    getAccounts(),
  ]);
  // Each record carries its account's holder and platform, like the old SQL join.
  const byId = new Map(accounts.map((a) => [a.id, a]));
  return rows
    .filter((t) => byId.has(t.account_id))
    .map((t) => ({ ...t, holder_name: byId.get(t.account_id).holder_name, platform: byId.get(t.account_id).platform }));
});

/** Everything the app pages need, in one place, already shaped for charts. */
export const getWorkspace = cache(async () => {
  const [user, accounts, transactions] = await Promise.all([getUser(), getAccounts(), getTransactions()]);
  const today = todayIST();
  const fy = financialYear(today);
  const rows = transactions.map((t) => ({ ...t, calc: breakdown(t) }));
  const accountsWithUsage = accounts.map((a) => {
    const usage = limitUsage(a, transactions, fy);
    const own = rows.filter((t) => t.account_id === a.id);
    return {
      ...a,
      usage,
      txCount: own.length,
      profit: own.reduce((s, t) => s + t.calc.profit, 0),
      tds: own.reduce((s, t) => s + t.calc.tds, 0),
    };
  });
  return { user, accounts: accountsWithUsage, transactions: rows, today, fy };
});

/** People who have (or can get) a login to sign their payouts, keyed by holder name. */
export const getMembers = cache(async () => {
  const { userId } = await verifySession();
  const { members } = await collections();
  return members
    .find({ owner_id: userId }, { projection: { _id: 0, password_hash: 0 } })
    .sort({ holder_name: 1 })
    .collation(BY_NAME)
    .toArray();
});

export const getPayouts = cache(async () => {
  const { userId } = await verifySession();
  const { payouts } = await collections();
  return payouts.find({ owner_id: userId }, NO_ID).sort({ pay_date: -1, id: -1 }).toArray();
});

/** Every person's monthly card charges and money sent (for the Investors page). */
export const getMemberEntries = cache(async () => {
  const { userId } = await verifySession();
  const { member_entries } = await collections();
  return member_entries.find({ owner_id: userId }, NO_ID).sort({ month: -1, id: -1 }).toArray();
});

/**
 * Volume movements (money in / returned). Volumes set the old way, as one
 * number per person, are turned into an opening "money in" record once.
 */
export const getVolumeMoves = cache(async () => {
  const { userId } = await verifySession();
  const { members, volume_moves } = await collections();
  const legacy = await members
    .find({ owner_id: userId, volume: { $gt: 0 }, volume_migrated: { $ne: true } }, { projection: { _id: 0, id: 1, holder_name: 1, volume: 1, volume_note: 1, volume_updated_at: 1 } })
    .toArray();
  for (const m of legacy) {
    const claimed = await members.updateOne({ id: m.id, volume_migrated: { $ne: true } }, { $set: { volume_migrated: true } });
    if (!claimed.modifiedCount) continue; // another request did it
    const day = m.volume_updated_at
      ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(m.volume_updated_at))
      : todayIST();
    await volume_moves.insertOne({
      id: await nextId("volume_moves"),
      owner_id: userId,
      holder_name: m.holder_name,
      kind: "in",
      date: day,
      amount: m.volume,
      note: m.volume_note || "Opening volume",
      created_at: nowStamp(),
    });
  }
  return volume_moves.find({ owner_id: userId }, NO_ID).sort({ date: -1, id: -1 }).toArray();
});
