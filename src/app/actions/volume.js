"use server";

import { revalidatePath } from "next/cache";
import { notifyChange } from "@/lib/live";
import { collections, nextId, nowStamp } from "@/lib/mongo";
import { verifySession, todayIST } from "@/lib/dal";
import { num, round } from "@/lib/calc";
import { newSignToken } from "@/lib/signing";
import { mailEnabled } from "@/lib/mailer";
import { emailMoveRequest } from "@/lib/notify";
import { requestOrigin } from "@/lib/origin";
import { isMoveKind, volumeTotals } from "@/lib/volume";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CI = { locale: "en", strength: 2 };

/** Re-renders pages here and tells every open page for this owner to refresh. */
function refresh(ownerId) {
  revalidatePath("/", "layout");
  notifyChange(ownerId);
}

async function ownerName(userId) {
  const { users } = await collections();
  return (await users.findOne({ id: userId }, { projection: { _id: 0, name: 1 } }))?.name ?? "Nexarrow Remit";
}

/** The person's name as stored (accounts first, then investors). */
async function knownPerson(userId, name) {
  const { accounts, members } = await collections();
  const acc = await accounts.findOne({ user_id: userId, holder_name: name }, { collation: CI, projection: { _id: 0, holder_name: 1 } });
  if (acc) return acc.holder_name;
  const m = await members.findOne({ owner_id: userId, holder_name: name }, { collation: CI, projection: { _id: 0, holder_name: 1 } });
  return m?.holder_name ?? null;
}

/* ───────── Investors ───────── */

/** Adds an investor who doesn't need a remittance account, optionally with their first investment. */
export async function addInvestor(prevState, formData) {
  const { userId } = await verifySession();
  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
  const rawAmount = String(formData.get("amount") ?? "").trim();
  const amount = num(rawAmount);
  const date = String(formData.get("date") ?? "") || todayIST();

  const errors = {};
  if (name.length < 2) errors.name = "Enter their name.";
  else if (await knownPerson(userId, name)) errors.name = `${name} is already on your list.`;
  if (rawAmount && !(amount > 0)) errors.amount = "Enter an amount more than zero, or leave it empty.";
  if (!DATE_RE.test(date)) errors.date = "Pick the date.";
  if (Object.keys(errors).length) return { ok: false, errors };

  const { members, volume_moves } = await collections();
  await members.insertOne({ id: await nextId("members"), owner_id: userId, holder_name: name, has_login: false, volume_migrated: true, created_at: nowStamp() });
  if (amount > 0) {
    await volume_moves.insertOne({
      id: await nextId("volume_moves"),
      owner_id: userId,
      holder_name: name,
      kind: "in",
      date,
      amount: round(amount, 2),
      note: "First investment",
      created_at: nowStamp(),
    });
  }
  refresh(userId);
  return { ok: true, name };
}

/* ───────── Volume movements ───────── */

