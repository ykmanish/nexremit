"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { collections, nextId, nowStamp } from "@/lib/mongo";
import { verifySession } from "@/lib/dal";
import { num, round } from "@/lib/calc";
import { newSignToken, tempPassword } from "@/lib/signing";
import { mailEnabled } from "@/lib/mailer";
import { emailInvite, emailSignRequest } from "@/lib/notify";
import { requestOrigin } from "@/lib/origin";

async function ownerName(userId) {
  const { users } = await collections();
  return (await users.findOne({ id: userId }, { projection: { _id: 0, name: 1 } }))?.name ?? "Nexarrow Remit";
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUPLICATE_KEY = 11000;
const CI = { locale: "en", strength: 2 };

function refresh() {
  revalidatePath("/", "layout");
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const sameName = (name) => new RegExp(`^${escapeRe(name)}$`, "i");

/** The holder's spelling as used on their accounts, if they have any. */
async function knownHolder(userId, name) {
  const { accounts, members } = await collections();
  const acc = await accounts.findOne({ user_id: userId, holder_name: sameName(name) }, { projection: { _id: 0, holder_name: 1 } });
  if (acc) return acc.holder_name;
  const m = await members.findOne({ owner_id: userId, holder_name: sameName(name) }, { projection: { _id: 0, holder_name: 1 } });
  return m?.holder_name ?? null;
}

/* ───────────────────────── Payout records ───────────────────────── */

export async function savePayout(prevState, formData) {
  const { userId } = await verifySession();
  const id = num(formData.get("id"));
  const holderInput = String(formData.get("holder_name") ?? "").trim();
  const payDate = String(formData.get("pay_date") ?? "");
  const emiOn = formData.get("has_emi") === "yes";
  const profitOn = formData.get("has_profit") === "yes";
  const emi = emiOn ? num(formData.get("emi_amount")) : 0;
  const profit = profitOn ? num(formData.get("profit_amount")) : 0;
  const reference = String(formData.get("reference") ?? "").trim().slice(0, 120);
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500);

  const holder = holderInput ? await knownHolder(userId, holderInput) : null;
  const errors = {};
  if (!holder) errors.holder_name = "Pick a person from your remittance accounts.";
  if (!DATE_RE.test(payDate)) errors.pay_date = "Pick the date you paid.";
  if (!emiOn && !profitOn) errors.kind = "Choose EMI, Profit, or both.";
  if (emiOn && emi <= 0) errors.emi_amount = "Enter the EMI amount.";
  if (profitOn && profit <= 0) errors.profit_amount = "Enter the profit amount.";
  if (Object.keys(errors).length) return { ok: false, errors };

  const fields = {
    holder_name: holder,
    pay_date: payDate,
    emi_amount: round(emi, 2),
    profit_amount: round(profit, 2),
    reference: reference || null,
    notes: notes || null,
    updated_at: nowStamp(),
  };

  const { payouts } = await collections();
  if (id) {
    const existing = await payouts.findOne({ id, owner_id: userId }, { projection: { _id: 0, signature: 1, holder_name: 1 } });
    if (!existing) return { ok: false, message: "Payout not found." };
    if (existing.signature) return { ok: false, message: "This payout is signed, so it can't be changed." };
    const unset = existing.holder_name.toLowerCase() !== holder.toLowerCase()
      ? { $unset: { sign_token: "", member_id: "", recipient_email: "", sign_requested_at: "" } }
      : {};
    // Moving a payout to another person cancels the old person's signing link.
    await payouts.updateOne({ id, owner_id: userId, signature: { $exists: false } }, { $set: fields, ...unset });
  } else {
    await payouts.insertOne({ id: await nextId("payouts"), owner_id: userId, ...fields, created_at: nowStamp() });
  }
  refresh();
  return { ok: true, at: Date.now() };
}

export async function deletePayout(id) {
  const { userId } = await verifySession();
  const { payouts } = await collections();
  const res = await payouts.deleteOne({ id: num(id), owner_id: userId, signature: { $exists: false } });
  refresh();
  return res.deletedCount ? { ok: true } : { ok: false, message: "Signed payouts are kept as proof and can't be deleted." };
}

/**
 * Creates (or returns) the signing link for a payout. The person must have a
 * login; only that login's email can sign it.
 */
export async function requestSignature(id, { renew = false } = {}) {
  const { userId } = await verifySession();
  const { payouts, members } = await collections();
  const payout = await payouts.findOne({ id: num(id), owner_id: userId });
  if (!payout) return { ok: false, message: "Payout not found." };
  if (payout.signature) return { ok: false, message: "Already signed." };

  const member = await members.findOne({ owner_id: userId, holder_name: payout.holder_name }, { collation: CI });
  if (!member?.has_login) {
    return { ok: false, needsLogin: true, message: `Set up a login for ${payout.holder_name} first, so only they can sign.` };
  }
  if (payout.sign_token && !renew && payout.member_id === member.id && payout.recipient_email === member.email) {
    return { ok: true, token: payout.sign_token, email: member.email, emailedAt: payout.sign_emailed_at ?? null, mail: mailEnabled() };
  }
  const token = newSignToken();
  await payouts.updateOne(
    { id: payout.id, owner_id: userId, signature: { $exists: false } },
    { $set: { sign_token: token, member_id: member.id, recipient_email: member.email, sign_requested_at: nowStamp() }, $unset: { sign_emailed_at: "" } },
  );
  // A new link goes straight to the person's inbox.
  let emailedAt = null;
  if (mailEnabled()) {
    const res = await emailSignRequest({
      payout: { ...payout, sign_token: token, recipient_email: member.email },
      ownerName: await ownerName(userId),
      origin: await requestOrigin(),
    });
    if (res.ok) emailedAt = nowStamp();
  }
  refresh();
  return { ok: true, token, email: member.email, emailedAt, mail: mailEnabled() };
}

/** Emails the signing link (again) to the person it was made for. */
export async function emailSignLink(id) {
  const { userId } = await verifySession();
  const { payouts } = await collections();
  const payout = await payouts.findOne({ id: num(id), owner_id: userId, signature: { $exists: false }, sign_token: { $type: "string" } });
  if (!payout) return { ok: false, message: "Make a signing link first." };
  if (!mailEnabled()) return { ok: false, message: "Email isn't set up on the server yet." };
  const res = await emailSignRequest({ payout, ownerName: await ownerName(userId), origin: await requestOrigin() });
  refresh();
  return res.ok ? { ok: true, emailedAt: nowStamp() } : { ok: false, message: res.error };
}

export async function cancelSignature(id) {
  const { userId } = await verifySession();
  const { payouts } = await collections();
  await payouts.updateOne(
    { id: num(id), owner_id: userId, signature: { $exists: false } },
    { $unset: { sign_token: "", recipient_email: "", sign_requested_at: "" } },
  );
  refresh();
  return { ok: true };
}

/* ───────────────────────── Logins for the people you pay ───────────────────────── */

/**
 * Creates or updates a person's login. A new login (or a reset) returns a
 * one-time password, shown once; they must replace it on first login.
 */
export async function saveMember(prevState, formData) {
  const { userId } = await verifySession();
  const holderInput = String(formData.get("holder_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const reset = formData.get("reset_password") === "yes";

  const holder = holderInput ? await knownHolder(userId, holderInput) : null;
  const errors = {};
  if (!holder) errors.holder_name = "Pick a person from your remittance accounts.";
  if (!EMAIL_RE.test(email)) errors.email = "Enter their email address.";
  if (Object.keys(errors).length) return { ok: false, errors, values: { email } };

  const { members, users, payouts } = await collections();
  if (await users.findOne({ email }, { projection: { _id: 1 } })) {
    return { ok: false, errors: { email: "That email is an owner login. Use the person's own email." }, values: { email } };
  }
  // Only active logins hold an email; a removed login frees it.
  const taken = await members.findOne({ email, has_login: true }, { projection: { _id: 0, owner_id: 1, holder_name: 1 } });
  if (taken && !(taken.owner_id === userId && taken.holder_name.toLowerCase() === holder.toLowerCase())) {
    return { ok: false, errors: { email: "Another person already uses this email." }, values: { email } };
  }

  const existing = await members.findOne({ owner_id: userId, holder_name: holder }, { collation: CI });
  const issuePassword = !existing?.has_login || reset;
  const password = issuePassword ? tempPassword() : null;
  const set = { email, holder_name: holder, has_login: true, updated_at: nowStamp() };
  if (issuePassword) {
    set.password_hash = await bcrypt.hash(password, 10);
    set.must_change_password = true;
  }

  let memberId = existing?.id;
  try {
    if (existing) {
      // A new one-time password starts the email-code step again.
      await members.updateOne({ id: existing.id }, issuePassword ? { $set: set, $unset: { otp: "", password_unlock_until: "" } } : { $set: set });
    } else {
      memberId = await nextId("members");
      await members.insertOne({ id: memberId, owner_id: userId, ...set, created_at: nowStamp(), last_login_at: null });
    }
  } catch (error) {
    if (error?.code === DUPLICATE_KEY) return { ok: false, errors: { email: "Another person already uses this email." }, values: { email } };
    throw error;
  }

  // Unsigned links follow the person's current email.
  if (existing && existing.email !== email) {
    await payouts.updateMany(
      { owner_id: userId, member_id: memberId, signature: { $exists: false }, sign_token: { $type: "string" } },
      { $set: { recipient_email: email } },
    );
  }

  let emailed = false;
  if (password && mailEnabled()) {
    const res = await emailInvite({ holder, email, password, ownerName: await ownerName(userId), origin: await requestOrigin() });
    emailed = res.ok;
  }

  refresh();
  return { ok: true, at: Date.now(), holder, email, password, emailed, mail: mailEnabled() };
}

/** Turns off a person's login. Their email is free to use again; signed records stay. */
export async function removeMemberLogin(holderName) {
  const { userId } = await verifySession();
  const { members } = await collections();
  await members.updateOne(
    { owner_id: userId, holder_name: String(holderName) },
    { $set: { has_login: false, password_hash: null, must_change_password: false, updated_at: nowStamp() } },
    { collation: CI },
  );
  refresh();
  return { ok: true };
}

/**
 * Removes a person from Payouts: their login and every payout record, signed
 * ones included. Only allowed once they have no remittance accounts left.
 */
export async function deletePerson(holderName) {
  const { userId } = await verifySession();
  const name = String(holderName ?? "").trim();
  if (!name) return { ok: false, message: "Person not found." };
  const { accounts, members, payouts } = await collections();
  const stillHasAccounts = await accounts.countDocuments({ user_id: userId, holder_name: name }, { collation: CI });
  if (stillHasAccounts) {
    return { ok: false, message: `Delete ${name}'s remittance accounts first.` };
  }
  const { member_entries } = await collections();
  const [p, , m] = await Promise.all([
    payouts.deleteMany({ owner_id: userId, holder_name: name }, { collation: CI }),
    member_entries.deleteMany({ owner_id: userId, holder_name: name }, { collation: CI }),
    members.deleteMany({ owner_id: userId, holder_name: name }, { collation: CI }),
  ]);
  refresh();
  return { ok: true, payouts: p.deletedCount, logins: m.deletedCount };
}

/**
 * Sets how much a person has invested with you (their volume). Keeps every
 * change in a history so both of you can see when it moved.
 */
export async function setVolume(prevState, formData) {
  const { userId } = await verifySession();
  const holderInput = String(formData.get("holder_name") ?? "").trim();
  const raw = String(formData.get("volume") ?? "").trim();
  const volume = num(raw);
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);

  const holder = holderInput ? await knownHolder(userId, holderInput) : null;
  const errors = {};
  if (!holder) errors.holder_name = "Pick a person from your remittance accounts.";
  if (!raw || volume < 0) errors.volume = "Enter the amount they've invested (0 or more).";
  if (Object.keys(errors).length) return { ok: false, errors };

  const { members } = await collections();
  const at = new Date().toISOString();
  const entry = { amount: round(volume, 2), note: note || null, at };
  const existing = await members.findOne({ owner_id: userId, holder_name: holder }, { collation: CI, projection: { _id: 0, id: 1 } });
  if (existing) {
    await members.updateOne(
      { id: existing.id },
      { $set: { volume: entry.amount, volume_note: entry.note, volume_updated_at: at }, $push: { volume_history: { $each: [entry], $position: 0, $slice: 50 } } },
    );
  } else {
    // No login yet: keep the volume on a person record without one.
    await members.insertOne({
      id: await nextId("members"),
      owner_id: userId,
      holder_name: holder,
      has_login: false,
      volume: entry.amount,
      volume_note: entry.note,
      volume_updated_at: at,
      volume_history: [entry],
      created_at: nowStamp(),
    });
  }
  refresh();
  return { ok: true, at: Date.now() };
}
