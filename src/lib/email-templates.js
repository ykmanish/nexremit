import "server-only";
import { dateLong, inr } from "@/lib/format";

/*
 * HTML emails in the Nexarrow style: white card on a soft grey page, ink text,
 * a lime accent and flat surfaces. Table layout with inline styles so it holds up
 * in Gmail, Outlook and phone mail apps. Every email has a plain-text twin.
 */

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const INK = "#0d0d0d";
const MUTE = "#7a7a76";
const LINE = "#ebebe8";
const LIME = "#cff27f";

const ist = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});
export const istStamp = (iso) => `${ist.format(new Date(iso))} IST`;

function layout({ preheader, eyebrow, title, intro, body = "", footerNote }) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f2f2ef;font-family:${FONT};color:${INK};">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2ef;padding:28px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
    <tr><td style="padding:0 6px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="width:30px;height:30px;border-radius:15px;background:${LIME};text-align:center;font-size:15px;line-height:30px;color:${INK};">&#8599;</td>
        <td style="padding-left:10px;font-size:15px;letter-spacing:-0.01em;color:${INK};">nexarrow <span style="color:${MUTE};">Remit</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#ffffff;border-radius:24px;padding:32px 28px;">
      ${eyebrow ? `<span style="display:inline-block;background:#ededeb;color:#4a4a47;border-radius:999px;padding:5px 11px;font-size:12px;">${esc(eyebrow)}</span>` : ""}
      <h1 style="margin:${eyebrow ? "16px" : "0"} 0 0;font-size:26px;line-height:1.15;font-weight:500;letter-spacing:-0.02em;color:${INK};">${esc(title)}</h1>
      ${intro ? `<p style="margin:10px 0 0;font-size:15px;line-height:1.55;color:#4a4a47;">${intro}</p>` : ""}
      ${body}
    </td></tr>
    <tr><td style="padding:18px 8px 0;font-size:12px;line-height:1.6;color:${MUTE};">
      ${footerNote ? `${footerNote}<br>` : ""}Sent by Nexarrow Remit · nexarrow.eu
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

const button = (href, label) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px;"><tr><td style="background:${INK};border-radius:999px;">
<a href="${esc(href)}" style="display:inline-block;padding:13px 24px;font-size:15px;color:#ffffff;text-decoration:none;">${esc(label)} &rarr;</a>
</td></tr></table>`;

/** Key/value rows in a soft panel. */
const facts = (rows) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;background:#f6f6f5;border-radius:16px;">
${rows
  .filter(Boolean)
  .map(
    ([k, v], i) =>
      `<tr><td style="padding:11px 16px;font-size:13px;color:${MUTE};${i ? `border-top:1px solid ${LINE};` : ""}">${esc(k)}</td><td align="right" style="padding:11px 16px;font-size:14px;color:${INK};${i ? `border-top:1px solid ${LINE};` : ""}">${v}</td></tr>`,
  )
  .join("")}
</table>`;

const amountTiles = (p) => {
  const tile = (label, value, bg, fg) =>
    `<td style="padding:4px;"><div style="background:${bg};border-radius:14px;padding:12px 14px;"><div style="font-size:12px;color:${fg};opacity:.85;">${label}</div><div style="margin-top:4px;font-size:20px;letter-spacing:-0.02em;color:${fg};">${value}</div></div></td>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px -4px 0;"><tr>
${p.emi_amount > 0 ? tile("EMI", inr(p.emi_amount), "#e8eefb", "#2a56a8") : ""}
${p.profit_amount > 0 ? tile("Profit", inr(p.profit_amount), "#e3f4ea", "#1d6f45") : ""}
${tile("Total", inr(p.total), "#eef9d4", "#3d5a0c")}
</tr></table>`;
};

const kindOf = (p) => [p.emi_amount > 0 && "EMI", p.profit_amount > 0 && "Profit"].filter(Boolean).join(" + ");

/* ───────── One-time code (first login) ───────── */

