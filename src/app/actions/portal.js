"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { notifyChange } from "@/lib/live";
import { collections, nextId, nowStamp } from "@/lib/mongo";
import { isEntryKind, isMonth } from "@/lib/ledger";
import { currentMember } from "@/lib/portal";
import { deleteSession } from "@/lib/session";
import { makeSignature } from "@/lib/signing";
import { safeNext } from "@/lib/next-path";
import { after } from "next/server";
import { checkLoginCode, emailMoveCertificate, emailSignedCertificate, otpRequired, passwordUnlocked, sendLoginCode } from "@/lib/notify";
import { requestOrigin } from "@/lib/origin";

/** Step 1 of the first login: checks the emailed code, which unlocks the new-password step. */
export async function verifyCode(prevState, formData) {
  const member = await currentMember();
  if (!member) redirect("/login");
  if (!member.must_change_password || !otpRequired()) return { ok: true };
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");
  if (code.length !== 6) return { error: "Enter the 6-digit code from your email." };
  const problem = await checkLoginCode(member, code);
  return problem ? { error: problem } : { ok: true };
}

/** Emails a one-time code for the first-login password change. */
export async function sendCode() {
  const member = await currentMember();
  if (!member) return { ok: false, error: "Log in again." };
  if (!member.must_change_password || !otpRequired()) return { ok: true };
  return sendLoginCode(member);
}

function passwordProblem(password) {
  if (password.length < 8) return "Use at least 8 characters.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Mix letters and numbers.";
  return null;
}

/** Sets a new password. On first login no current password is asked for. */
export async function changePassword(prevState, formData) {
  const member = await currentMember();
  if (!member) redirect("/login");
  const current = String(formData.get("current") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const next = safeNext(formData.get("next"), "/portal");

  const { members } = await collections();
  const full = await members.findOne({ id: member.id }, { projection: { _id: 0, password_hash: 1 } });

  const errors = {};
  if (!member.must_change_password && !(await bcrypt.compare(current, full?.password_hash ?? ""))) {
    errors.current = "That isn't your current password.";
  }
  const problem = passwordProblem(password);
  if (problem) errors.password = problem;
  else if (await bcrypt.compare(password, full?.password_hash ?? "")) errors.password = "Pick a password different from the one you were given.";
  if (!errors.password && password !== confirm) errors.confirm = "The two passwords don't match.";
  if (Object.keys(errors).length) return { errors };

  // First login: the emailed code must have been entered first (step 1).
  if (member.must_change_password && otpRequired() && !passwordUnlocked(member)) {
    return { message: "Confirm the code from your email first.", relock: true };
  }

  await members.updateOne(
    { id: member.id },
    {
      $set: { password_hash: await bcrypt.hash(password, 10), must_change_password: false, password_changed_at: nowStamp() },
      $unset: { password_unlock_until: "" },
    },
  );
  notifyChange(member.owner_id);
  redirect(next);
}

/**
 * Signs a payout or a volume movement. Only the person the link was made for can
 * sign: the signed-in member must be its member and still use the email it was sent to.
 */
export async function signPayout(prevState, formData) {
  const member = await currentMember();
  const token = String(formData.get("token") ?? "");
  if (!member) redirect(`/login?next=${encodeURIComponent(`/sign/${token}`)}`);
  if (member.must_change_password) redirect(`/portal/password?next=${encodeURIComponent(`/sign/${token}`)}`);

  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const image = String(formData.get("signature") ?? "");
  const agreed = formData.get("agree") === "yes";

  const errors = {};
  if (name.length < 2) errors.name = "Type your full name.";
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image) || image.length < 800) errors.signature = "Draw your signature in the box.";
  else if (image.length > 400_000) errors.signature = "That signature is too large. Clear it and sign again.";
  if (!agreed) errors.agree = "Tick the box to confirm.";
  if (Object.keys(errors).length) return { errors };

  const { payouts, volume_moves } = await collections();
  let type = "payout";
  let store = payouts;
  let doc = await payouts.findOne({ sign_token: token });
  if (!doc) {
    type = "volume";
    store = volume_moves;
    doc = await volume_moves.findOne({ sign_token: token });
  }
  if (!doc) return { message: "This link is no longer valid. Ask for a new one." };
  if (doc.signature) return { message: "This is already signed." };
  if (doc.member_id !== member.id || doc.owner_id !== member.owner_id || doc.recipient_email !== member.email) {
    return { message: "This was sent to someone else. Log in with the email it was sent to." };
  }

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  const signature = makeSignature(doc, { member, name, image, ip, ua: h.get("user-agent") }, type);

  // The token check in the filter makes a double submit sign only once.
  const res = await store.updateOne({ id: doc.id, sign_token: token, signature: { $exists: false } }, { $set: { signature, signed_at: nowStamp() } });
  if (!res.modifiedCount) return { message: "This is already signed." };

  // The stamped certificate goes to both parties once the response is sent.
  const origin = await requestOrigin();
  const send = type === "payout" ? emailSignedCertificate : emailMoveCertificate;
  after(() => send(doc.id, origin).catch((e) => console.error("[certificate mail]", e)));

  revalidatePath("/", "layout");
  notifyChange(member.owner_id);
  return { ok: true, code: signature.code };
}

export async function memberLogout() {
  await deleteSession();
  redirect("/login");
}

/* ───────── Monthly card charges and money sent ───────── */

const toAmount = (v) => {
  const n = Number(String(v ?? "").replace(/[,\s₹]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};

/** Adds a card charge or a transfer for a month. Only the signed-in person can add their own. */
export async function addEntry(prevState, formData) {
  const member = await currentMember();
  if (!member) redirect("/login");
  if (member.must_change_password) redirect("/portal/password");
  const kind = String(formData.get("kind") ?? "");
  const month = String(formData.get("month") ?? "");
  const amount = toAmount(formData.get("amount"));
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);

  const errors = {};
  if (!isEntryKind(kind)) return { message: "Something went wrong. Reload and try again." };
  if (!isMonth(month)) errors.month = "Pick the month.";
  if (!(amount > 0)) errors.amount = "Enter an amount more than zero.";
  if (Object.keys(errors).length) return { errors };

  const { member_entries } = await collections();
  await member_entries.insertOne({
    id: await nextId("member_entries"),
    owner_id: member.owner_id,
    member_id: member.id,
    holder_name: member.holder_name,
    kind,
    month,
    amount,
    note: note || null,
    created_at: nowStamp(),
  });
  revalidatePath("/", "layout");
  notifyChange(member.owner_id);
  return { ok: true, at: Date.now() };
}

export async function deleteEntry(id) {
  const member = await currentMember();
  if (!member) redirect("/login");
  const { member_entries } = await collections();
  const res = await member_entries.deleteOne({ id: Number(id), owner_id: member.owner_id, member_id: member.id });
  revalidatePath("/", "layout");
  notifyChange(member.owner_id);
  return res.deletedCount ? { ok: true } : { ok: false, message: "Entry not found." };
}
