import "server-only";
import { CSS, INFO, MARK, esc, fonts, heading, stat } from "./html";
import { dateLong, inr, initials } from "@/lib/format";
import { payoutKind, payoutStatus, payoutTotal, payoutTotals } from "@/lib/payouts";

/*
 * PDFs for payouts: a one-page receipt for a single payout, and a statement for
 * a person over a date range. Both carry the drawn signature, who signed it
 * (verified login email), when, the verification code and a stamp.
 */

const EXTRA_CSS = `
.stamp { position: relative; display: inline-block; transform: rotate(-11deg); opacity: .9; }
.sigbox { margin-top: 10px; display: grid; grid-template-columns: 1.1fr 1fr; gap: 12px; break-inside: avoid; }
.sigpad { background: #fafafa; border-radius: 12px; padding: 12px 14px; min-height: 120px; display: flex; flex-direction: column; justify-content: space-between; }
.sigpad img { max-width: 100%; max-height: 92px; object-fit: contain; align-self: flex-start; }
.sigpad .line { border-top: 1px solid #d9d9d9; margin-top: 6px; padding-top: 5px; color: var(--mute); font-size: 9px; }
.sigpad.empty { align-items: center; justify-content: center; color: var(--mute); text-align: center; }
.facts { width: 100%; font-size: 9.6px; }
.facts td { padding: 5px 0; border-bottom: 1px solid #f0f0f0; }
.facts td:first-child { color: var(--mute); width: 38%; }
.code { font-family: "Aeonik", "Manrope", monospace; letter-spacing: .06em; font-size: 12px; }
.hash { word-break: break-all; color: var(--mute); font-size: 8px; line-height: 1.4; }
.receipt-amounts { display: flex; gap: 8px; margin-top: 4px; }
.receipt-amounts .stat { flex: 1; text-align: left; padding: 12px 14px; }
.receipt-amounts .stat b { font-size: 22px; }
.stamp-row { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; margin-top: 18px; break-inside: avoid; }
.minisig { height: 26px; max-width: 90px; object-fit: contain; vertical-align: middle; }
.sig-list { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin-top: 8px; }
.sig-list .sigpad { min-height: 0; padding: 10px; }
.sig-list .sigpad img { max-height: 52px; }
.pill.ok { background: var(--good-bg); color: var(--good); }
`;

const STATUS_PILL = {
  signed: `<span class="pill green">Signed</span>`,
  awaiting: `<span class="pill amber">Awaiting signature</span>`,
  draft: `<span class="pill grey">Not sent</span>`,
};

export const stampDate = (iso) => dateLong(String(iso).slice(0, 10)).toUpperCase();
/** Calendar day in India for a timestamp, e.g. a signature made at 00:05 IST. */
export const istDay = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(iso));

/**
 * Round rubber stamp. Green "SIGNED & VERIFIED" with the signing date, or an
 * amber "PAID · AWAITING SIGNATURE" one for unsigned payouts.
 */
export function stampSvg({ signed, date, size = 132 }) {
  const color = signed ? "#1d6f45" : "#a86d00";
  const ring = signed ? "NEXARROW REMIT • PAYMENT RECEIVED • SIGNED •" : "NEXARROW REMIT • PAID • SIGNATURE PENDING •";
  const mid = signed ? "SIGNED" : "PAID";
  return `<span class="stamp"><svg width="${size}" height="${size}" viewBox="0 0 200 200" aria-hidden="true">
  <defs><path id="ring-${signed ? "s" : "u"}" d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0"/></defs>
  <circle cx="100" cy="100" r="95" fill="none" stroke="${color}" stroke-width="4"/>
  <circle cx="100" cy="100" r="88" fill="none" stroke="${color}" stroke-width="1.5"/>
  <circle cx="100" cy="100" r="58" fill="none" stroke="${color}" stroke-width="1.5"/>
  <text fill="${color}" font-family="Aeonik, Manrope, sans-serif" font-size="13.5" letter-spacing="2.2"><textPath href="#ring-${signed ? "s" : "u"}" startOffset="0">${ring}</textPath></text>
  <text x="100" y="96" text-anchor="middle" fill="${color}" font-family="Aeonik, Manrope, sans-serif" font-size="${signed ? 25 : 30}" letter-spacing="1.5">${mid}</text>
  <text x="100" y="116" text-anchor="middle" fill="${color}" font-family="Aeonik, Manrope, sans-serif" font-size="10" letter-spacing="1">${esc(date)}</text>
  <text x="100" y="131" text-anchor="middle" fill="${color}" font-family="Aeonik, Manrope, sans-serif" font-size="8" letter-spacing="1">${signed ? "VERIFIED" : "UNSIGNED"}</text>
</svg></span>`;
}

