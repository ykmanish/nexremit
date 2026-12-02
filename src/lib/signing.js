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

/** Why a drawn signature (PNG data URL) can't be used, or null when it's fine. */
export function signatureImageProblem(image) {
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image) || image.length < 800) return "Draw your signature in the box.";
  if (image.length > 400_000) return "That signature is too large. Clear it and sign again.";
  return null;
}

/** The fields a signature covers, in a fixed order. `type` is "payout" or "volume". */
function canonical(doc, sig, type = "payout") {
  const signer = [sig.member_id, sig.email, sig.name, sig.at, sig.image_sha256];
  if (type === "volume") {
    return JSON.stringify([
      "nexarrow-remit/volume-signature/v1",
      doc.id,
      doc.owner_id,
      doc.holder_name,
      doc.kind,
      doc.date,
      Number(doc.amount) || 0,
      doc.note ?? "",
      ...signer,
    ]);
  }
  return JSON.stringify([
    "nexarrow-remit/payout-signature/v1",
    doc.id,
    doc.owner_id,
    doc.holder_name,
    doc.pay_date,
    Number(doc.emi_amount) || 0,
    Number(doc.profit_amount) || 0,
    doc.reference ?? "",
    doc.notes ?? "",
    ...signer,
  ]);
}

export function signatureHash(doc, sig, type = "payout") {
  return crypto.createHmac("sha256", secret()).update(canonical(doc, sig, type)).digest("hex");
}

/** Builds the stored signature for a payout or a volume movement. */
export function makeSignature(doc, { member, name, image, ip, ua }, type = "payout") {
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
  const hash = signatureHash(doc, sig, type);
  return { ...sig, hash, code: verificationCode(hash) };
}

/** true when the document still matches what was signed. */
export function signatureIntact(doc, type = "payout") {
  const sig = doc.signature;
  if (!sig) return false;
  if (sha256(sig.image) !== sig.image_sha256) return false;
  const expected = signatureHash(doc, sig, type);
  if (typeof sig.hash !== "string" || sig.hash.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig.hash));
}
