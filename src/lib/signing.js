import "server-only";
import crypto from "node:crypto";
import { verificationCode } from "./payouts";

/*
 * Proof of who signed a payout.
 *
 * The signature is bound to the exact payout (amounts, date, person), the signer's
 * verified login email and member id, the moment of signing and the drawn
 * signature itself. All of that is hashed together (SHA-256, keyed with the server
 * secret so nobody outside the app can mint a valid hash). Changing any field of a
 * signed payout makes the stored hash stop matching, which the /verify page shows.
 */

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set.");
  return s;
}

/** Unguessable token for a signing link. */
export function newSignToken() {
  return crypto.randomBytes(24).toString("base64url");
}

/** Readable one-time password for a new login, e.g. "kx7m-p2qa-9tre". */
export function tempPassword() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(12);
  const chars = [...bytes].map((b) => abc[b % abc.length]).join("");
  // Always mixes letters and digits so it passes the password rules.
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 11)}${(bytes[11] % 8) + 2}`;
}

export const sha256 = (data) => crypto.createHash("sha256").update(data).digest("hex");

/** The fields a signature covers, in a fixed order. */
function canonical(payout, sig) {
  return JSON.stringify([
    "nexarrow-remit/payout-signature/v1",
    payout.id,
    payout.owner_id,
    payout.holder_name,
    payout.pay_date,
    Number(payout.emi_amount) || 0,
    Number(payout.profit_amount) || 0,
    payout.reference ?? "",
    payout.notes ?? "",
    sig.member_id,
    sig.email,
    sig.name,
    sig.at,
    sig.image_sha256,
  ]);
}

export function signatureHash(payout, sig) {
  return crypto.createHmac("sha256", secret()).update(canonical(payout, sig)).digest("hex");
}

/** Builds the stored signature for a payout. */
export function makeSignature(payout, { member, name, image, ip, ua }) {
  const sig = {
    member_id: member.id,
    email: member.email,
    name,
    at: new Date().toISOString(),
    image,
    image_sha256: sha256(image),
    ip: ip || null,
    ua: ua ? String(ua).slice(0, 300) : null,
  };
  const hash = signatureHash(payout, sig);
  return { ...sig, hash, code: verificationCode(hash) };
}

/** true when the payout still matches what was signed. */
export function signatureIntact(payout) {
  const sig = payout.signature;
  if (!sig) return false;
  if (sha256(sig.image) !== sig.image_sha256) return false;
  const expected = signatureHash(payout, sig);
  if (typeof sig.hash !== "string" || sig.hash.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig.hash));
}