export function shell(title, body) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)} · Nexarrow Remit</title><style>${fonts()}${CSS}${EXTRA_CSS}</style></head><body>${body}</body></html>`;
}

export function footer(label) {
  return `<div style="width:100%;padding:0 13mm;display:flex;justify-content:space-between;font-family:Aeonik,Manrope,Helvetica,Arial,sans-serif;font-size:8.5px;color:#8a8a8a;-webkit-print-color-adjust:exact;"><style>${fonts()}</style><span>Nexarrow Remit · ${esc(label)}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
}

export function topBar(crumb, tag, section = "Payouts") {
  return `<header class="top">
  <span class="brand">${MARK}<span>Nexarrow Remit</span></span>
  <span class="crumbs"><span>${esc(section)} · ${esc(crumb)}</span></span>
  <span class="tag"><i></i>${esc(tag)}</span>
</header>`;
}

const istTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});
export const signedAtLabel = (iso) => `${istTime.format(new Date(iso))} IST`;

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function signatureBlock(p, { intact, verifyBase }) {
  const sig = p.signature;
  if (!sig) {
    return `<div class="sigbox">
  <div class="sigpad empty">Not signed yet.<br/>${p.sign_token ? `Sent to ${esc(p.recipient_email ?? "")} to sign.` : "No signing link sent."}</div>
  <div></div>
</div>`;
  }
  return `<div class="sigbox">
  <div class="sigpad">
    <img src="${sig.image}" alt="Signature"/>
    <div class="line">Signed by ${esc(sig.name)} · ${esc(sig.email)}</div>
  </div>
  <table class="facts">
    <tr><td>Signed by</td><td>${esc(sig.name)}</td></tr>
    <tr><td>Verified login email</td><td>${esc(sig.email)}</td></tr>
    ${p.email_verified_at ? `<tr><td>Email confirmed by code</td><td>${esc(signedAtLabel(p.email_verified_at))}</td></tr>` : ""}
    <tr><td>Signed at</td><td>${esc(signedAtLabel(sig.at))}</td></tr>
    <tr><td>Verification code</td><td><span class="code">${esc(sig.code)}</span> ${intact ? `<span class="pill ok">Intact</span>` : `<span class="pill red">Changed after signing</span>`}</td></tr>
    <tr><td>Check it at</td><td>${esc(`${verifyBase}/verify/${sig.code}`)}</td></tr>
    <tr><td>Fingerprint</td><td class="hash">${esc(sig.hash)}</td></tr>
  </table>
</div>`;
}

/** One payout on one page. `payout` includes its signature (with image). */
export function buildPayoutReceipt({ payout: p, ownerName, intact, verifyBase, today }) {
  const status = payoutStatus(p);
  const amountTiles = [
    p.emi_amount > 0 ? stat(inr(p.emi_amount, { decimals: true }), "EMI", "blue") : "",
    p.profit_amount > 0 ? stat(inr(p.profit_amount, { decimals: true }), "Profit", "good") : "",
    stat(inr(payoutTotal(p), { decimals: true }), "Total paid", "lime"),
  ].join("");

  const body = `
${topBar(`Receipt #${p.id}`, "Payment receipt")}
<section class="hero">
  <div class="who">
    <span class="avatar">${esc(initials(p.holder_name))}</span>
    <div><div class="title">${esc(p.holder_name)}</div>
    <div class="meta">Payment receipt #${p.id} · ${esc(payoutKind(p))} · paid ${esc(dateLong(p.pay_date))} by ${esc(ownerName)}</div></div>
  </div>
  <div class="stats">${STATUS_PILL[status]}</div>
</section>
<div class="receipt-amounts">${amountTiles}</div>
${heading("Details", "blue")}
<table class="facts">
  <tr><td>Paid to</td><td>${esc(p.holder_name)}</td></tr>
  <tr><td>Paid by</td><td>${esc(ownerName)}</td></tr>
  <tr><td>Payment date</td><td>${esc(dateLong(p.pay_date))}</td></tr>
  <tr><td>Covers</td><td>${esc(payoutKind(p))}</td></tr>
  ${p.emi_amount > 0 ? `<tr><td>EMI</td><td>${inr(p.emi_amount, { decimals: true })}</td></tr>` : ""}
  ${p.profit_amount > 0 ? `<tr><td>Profit</td><td>${inr(p.profit_amount, { decimals: true })}</td></tr>` : ""}
  <tr><td>Total</td><td>${inr(payoutTotal(p), { decimals: true })}</td></tr>
  ${p.reference ? `<tr><td>Reference</td><td>${esc(p.reference)}</td></tr>` : ""}
  ${p.notes ? `<tr><td>Notes</td><td>${esc(p.notes)}</td></tr>` : ""}
</table>
${heading("Acknowledgement", status === "signed" ? "good" : "amber", status === "signed" ? "signed by the recipient" : "")}
${status === "signed" ? `<p class="muted" style="margin:0 0 4px">${esc(p.signature.name)} confirmed receiving ${inr(payoutTotal(p), { decimals: true })} on ${esc(dateLong(p.pay_date))}, signing in with ${esc(p.signature.email)}.</p>` : ""}
${signatureBlock(p, { intact, verifyBase })}
<div class="stamp-row">
  <div class="note" style="margin:0;flex:1">${INFO}<span>${
    status === "signed"
      ? "Only the person with this login email could sign: the link works only when they are logged in with it. The fingerprint seals the amounts, date, signer and signature together; any later change shows on the verify page."
      : "This payout hasn't been signed by the recipient yet."
  }</span></div>
  ${stampSvg({ signed: status === "signed", date: stampDate(status === "signed" ? istDay(p.signature.at) : p.pay_date) })}
</div>`;

  return {
    html: shell(`Receipt #${p.id}`, body),
    footer: footer(`Payment receipt #${p.id} · generated ${dateLong(today)}`),
    filename: `nexarrow-remit_payout-${p.id}_${slug(p.holder_name)}_${p.pay_date}.pdf`,
  };
}