export function otpEmail({ name, code, minutes }) {
  const digits = code
    .split("")
    .map((d) => `<td style="padding:0 3px;"><div style="width:42px;height:52px;line-height:52px;text-align:center;border-radius:12px;background:#f6f6f5;border:1px solid ${LINE};font-size:24px;color:${INK};">${d}</div></td>`)
    .join("");
  return {
    subject: `${code} is your Nexarrow Remit code`,
    text: `Hi ${name},\n\nYour code to finish setting up your Nexarrow Remit login is ${code}.\nIt works for ${minutes} minutes. If you didn't try to log in, ignore this email.`,
    html: layout({
      preheader: `Your code is ${code}`,
      eyebrow: "Verify your email",
      title: "Your one-time code",
      intro: `Hi ${esc(name)}, enter this code to confirm this email is yours and set your own password.`,
      body: `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px;"><tr>${digits}</tr></table>
<p style="margin:18px 0 0;font-size:13px;color:${MUTE};">It works for ${minutes} minutes. If you didn't try to log in, you can ignore this email.</p>`,
    }),
  };
}

/* ───────── New login ───────── */

export function inviteEmail({ name, ownerName, email, password, loginUrl }) {
  return {
    subject: `${ownerName} set up your Nexarrow Remit login`,
    text: `Hi ${name},\n\n${ownerName} set up a login for you to see and sign your payouts.\n\nLog in: ${loginUrl}\nEmail: ${email}\nOne-time password: ${password}\n\nWe'll email you a code the first time, then you choose your own password.`,
    html: layout({
      preheader: "Your login to see and sign your payouts",
      eyebrow: "Your login",
      title: `Welcome, ${name}`,
      intro: `${esc(ownerName)} set up a login for you. You'll see every EMI and profit payment, and sign for the ones you receive.`,
      body: `${facts([
        ["Email", esc(email)],
        ["One-time password", `<span style="font-family:Menlo,Consolas,monospace;font-size:16px;letter-spacing:.06em;">${esc(password)}</span>`],
      ])}
${button(loginUrl, "Log in")}
<p style="margin:18px 0 0;font-size:13px;color:${MUTE};">The first time you log in we'll email you a code, then you choose your own password.</p>`,
    }),
  };
}

/* ───────── Please sign ───────── */

export function signRequestEmail({ name, ownerName, payout: p, url, email }) {
  return {
    subject: `Please sign: ${inr(p.total)} received on ${dateLong(p.pay_date)}`,
    text: `Hi ${name},\n\n${ownerName} paid you ${inr(p.total)} (${kindOf(p)}) on ${dateLong(p.pay_date)}. Please confirm by signing:\n${url}\n\nLog in with ${email} to sign.`,
    html: layout({
      preheader: `${ownerName} paid you ${inr(p.total)}. Please sign to confirm.`,
      eyebrow: "Signature requested",
      title: `Confirm you received ${inr(p.total)}`,
      intro: `Hi ${esc(name)}, ${esc(ownerName)} recorded this payment to you. Please check it and sign.`,
      body: `${amountTiles(p)}
${facts([
  ["Date paid", esc(dateLong(p.pay_date))],
  ["Covers", esc(kindOf(p))],
  p.reference ? ["Reference", esc(p.reference)] : null,
  p.notes ? ["Notes", esc(p.notes)] : null,
])}
${button(url, "Review and sign")}
<p style="margin:18px 0 0;font-size:13px;color:${MUTE};">Only you can sign: log in with ${esc(email)}.</p>`,
    }),
  };
}

/* ───────── Signed: certificate to both parties ───────── */

