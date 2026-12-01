import "server-only";
import { INFO, esc, heading, stat } from "./html";
import { footer, shell, signedAtLabel, slug, stampDate, stampSvg, topBar } from "./payouts";
import { dateLong, inr, inrCompact, initials } from "@/lib/format";
import { ledgerTotals, monthShortName, monthlyLedger } from "@/lib/ledger";
import { volumeTotals, withRunningBalance } from "@/lib/volume";

/*
 * Investors report: for one investor or everyone, the volume record (money in /
 * returned, each with its signature), month by month money sent, card charges,
 * EMI and profit, and the totals. Same look and stamp as the payout PDFs.
 */

const EXTRA_CSS = `
.person { margin-top: 26px; break-before: auto; }
.person-head { display: flex; align-items: center; gap: 10px; margin-bottom: 2px; }
.person-head .avatar { width: 30px; height: 30px; font-size: 11px; }
.person-head .name { font-size: 17px; letter-spacing: -0.01em; }
.person-head .sub { color: var(--mute); font-size: 9.5px; }
.tiles4 { display: flex; gap: 6px; margin-top: 10px; }
.tiles4 .stat { flex: 1; text-align: left; padding: 9px 11px; }
.tiles4 .stat b { font-size: 15px; }
.minisig { height: 22px; max-width: 80px; object-fit: contain; vertical-align: middle; }
.stamp-row { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; margin-top: 18px; break-inside: avoid; }
`;

const inRange = (day, f) => (!f.from || day >= f.from) && (!f.to || day <= f.to);
const monthInRange = (m, f) => (!f.from || m >= f.from.slice(0, 7)) && (!f.to || m <= f.to.slice(0, 7));

const STATUS = (m) =>
  m.signature
    ? `<span class="pill green">Signed</span><span class="sub">${esc(m.signature.code)}</span>`
    : m.sign_token
      ? `<span class="pill amber">Awaiting signature</span>`
      : `<span class="pill grey">Not sent</span>`;

function movesTable(moves) {
  if (!moves.length) return `<div class="empty">No volume movements in this range.</div>`;
  return `<div class="box"><table>
<thead><tr><th>Date</th><th>Type</th><th class="n">Amount</th><th class="n">Volume after</th><th>Status</th><th>Signature</th></tr></thead>
<tbody>${moves
    .map(
      (m) => `<tr>
  <td>${esc(dateLong(m.date))}<span class="sub">#${m.id}${m.note ? ` · ${esc(m.note)}` : ""}</span></td>
  <td>${m.kind === "return" ? `<span class="pill red">Returned</span>` : `<span class="pill blue">Money in</span>`}</td>
  <td class="n ${m.kind === "return" ? "bad" : ""}">${m.kind === "return" ? "−" : "+"}${inr(m.amount)}</td>
  <td class="n">${inr(m.balance)}</td>
  <td>${STATUS(m)}${m.signature ? `<span class="sub">${esc(signedAtLabel(m.signature.at))}</span>` : ""}</td>
  <td>${m.signature?.image ? `<img class="minisig" src="${m.signature.image}" alt=""/>` : ""}</td>
</tr>`,
    )
    .join("")}</tbody></table></div>`;
}

function ledgerTable(rows) {
  if (!rows.length) return `<div class="empty">No money sent, card charges or payouts in this range.</div>`;
  const t = ledgerTotals(rows);
  const cell = (v, cls = "") => (v ? `<td class="n ${cls}">${inr(v)}</td>` : `<td class="n muted">—</td>`);
  return `<div class="box"><table>
<thead><tr><th>Month</th><th class="n">Money sent</th><th class="n">Card charges</th><th class="n">EMI paid</th><th class="n">Profit paid</th></tr></thead>
<tbody>${rows.map((r) => `<tr><td>${esc(monthShortName(r.month))}</td>${cell(r.sent)}${cell(r.charges, "bad")}${cell(r.emi)}${cell(r.profit, "good")}</tr>`).join("")}</tbody>
<tfoot><tr><td>Total</td><td class="n">${inr(t.sent)}</td><td class="n">${inr(t.charges)}</td><td class="n">${inr(t.emi)}</td><td class="n">${inr(t.profit)}</td></tr></tfoot>
</table></div>`;
}

/** Per-investor numbers for the range (volume always as of now). */
function summarize(p, f) {
  const running = withRunningBalance(p.moves);
  const moves = running.filter((m) => inRange(m.date, f)).reverse();
  const rows = monthlyLedger({
    payouts: p.payouts.filter((x) => inRange(x.pay_date, f)),
    entries: p.entries.filter((e) => monthInRange(e.month, f)),
  });
  const v = volumeTotals(p.moves);
  const inRangeV = volumeTotals(moves);
  return { ...p, moves, rows, v, inRangeV, t: ledgerTotals(rows) };
}