/** A person's (or everyone's) payouts over a range, with every signature. */
export function buildPayoutStatement({ payouts, ownerName, holder, rangeText, statusLabel, verifyBase, today }) {
  const t = payoutTotals(payouts);
  const who = holder ?? "All people";
  const rows = payouts
    .map(
      (p) => `<tr>
  <td>${esc(dateLong(p.pay_date))}<span class="sub">#${p.id}${p.reference ? ` · ${esc(p.reference)}` : ""}</span></td>
  ${holder ? "" : `<td>${esc(p.holder_name)}</td>`}
  <td class="n">${p.emi_amount > 0 ? inr(p.emi_amount) : '<span class="muted">—</span>'}</td>
  <td class="n">${p.profit_amount > 0 ? inr(p.profit_amount) : '<span class="muted">—</span>'}</td>
  <td class="n">${inr(payoutTotal(p))}</td>
  <td>${STATUS_PILL[payoutStatus(p)]}${p.signature ? `<span class="sub">${esc(p.signature.code)}</span>` : ""}</td>
  <td>${p.signature ? `<img class="minisig" src="${p.signature.image}" alt=""/>` : ""}</td>
</tr>`,
    )
    .join("");

  const signed = payouts.filter((p) => p.signature);
  const sigCards = signed
    .map(
      (p) => `<div class="sigpad">
  <img src="${p.signature.image}" alt=""/>
  <div class="line">#${p.id} · ${esc(dateLong(p.pay_date))} · ${inr(payoutTotal(p))}<br/>${esc(p.signature.name)} · ${esc(p.signature.email)}<br/>${esc(signedAtLabel(p.signature.at))} · <span class="code" style="font-size:9px">${esc(p.signature.code)}</span>${p.intact === false ? ' · <span class="bad">changed after signing</span>' : ""}</div>
</div>`,
    )
    .join("");

  const body = `
${topBar("Statement", "Payout statement")}
<section class="hero">
  <div class="who">
    <span class="avatar">${esc(initials(who))}</span>
    <div><div class="title">${esc(who)}</div>
    <div class="meta">${[`Payout statement`, `paid by ${ownerName}`, rangeText, statusLabel, `generated ${dateLong(today)}`].filter(Boolean).map(esc).join(" · ")}</div></div>
  </div>
  <div class="stats">
    ${stat(inr(t.total), "total paid", "lime")}
    ${stat(inr(t.emi), "EMI", "blue")}
    ${stat(inr(t.profit), "profit", "good")}
    ${stat(`${t.signed}/${t.count}`, "signed", t.signed === t.count && t.count ? "good" : "amber")}
  </div>
</section>
${heading("Payouts", "blue", `${t.count} record${t.count === 1 ? "" : "s"}`)}
${
  payouts.length
    ? `<div class="box"><table>
<thead><tr><th>Date</th>${holder ? "" : "<th>Person</th>"}<th class="n">EMI</th><th class="n">Profit</th><th class="n">Total</th><th>Status</th><th>Signature</th></tr></thead>
<tbody>${rows}</tbody>
<tfoot><tr><td>Total</td>${holder ? "" : "<td></td>"}<td class="n">${inr(t.emi)}</td><td class="n">${inr(t.profit)}</td><td class="n">${inr(t.total)}</td><td colspan="2">${t.signed} of ${t.count} signed</td></tr></tfoot>
</table></div>`
    : `<div class="empty">No payouts in this range.</div>`
}
${signed.length ? `${heading("Signatures", "good", "each signed with the recipient's own login")}<div class="sig-list">${sigCards}</div>` : ""}
<div class="stamp-row">
  <div class="note" style="margin:0;flex:1">${INFO}<span>Each signature can only be made by the person logged in with the email shown. Check any code at ${esc(verifyBase)}/verify/&lt;code&gt;: it confirms the amounts, date and signer haven't changed since signing.</span></div>
  ${stampSvg({ signed: t.count > 0 && t.signed === t.count, date: stampDate(today) })}
</div>`;

  return {
    html: shell("Payout statement", body),
    footer: footer(`Payout statement · ${who} · ${rangeText}`),
    filename: `nexarrow-remit_payouts_${slug(holder ?? "all")}_${today}.pdf`,
  };
}