export function signedEmail({ forOwner, ownerName, payout: p, verifyUrl, emailVerifiedAt }) {
  const sig = p.signature;
  const title = forOwner ? `${p.holder_name} signed for ${inr(p.total)}` : `You signed for ${inr(p.total)}`;
  const intro = forOwner
    ? `${esc(p.holder_name)} confirmed receiving your payment of ${esc(dateLong(p.pay_date))}. The stamped certificate is attached.`
    : `Thanks, ${esc(p.holder_name)}. Here's your stamped certificate for the payment from ${esc(ownerName)}. Keep it for your records.`;

  const certificate = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;border:1px solid ${LINE};border-radius:18px;">
<tr><td style="padding:18px 18px 6px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td style="font-size:13px;color:${MUTE};">Certificate of signature</td>
    <td align="right"><span style="display:inline-block;border:2px solid #1d6f45;color:#1d6f45;border-radius:999px;padding:4px 12px;font-size:12px;letter-spacing:.12em;">SIGNED &#10003;</span></td>
  </tr></table>
  <div style="margin-top:8px;font-size:22px;letter-spacing:.08em;color:${INK};font-family:Menlo,Consolas,monospace;">${esc(sig.code)}</div>
</td></tr>
<tr><td style="padding:0 6px 6px;">${facts([
    ["Paid by", esc(ownerName)],
    ["Paid to", esc(p.holder_name)],
    ["Amount", esc(inr(p.total, { decimals: true }))],
    ["Date paid", esc(dateLong(p.pay_date))],
    ["Signed by", esc(sig.name)],
    ["Verified email", esc(sig.email)],
    emailVerifiedAt ? ["Email confirmed by code", esc(istStamp(emailVerifiedAt))] : null,
    ["Timestamp", esc(istStamp(sig.at))],
  ])}</td></tr>
<tr><td style="padding:6px 18px 18px;font-size:11px;line-height:1.5;color:${MUTE};word-break:break-all;">Fingerprint ${esc(sig.hash)}</td></tr>
</table>`;

  return {
    subject: forOwner ? `Signed: ${p.holder_name} confirmed ${inr(p.total)}` : `Your signed receipt for ${inr(p.total)}`,
    text: `${title}\n\nPaid by: ${ownerName}\nPaid to: ${p.holder_name}\nAmount: ${inr(p.total)}\nDate paid: ${dateLong(p.pay_date)}\nSigned by: ${sig.name} (${sig.email})\nTimestamp: ${istStamp(sig.at)}\nVerification code: ${sig.code}\nVerify: ${verifyUrl}\n\nThe stamped certificate PDF is attached.`,
    html: layout({
      preheader: `${sig.name} signed at ${istStamp(sig.at)} · code ${sig.code}`,
      eyebrow: "Signed",
      title,
      intro,
      body: `${amountTiles(p)}${certificate}${button(verifyUrl, "Verify this signature")}`,
      footerNote: "Anyone can check the code on the verify page; it shows if anything changed after signing.",
    }),
  };
}

/* ───────── Volume movements (money in / returned) ───────── */

const moveWords = (m) =>
  m.kind === "return"
    ? { eyebrow: "Volume returned", what: "returned to you", title: `Confirm you got ${inr(m.amount)} back`, tone: ["#fdebe3", "#a8391a"] }
    : { eyebrow: "Investment received", what: "received as your investment", title: `Confirm you invested ${inr(m.amount)}`, tone: ["#e8eefb", "#2a56a8"] };

const amountTile = (label, value, [bg, fg]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;"><tr><td style="background:${bg};border-radius:14px;padding:14px 16px;"><div style="font-size:12px;color:${fg};opacity:.85;">${label}</div><div style="margin-top:4px;font-size:24px;letter-spacing:-0.02em;color:${fg};">${value}</div></td></tr></table>`;

export function moveRequestEmail({ name, ownerName, move: m, url, email, balanceAfter }) {
  const w = moveWords(m);
  return {
    subject: `Please sign: ${inr(m.amount)} ${m.kind === "return" ? "returned" : "invested"} on ${dateLong(m.date)}`,
    text: `Hi ${name},

${ownerName} recorded ${inr(m.amount)} ${w.what} on ${dateLong(m.date)}. Please confirm by signing:
${url}

Log in with ${email} to sign.`,
    html: layout({
      preheader: `${ownerName} recorded ${inr(m.amount)} ${w.what}. Please sign to confirm.`,
      eyebrow: w.eyebrow,
      title: w.title,
      intro: `Hi ${esc(name)}, ${esc(ownerName)} recorded this on your investment. Please check it and sign.`,
      body: `${amountTile(m.kind === "return" ? "Returned to you" : "Invested", inr(m.amount), w.tone)}
${facts([
  ["Date", esc(dateLong(m.date))],
  ["Type", m.kind === "return" ? "Volume returned" : "Money in"],
  balanceAfter != null ? ["Your volume after this", esc(inr(balanceAfter))] : null,
  m.note ? ["Note", esc(m.note)] : null,
])}
${button(url, "Review and sign")}
<p style="margin:18px 0 0;font-size:13px;color:${MUTE};">Only you can sign: log in with ${esc(email)}.</p>`,
    }),
  };
}

export function moveSignedEmail({ forOwner, ownerName, move: m, verifyUrl, emailVerifiedAt }) {
  const sig = m.signature;
  const isReturn = m.kind === "return";
  const what = isReturn ? `got ${inr(m.amount)} back` : `invested ${inr(m.amount)}`;
  const title = forOwner ? `${m.holder_name} signed: ${what}` : `You signed: ${what}`;
  const certificate = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;border:1px solid ${LINE};border-radius:18px;">
<tr><td style="padding:18px 18px 6px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td style="font-size:13px;color:${MUTE};">Certificate of signature</td>
    <td align="right"><span style="display:inline-block;border:2px solid #1d6f45;color:#1d6f45;border-radius:999px;padding:4px 12px;font-size:12px;letter-spacing:.12em;">SIGNED &#10003;</span></td>
  </tr></table>
  <div style="margin-top:8px;font-size:22px;letter-spacing:.08em;color:${INK};font-family:Menlo,Consolas,monospace;">${esc(sig.code)}</div>
</td></tr>
<tr><td style="padding:0 6px 6px;">${facts([
    ["Investor", esc(m.holder_name)],
    [isReturn ? "Returned by" : "Received by", esc(ownerName)],
    ["Type", isReturn ? "Volume returned" : "Money in"],
    ["Amount", esc(inr(m.amount, { decimals: true }))],
    ["Date", esc(dateLong(m.date))],
    ["Signed by", esc(sig.name)],
    ["Verified email", esc(sig.email)],
    emailVerifiedAt ? ["Email confirmed by code", esc(istStamp(emailVerifiedAt))] : null,
    ["Timestamp", esc(istStamp(sig.at))],
  ])}</td></tr>
<tr><td style="padding:6px 18px 18px;font-size:11px;line-height:1.5;color:${MUTE};word-break:break-all;">Fingerprint ${esc(sig.hash)}</td></tr>
</table>`;
  return {
    subject: forOwner ? `Signed: ${m.holder_name} ${what}` : `Your signed record: ${what}`,
    text: `${title}

Investor: ${m.holder_name}
Type: ${isReturn ? "Volume returned" : "Money in"}
Amount: ${inr(m.amount)}
Date: ${dateLong(m.date)}
Signed by: ${sig.name} (${sig.email})
Timestamp: ${istStamp(sig.at)}
Verification code: ${sig.code}
Verify: ${verifyUrl}

The stamped certificate PDF is attached.`,
    html: layout({
      preheader: `${sig.name} signed at ${istStamp(sig.at)} · code ${sig.code}`,
      eyebrow: "Signed",
      title,
      intro: forOwner
        ? `${esc(m.holder_name)} confirmed this movement on their investment. The stamped certificate is attached.`
        : `Thanks, ${esc(m.holder_name)}. Here's your stamped certificate. Keep it for your records.`,
      body: `${amountTile(isReturn ? "Returned" : "Invested", inr(m.amount), moveWords(m).tone)}${certificate}${button(verifyUrl, "Verify this signature")}`,
      footerNote: "Anyone can check the code on the verify page; it shows if anything changed after signing.",
    }),
  };
}