/** `people`: [{ name, email, moves (with signature incl. image), entries, payouts }]. */
export function buildInvestorReport({ people, ownerName, holder, f, rangeText, verifyBase, today }) {
  const list = people.map((p) => summarize(p, f));
  const sum = (fn) => list.reduce((s, p) => s + fn(p), 0);
  const who = holder ? list[0]?.name ?? holder : "All investors";
  const allMoves = list.flatMap((p) => p.moves);
  const signed = allMoves.filter((m) => m.signature).length;

  const summary = holder
    ? ""
    : `${heading("Everyone", "lime", `${list.length} investor${list.length === 1 ? "" : "s"}`)}
<div class="box"><table>
<thead><tr><th>Investor</th><th class="n">Volume now</th><th class="n">Came in</th><th class="n">Returned</th><th class="n">Money sent</th><th class="n">Card charges</th><th class="n">EMI + profit paid</th></tr></thead>
<tbody>${list
        .map(
          (p) =>
            `<tr><td>${esc(p.name)}</td><td class="n">${inr(p.v.balance)}</td><td class="n">${inr(p.inRangeV.invested)}</td><td class="n bad">${inr(p.inRangeV.returned)}</td><td class="n">${inr(p.t.sent)}</td><td class="n bad">${inr(p.t.charges)}</td><td class="n good">${inr(p.t.emi + p.t.profit)}</td></tr>`,
        )
        .join("")}</tbody>
<tfoot><tr><td>Total</td><td class="n">${inr(sum((p) => p.v.balance))}</td><td class="n">${inr(sum((p) => p.inRangeV.invested))}</td><td class="n">${inr(sum((p) => p.inRangeV.returned))}</td><td class="n">${inr(sum((p) => p.t.sent))}</td><td class="n">${inr(sum((p) => p.t.charges))}</td><td class="n">${inr(sum((p) => p.t.emi + p.t.profit))}</td></tr></tfoot>
</table></div>`;

  const sections = list
    .map(
      (p) => `<section class="person">
${
  holder
    ? ""
    : `<div class="person-head"><span class="avatar">${esc(initials(p.name))}</span><div><div class="name">${esc(p.name)}</div><div class="sub">${p.email ? esc(p.email) : "No login"}</div></div></div>`
}
<div class="tiles4">
  ${stat(inr(p.v.balance), "volume now", "lime")}
  ${stat(inr(p.inRangeV.invested), "came in", "blue")}
  ${stat(inr(p.inRangeV.returned), "returned", "bad")}
  ${stat(inr(p.t.sent), "money sent", "neutral")}
  ${stat(inr(p.t.charges), "card charges", "tds")}
</div>
${heading("Volume record", "blue", "money in and returns, each signed by the investor")}
${movesTable(p.moves)}
${heading("Month by month", "good", "money sent, card charges and what was paid to them")}
${ledgerTable(p.rows)}
</section>`,
    )
    .join("");

  const body = `
${topBar(holder ? who : "All investors", "Investors report", "Investors")}
<section class="hero">
  <div class="who">
    <span class="avatar">${esc(initials(who))}</span>
    <div><div class="title">${esc(who)}</div>
    <div class="meta">${["Investors report", `with ${ownerName}`, rangeText, `generated ${dateLong(today)}`].map(esc).join(" · ")}</div></div>
  </div>
  <div class="stats">
    ${stat(inrCompact(sum((p) => p.v.balance)), "volume now", "lime")}
    ${stat(inrCompact(sum((p) => p.t.sent)), "money sent", "blue")}
    ${stat(inrCompact(sum((p) => p.t.charges)), "card charges", "tds")}
    ${stat(`${signed}/${allMoves.length}`, "signed", allMoves.length && signed === allMoves.length ? "good" : "amber")}
  </div>
</section>
${summary}
${list.length ? sections : `<div class="empty">No investors yet.</div>`}
<div class="stamp-row">
  <div class="note" style="margin:0;flex:1">${INFO}<span>Volume now counts every movement to date; the other figures cover ${esc(rangeText.toLowerCase())}. Money sent and card charges are added by the investors in their portal. Check any signature code at ${esc(verifyBase)}/verify/&lt;code&gt;.</span></div>
  ${stampSvg({ signed: allMoves.length > 0 && signed === allMoves.length, date: stampDate(today) })}
</div>`;

  return {
    html: shell("Investors report", body).replace("</style>", `${EXTRA_CSS}</style>`),
    footer: footer(`Investors report · ${who} · ${rangeText}`),
    filename: `nexarrow-remit_investors_${slug(holder ?? "all")}_${today}.pdf`,
  };
}
