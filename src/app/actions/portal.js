"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { collections, nowStamp } from "@/lib/mongo";
import { currentMember } from "@/lib/portal";
import { deleteSession } from "@/lib/session";
import { makeSignature } from "@/lib/signing";
import { safeNext } from "@/lib/next-path";
import { after } from "next/server";
import { checkLoginCode, emailSignedCertificate, otpRequired, passwordUnlocked, sendLoginCode } from "@/lib/notify";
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
  redirect(next);
}

/**
 * Signs a payout. Only the person the link was made for can sign: the signed-in
 * member must be that payout's member and still use the email it was sent to.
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
  if (!agreed) errors.agree = "Tick the box to confirm you received this payment.";
  if (Object.keys(errors).length) return { errors };

  const { payouts } = await collections();
  const payout = await payouts.findOne({ sign_token: token });
  if (!payout) return { message: "This link is no longer valid. Ask for a new one." };
  if (payout.signature) return { message: "This payout is already signed." };
  if (payout.member_id !== member.id || payout.owner_id !== member.owner_id || payout.recipient_email !== member.email) {
    return { message: "This payout was sent to someone else. Log in with the email it was sent to." };
  }

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  const signature = makeSignature(payout, { member, name, image, ip, ua: h.get("user-agent") });

  // The token check in the filter makes a double submit sign only once.
  const res = await payouts.updateOne(
    { id: payout.id, sign_token: token, signature: { $exists: false } },
    { $set: { signature, signed_at: nowStamp() } },
  );
  if (!res.modifiedCount) return { message: "This payout is already signed." };

  // The stamped certificate goes to both parties once the response is sent.
  const origin = await requestOrigin();
  after(() => emailSignedCertificate(payout.id, origin).catch((e) => console.error("[certificate mail]", e)));

  revalidatePath("/", "layout");
  return { ok: true, code: signature.code };
}

export async function memberLogout() {
  await deleteSession();
  redirect("/login");
}