/** Records money coming in or being returned (or edits one that isn't signed yet). */
export async function saveMove(prevState, formData) {
  const { userId } = await verifySession();
  const id = num(formData.get("id"));
  const holderInput = String(formData.get("holder_name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "");
  const date = String(formData.get("date") ?? "");
  const amount = num(formData.get("amount"));
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);

  const holder = holderInput ? await knownPerson(userId, holderInput) : null;
  const errors = {};
  if (!holder) return { ok: false, message: "Investor not found." };
  if (!isMoveKind(kind)) errors.kind = "Choose money in or returned.";
  if (!DATE_RE.test(date)) errors.date = "Pick the date.";
  if (!(amount > 0)) errors.amount = "Enter an amount more than zero.";
  if (Object.keys(errors).length) return { ok: false, errors };

  const { volume_moves } = await collections();
  const all = await volume_moves.find({ owner_id: userId, holder_name: holder }, { collation: CI, projection: { _id: 0, id: 1, kind: 1, amount: 1 } }).toArray();
  if (kind === "return") {
    const balance = volumeTotals(all.filter((m) => m.id !== id)).balance;
    if (amount > balance + 0.005) errors.amount = `Only ${Math.max(0, balance).toLocaleString("en-IN")} is invested right now.`;
  }
  if (Object.keys(errors).length) return { ok: false, errors };

  const fields = { holder_name: holder, kind, date, amount: round(amount, 2), note: note || null, updated_at: nowStamp() };
  if (id) {
    const existing = await volume_moves.findOne({ id, owner_id: userId }, { projection: { _id: 0, signature: 1 } });
    if (!existing) return { ok: false, message: "Record not found." };
    if (existing.signature) return { ok: false, message: "This record is signed, so it can't be changed." };
    await volume_moves.updateOne({ id, owner_id: userId, signature: { $exists: false } }, { $set: fields });
  } else {
    await volume_moves.insertOne({ id: await nextId("volume_moves"), owner_id: userId, ...fields, created_at: nowStamp() });
  }
  refresh(userId);
  return { ok: true, at: Date.now() };
}

export async function deleteMove(id) {
  const { userId } = await verifySession();
  const { volume_moves } = await collections();
  const res = await volume_moves.deleteOne({ id: num(id), owner_id: userId, signature: { $exists: false } });
  refresh(userId);
  return res.deletedCount ? { ok: true } : { ok: false, message: "Signed records are kept as proof and can't be deleted." };
}

/** Creates (or returns) the signing link for a movement and emails it to the investor. */
export async function requestMoveSignature(id, { renew = false } = {}) {
  const { userId } = await verifySession();
  const { volume_moves, members } = await collections();
  const move = await volume_moves.findOne({ id: num(id), owner_id: userId });
  if (!move) return { ok: false, message: "Record not found." };
  if (move.signature) return { ok: false, message: "Already signed." };

  const member = await members.findOne({ owner_id: userId, holder_name: move.holder_name }, { collation: CI });
  if (!member?.has_login) return { ok: false, needsLogin: true, message: `Set up a login for ${move.holder_name} first, so only they can sign.` };
  if (move.sign_token && !renew && move.member_id === member.id && move.recipient_email === member.email) {
    return { ok: true, token: move.sign_token, email: member.email, emailedAt: move.sign_emailed_at ?? null, mail: mailEnabled() };
  }
  const token = newSignToken();
  await volume_moves.updateOne(
    { id: move.id, owner_id: userId, signature: { $exists: false } },
    { $set: { sign_token: token, member_id: member.id, recipient_email: member.email, sign_requested_at: nowStamp() }, $unset: { sign_emailed_at: "" } },
  );
  let emailedAt = null;
  if (mailEnabled()) {
    const res = await emailMoveRequest({
      move: { ...move, sign_token: token, recipient_email: member.email },
      ownerName: await ownerName(userId),
      origin: await requestOrigin(),
    });
    if (res.ok) emailedAt = nowStamp();
  }
  refresh(userId);
  return { ok: true, token, email: member.email, emailedAt, mail: mailEnabled() };
}

export async function emailMoveSignLink(id) {
  const { userId } = await verifySession();
  const { volume_moves } = await collections();
  const move = await volume_moves.findOne({ id: num(id), owner_id: userId, signature: { $exists: false }, sign_token: { $type: "string" } });
  if (!move) return { ok: false, message: "Make a signing link first." };
  if (!mailEnabled()) return { ok: false, message: "Email isn't set up on the server yet." };
  const res = await emailMoveRequest({ move, ownerName: await ownerName(userId), origin: await requestOrigin() });
  refresh(userId);
  return res.ok ? { ok: true, emailedAt: nowStamp() } : { ok: false, message: res.error };
}

export async function cancelMoveSignature(id) {
  const { userId } = await verifySession();
  const { volume_moves } = await collections();
  await volume_moves.updateOne(
    { id: num(id), owner_id: userId, signature: { $exists: false } },
    { $unset: { sign_token: "", recipient_email: "", sign_requested_at: "", sign_emailed_at: "" } },
  );
  refresh(userId);
  return { ok: true };
}
