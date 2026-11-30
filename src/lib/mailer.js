import "server-only";
import nodemailer from "nodemailer";

/*
 * Outgoing email over SMTP (Google Workspace for nexarrow.eu). Set in the env file:
 *   SMTP_HOST=smtp.gmail.com  SMTP_PORT=465  SMTP_USER=…  SMTP_PASS=<app password>
 *   MAIL_FROM="Nexarrow Remit <manish@nexarrow.eu>"
 * Without SMTP_USER / SMTP_PASS, email is switched off and the app works as before.
 */

const devMail = () => Boolean(process.env.MAIL_DEV_DIR) && process.env.NODE_ENV !== "production";

export const mailEnabled = () => devMail() || Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

const g = globalThis;
function transport() {
  if (!g.__remitMailer) {
    const port = Number(process.env.SMTP_PORT || 465);
    g.__remitMailer = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return g.__remitMailer;
}

/** Local development: MAIL_DEV_DIR saves each email as .html (and attachments) instead of sending. */
async function saveToDevDir({ to, subject, html, attachments }) {
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const dir = process.env.MAIL_DEV_DIR;
  await fs.mkdir(dir, { recursive: true });
  const stem = `${Date.now()}-${String(to).replace(/[^a-z0-9]+/gi, "_")}`;
  await fs.writeFile(path.join(dir, `${stem}.html`), `<!-- To: ${to} | Subject: ${subject} -->
${html}`);
  for (const a of attachments ?? []) await fs.writeFile(path.join(dir, `${stem}-${a.filename}`), a.content);
  console.log(`[mail:dev] ${subject} → ${to}`);
  return { ok: true };
}

/** Sends one email. Never throws: returns { ok } or { ok: false, error }. */
export async function sendMail({ to, subject, html, text, attachments, replyTo }) {
  if (!mailEnabled()) return { ok: false, error: "Email isn't set up." };
  if (devMail()) return saveToDevDir({ to, subject, html, attachments });
  try {
    await transport().sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      replyTo,
      subject,
      html,
      text,
      attachments,
    });
    return { ok: true };
  } catch (error) {
    console.error("[mail]", subject, "→", to, error?.response ?? error?.message);
    return { ok: false, error: "The email couldn't be sent." };
  }
}