/** One volume movement (money in / returned) on one page, signed and stamped. */
export function buildMoveReceipt({ move: m, ownerName, intact, verifyBase, today, balanceAfter }) {
  const signed = Boolean(m.signature);
  const isReturn = m.kind === "return";
  const label = isReturn ? "Volume returned" : "Money in";
  const body = `
${topBar(`Volume #${m.id}`, `${label} certificate`, "Investment")}
<section class="hero">
  <div class="who">
    <span class="avatar">${esc(initials(m.holder_name))}</span>
    <div><div class="title">${esc(m.holder_name)}</div>
    <div class="meta">${esc(label)} #${m.id} · ${esc(dateLong(m.date))} · ${isReturn ? `returned by ${esc(ownerName)}` : `received by ${esc(ownerName)}`}</div></div>
  </div>
  <div class="stats">${signed ? `<span class="pill green">Signed</span>` : m.sign_token ? `<span class="pill amber">Awaiting signature</span>` : `<span class="pill grey">Not sent</span>`}</div>
</section>
<div class="receipt-amounts">
  ${stat(inr(m.amount, { decimals: true }), isReturn ? "Returned to investor" : "Invested", isReturn ? "bad" : "blue")}
  ${balanceAfter != null ? stat(inr(balanceAfter, { decimals: true }), "Volume after this", "lime") : ""}
</div>
${heading("Details", "blue")}
<table class="facts">
  <tr><td>Investor</td><td>${esc(m.holder_name)}</td></tr>
  <tr><td>${isReturn ? "Returned by" : "Received by"}</td><td>${esc(ownerName)}</td></tr>
  <tr><td>Type</td><td>${esc(label)}</td></tr>
  <tr><td>Date</td><td>${esc(dateLong(m.date))}</td></tr>
  <tr><td>Amount</td><td>${inr(m.amount, { decimals: true })}</td></tr>
  ${balanceAfter != null ? `<tr><td>Volume after this</td><td>${inr(balanceAfter, { decimals: true })}</td></tr>` : ""}
  ${m.note ? `<tr><td>Note</td><td>${esc(m.note)}</td></tr>` : ""}
</table>
${heading("Acknowledgement", signed ? "good" : "amber", signed ? "signed by the investor" : "")}
${signed ? `<p class="muted" style="margin:0 0 4px">${esc(m.signature.name)} confirmed ${isReturn ? `receiving ${inr(m.amount, { decimals: true })} back` : `investing ${inr(m.amount, { decimals: true })}`} on ${esc(dateLong(m.date))}, signing in with ${esc(m.signature.email)}.</p>` : ""}
${signatureBlock(m, { intact, verifyBase })}
<div class="stamp-row">
  <div class="note" style="margin:0;flex:1">${INFO}<span>${
    signed
      ? "Only the person with this login email could sign. The fingerprint seals the amount, date, type, signer and signature together; any later change shows on the verify page."
      : "This record hasn't been signed by the investor yet."
  }</span></div>
  ${stampSvg({ signed, date: stampDate(signed ? istDay(m.signature.at) : m.date) })}
</div>`;
  return {
    html: shell(`Volume #${m.id}`, body),
    footer: footer(`${label} #${m.id} · generated ${dateLong(today)}`),
    filename: `nexarrow-remit_volume-${m.id}_${slug(m.holder_name)}_${m.date}.pdf`,
  };
}
