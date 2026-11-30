import "server-only";
import crypto from "node:crypto";
import { collections, nowStamp } from "./mongo";
import { mailEnabled, sendMail } from "./mailer";
import { inviteEmail, otpEmail, signRequestEmail, signedEmail } from "./email-templates";
import { publicPayout } from "./payouts";
import { signatureIntact } from "./signing";
import { buildPayoutReceipt } from "./report/payouts";
import { renderPdf } from "./report/pdf";

/*
 * Emails the app sends: login invites, first-login codes, signing requests and
 * the signed certificate (to both the payer and the person paid).
 */

const OTP_MINUTES = 10;
const OTP_MAX_TRIES = 5;
const OTP_RESEND_SECONDS = 30;
const UNLOCK_MINUTES = 30;

/** true once the emailed code was entered and the new-password step is still open. */
export const passwordUnlocked = (member) => Boolean(member?.password_unlock_until) && Date.parse(member.password_unlock_until) > Date.now();

const otpHash = (memberId, code) =>
  crypto.createHmac("sha256", process.env.SESSION_SECRET ?? "").update(`otp:${memberId}:${code}`).digest("hex");

/** First login needs an emailed code only when email is set up. */
export const otpRequired = () => mailEnabled();

/** Emails a fresh 6-digit code to the member. */
export async function sendLoginCode(member) {
  const { members } = await collections();
  const current = await members.findOne({ id: member.id }, { projection: { _id: 0, otp: 1 } });
  const last = current?.otp?.sent_at ? Date.parse(current.otp.sent_at) : 0;
  if (Date.now() - last < OTP_RESEND_SECONDS * 1000) {
    return { ok: false, error: `A code was just sent. Wait ${OTP_RESEND_SECONDS} seconds to ask for another.` };
  }
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  await members.updateOne(
    { id: member.id },
    {
      $set: {
        otp: {
          hash: otpHash(member.id, code),
          sent_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + OTP_MINUTES * 60_000).toISOString(),
          tries: 0,
        },
      },
    },
  );
  const mail = otpEmail({ name: member.holder_name, code, minutes: OTP_MINUTES });
  const res = await sendMail({ to: member.email, ...mail });
  return res.ok ? { ok: true } : { ok: false, error: "We couldn't email your code. Try again in a minute." };
}

/** Checks a code. Returns null when it's right, otherwise what's wrong. */
export async function checkLoginCode(member, code) {
  const { members } = await collections();
  const doc = await members.findOne({ id: member.id }, { projection: { _id: 0, otp: 1 } });
  const otp = doc?.otp;
  if (!otp) return "Ask for a code first.";
  if (Date.parse(otp.expires_at) < Date.now()) return "That code has expired. Send a new one.";
  if (otp.tries >= OTP_MAX_TRIES) return "Too many tries. Send a new code.";
  const ok = crypto.timingSafeEqual(Buffer.from(otp.hash), Buffer.from(otpHash(member.id, String(code).trim())));
  if (!ok) {
    await members.updateOne({ id: member.id }, { $inc: { "otp.tries": 1 } });
    return "That code isn't right.";
  }
  // A correct code unlocks the new-password step for a while.
  await members.updateOne(
    { id: member.id },
    {
      $unset: { otp: "" },
      $set: { email_verified_at: new Date().toISOString(), password_unlock_until: new Date(Date.now() + UNLOCK_MINUTES * 60_000).toISOString() },
    },
  );
  return null;
}

export async function emailInvite({ holder, email, password, ownerName, origin }) {
  const mail = inviteEmail({ name: holder, ownerName, email, password, loginUrl: `${origin}/login` });
  return sendMail({ to: email, ...mail });
}

export async function emailSignRequest({ payout, ownerName, origin }) {
  const p = publicPayout(payout);
  const mail = signRequestEmail({
    name: payout.holder_name,
    ownerName,
    payout: p,
    url: `${origin}/sign/${payout.sign_token}`,
    email: payout.recipient_email,
  });
  const res = await sendMail({ to: payout.recipient_email, ...mail });
  if (res.ok) {
    const { payouts } = await collections();
    await payouts.updateOne({ id: payout.id }, { $set: { sign_emailed_at: nowStamp() } });
  }
  return res;
}

/** After signing: the stamped certificate PDF to the payer and the person paid. */
export async function emailSignedCertificate(payoutId, origin) {
  if (!mailEnabled()) return;
  const { payouts, users, members } = await collections();
  const payout = await payouts.findOne({ id: payoutId }, { projection: { _id: 0 } });
  if (!payout?.signature) return;
  const [owner, member] = await Promise.all([
    users.findOne({ id: payout.owner_id }, { projection: { _id: 0, name: 1, email: 1 } }),
    members.findOne({ id: payout.member_id }, { projection: { _id: 0, email_verified_at: 1 } }),
  ]);
  const ownerName = owner?.name ?? "Nexarrow Remit";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const doc = buildPayoutReceipt({
    payout: { ...payout, email_verified_at: member?.email_verified_at },
    ownerName,
    intact: signatureIntact(payout),
    verifyBase: origin,
    today,
  });
  const pdf = await renderPdf(doc.html, doc.footer);
  const attachments = [{ filename: doc.filename, content: Buffer.from(pdf), contentType: "application/pdf" }];
  const p = publicPayout(payout);
  const verifyUrl = `${origin}/verify/${payout.signature.code}`;
  const common = { ownerName, payout: { ...p, signature: payout.signature }, verifyUrl, emailVerifiedAt: member?.email_verified_at };

  const sends = [sendMail({ to: payout.signature.email, attachments, ...signedEmail({ ...common, forOwner: false }) })];
  if (owner?.email) sends.push(sendMail({ to: owner.email, attachments, replyTo: payout.signature.email, ...signedEmail({ ...common, forOwner: true }) }));
  const results = await Promise.all(sends);
  if (results.every((r) => r.ok)) await payouts.updateOne({ id: payoutId }, { $set: { certificate_emailed_at: nowStamp() } });
}
