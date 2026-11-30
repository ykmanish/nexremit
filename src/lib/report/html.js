import "server-only";
import fs from "node:fs";
import path from "node:path";
import { byAccount, monthly, tdsByFy, totals } from "@/lib/stats";
import { date, dateLong, dateShort, eur, inr, inrCompact, initials, number, pct, signedInr } from "@/lib/format";
import { REPORT_STATUSES, REPORT_TYPES, filterAccounts, filterRows } from "@/lib/report-filters";
import { project } from "@/lib/projection";

/*
 * Builds the HTML for a PDF report. Layout follows the "attendance adjustments"
 * reference: a top bar, a title with stat tiles, hairline tables with tinted
 * pills, a note box and a page-counter footer. Aeonik (regular.otf) is the text
 * face; Manrope fills in ₹ and €, which Aeonik doesn't have.
 */

// Fonts are read once per server process and inlined, so Chrome needs no network.
let fontCss;
export function fonts() {
  if (!fontCss) {
    const dir = path.join(process.cwd(), "src", "app", "fonts");
    const b64 = (f) => fs.readFileSync(path.join(dir, f)).toString("base64");
    fontCss = `
@font-face { font-family: "Aeonik"; src: url(data:font/otf;base64,${b64("aeonik-regular.otf")}) format("opentype"); }
@font-face { font-family: "Manrope"; src: url(data:font/ttf;base64,${b64("manrope-regular.ttf")}) format("truetype"); }`;
  }
  return fontCss;
}

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const MARK = `<svg viewBox="0 0 400 403" width="20" height="20" aria-hidden="true"><polygon fill="#cff27f" points="395,201.5 383.2,268.2 349.4,326.8 297.5,370.4 233.9,393.5 166.1,393.5 102.5,370.4 50.6,326.8 16.8,268.2 5,201.5 16.8,134.8 50.6,76.2 102.5,32.6 166.1,9.5 233.9,9.5 297.5,32.6 349.4,76.2 383.2,134.8"/><path fill="#0d0d0d" d="M264.4 268.1L275.3 257.2L271.1 252.4C252 230.7 252.5 193.7 272.4 154.1L275.9 147.3L265.1 136.6L254.3 125.9L245.4 130.3C207.4 149.4 169.9 149.3 148.7 130.1L144.9 126.6L133.7 137.8L122.6 148.9L125 151.6C139.2 166.8 174.6 179 197.4 176.6L203.5 175.9L163.5 215.9L123.5 256L134.8 267.2L146 278.5L186 238.5L226.1 198.5L225.4 205C223.8 222.3 229.4 245.7 239.4 262.2C243.3 268.8 251.5 279 252.8 279C253.2 279 258.4 274.1 264.4 268.1Z"/></svg>`;
export const INFO = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>`;

/*
 * Colour system. Each metric keeps one colour everywhere: tile tint, bar, dot.
 *   good / bad  profit and ROI (status: always paired with a +/− sign)
 *   blue        principal remitted
 *   tds         TDS (pink)
 *   amber       money still in transit
 *   lime        brand accent
 * The TDS | principal | profit composition order keeps pink and green apart
 * (they collide for deuteranopes); segments also get 2px gaps and labels.
 */
export const CSS = `
:root {
  --ink: #141414; --mute: #8a8a8a; --line: #ededed;
  --good: #1d6f45; --good-bg: #e3f4ea; --good-bar: #2f9e62;
  --bad: #a8391a; --bad-bg: #fdebe3; --bad-bar: #e0662f;
  --blue: #2a56a8; --blue-bg: #e8eefb; --blue-bar: #4f7fdc;
  --tds: #9b2c66; --tds-bg: #fae7f1; --tds-bar: #d55181;
  --amber: #855600; --amber-bg: #fcf0d2; --amber-bar: #e2a419;
  --lime-bg: #eef9d4; --lime: #cff27f; --lime-ink: #3d5a0c;
}
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: "Aeonik", "Manrope", sans-serif; font-weight: 400; color: var(--ink); font-size: 10px; line-height: 1.35; }
b, strong, th { font-weight: 400; }
.top { display: flex; align-items: center; justify-content: space-between; padding-bottom: 12px; border-bottom: 1px solid var(--line); }
.brand { display: flex; align-items: center; gap: 8px; font-size: 13px; }
.crumbs { display: flex; gap: 18px; color: var(--mute); font-size: 10.5px; }
.tag { background: var(--ink); color: #fff; border-radius: 999px; padding: 5px 12px; font-size: 10.5px; display: inline-flex; align-items: center; gap: 6px; }
.tag i { width: 6px; height: 6px; border-radius: 99px; background: var(--lime); }
.hero { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px; margin: 26px 0 18px; }
.who { display: flex; align-items: center; gap: 14px; min-width: 0; }
.avatar { flex-shrink: 0; width: 46px; height: 46px; border-radius: 999px; background: var(--lime-bg); color: var(--lime-ink); display: grid; place-items: center; font-size: 16px; }
.title { font-size: 27px; line-height: 1.05; letter-spacing: -0.02em; }
.meta { margin-top: 6px; color: var(--mute); font-size: 10.5px; line-height: 1.55; max-width: 360px; }
.stats { display: flex; gap: 6px; flex-shrink: 0; }

/* stat tiles: tint + dot carry the metric's colour */
.stat { background: #f2f2f2; border-radius: 12px; padding: 8px 11px 7px; min-width: 64px; text-align: center; }
.stat b { display: block; font-size: 17px; letter-spacing: -0.02em; white-space: nowrap; }
.stat span { color: var(--mute); font-size: 8.5px; white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; }
.stat span i { width: 5px; height: 5px; border-radius: 99px; background: currentColor; }
.stat.good { background: var(--good-bg); } .stat.good b, .stat.good span { color: var(--good); }
.stat.bad { background: var(--bad-bg); } .stat.bad b, .stat.bad span { color: var(--bad); }
.stat.blue { background: var(--blue-bg); } .stat.blue b, .stat.blue span { color: var(--blue); }
.stat.tds { background: var(--tds-bg); } .stat.tds b, .stat.tds span { color: var(--tds); }
.stat.amber { background: var(--amber-bg); } .stat.amber b, .stat.amber span { color: var(--amber); }
.stat.lime { background: var(--lime-bg); } .stat.lime b, .stat.lime span { color: var(--lime-ink); }
.stat span { opacity: .85; }
.tiles { display: flex; gap: 8px; }
.tiles .stat { flex: 1; text-align: left; padding: 10px 12px; }
.tiles .stat small { display: block; margin-top: 2px; font-size: 8.5px; opacity: .75; }

h2 { font-weight: 400; font-size: 13.5px; margin: 22px 0 8px; break-after: avoid; page-break-after: avoid; display: flex; align-items: center; gap: 7px; }
h2 .dot { width: 8px; height: 8px; border-radius: 3px; flex-shrink: 0; }
h2 small { color: var(--mute); font-size: 10px; margin-left: 2px; }

table { width: 100%; border-collapse: collapse; font-size: 9.6px; }
thead { display: table-header-group; }
th { text-align: left; color: var(--mute); padding: 7px 8px; border-bottom: 1px solid #e3e3e3; white-space: nowrap; }
th .k { display: inline-block; width: 6px; height: 6px; border-radius: 99px; margin-right: 4px; vertical-align: 1px; }
td { padding: 6.5px 8px; border-bottom: 1px solid #f0f0f0; vertical-align: top; }
tr { break-inside: avoid; page-break-inside: avoid; }
.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.muted { color: var(--mute); }
.sub { display: block; color: var(--mute); font-size: 8.6px; margin-top: 1px; }
.good { color: var(--good); }
.bad { color: var(--bad); }
.tdsc { color: var(--tds); }
.box th { background: #fafafa; border-bottom-color: var(--line); }
.box th:first-child { border-top-left-radius: 10px; }
.box th:last-child { border-top-right-radius: 10px; }
.box td { background: #fff; }
.box tr.flag td { background: #fff5f1; }
tfoot td { background: #f4f4f4 !important; border-bottom: none; padding: 8px; }

.pill { display: inline-block; border-radius: 999px; padding: 2px 8px; font-size: 8.8px; white-space: nowrap; }
.pill.green { background: var(--good-bg); color: var(--good); }
.pill.red { background: var(--bad-bg); color: var(--bad); }
.pill.amber { background: var(--amber-bg); color: var(--amber); }
.pill.pink { background: var(--tds-bg); color: var(--tds); }
.pill.blue { background: var(--blue-bg); color: var(--blue); }
.pill.grey { background: #f0f0f0; color: #555; }

/* bars: green gain, orange-red loss, pink TDS */
.bar { width: 96px; height: 6px; border-radius: 6px; background: #efefef; overflow: hidden; display: inline-block; vertical-align: middle; }
.bar i { display: block; height: 100%; border-radius: 6px; background: var(--good-bar); }
.bar i.neg { background: var(--bad-bar); }
.bar i.tds { background: var(--tds-bar); }
.bar i.blue { background: var(--blue-bar); }
.meter { display: inline-flex; align-items: center; gap: 6px; }
.meter .bar { width: 64px; }

/* composition: where the final INR came from */
.comp { margin-top: 10px; background: #fafafa; border-radius: 12px; padding: 14px 14px 12px; break-inside: avoid; }
.comp-bar { display: flex; gap: 2px; height: 14px; border-radius: 7px; overflow: hidden; background: #fff; }
.comp-bar i { display: block; height: 100%; }
.comp-legend { margin-top: 10px; display: flex; gap: 18px; flex-wrap: wrap; }
.comp-legend span { display: inline-flex; align-items: baseline; gap: 6px; }
.comp-legend i { width: 8px; height: 8px; border-radius: 3px; align-self: center; }
.comp-legend b { font-size: 11.5px; }
.comp-legend em { font-style: normal; color: var(--mute); font-size: 9px; }

.note { margin-top: 18px; display: flex; gap: 9px; align-items: flex-start; background: #f2f2f2; border-radius: 12px; padding: 12px 14px; color: #555; font-size: 9.6px; line-height: 1.55; break-inside: avoid; }
.note svg { flex-shrink: 0; margin-top: 2px; color: var(--mute); }
.person .avatar { width: 24px; height: 24px; font-size: 9.5px; }
.cols2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; break-inside: avoid; }
.panel { background: #fafafa; border-radius: 12px; padding: 14px; }
.panel .k2 { color: var(--mute); font-size: 9.5px; }
.panel .big { font-size: 24px; letter-spacing: -0.02em; margin-top: 3px; }
.panel .range { color: var(--mute); font-size: 9px; margin-top: 3px; }
.panel .tiles { margin-top: 10px; flex-wrap: wrap; gap: 6px; }
.panel .tiles .stat { flex: 1 1 calc(50% - 6px); padding: 8px 10px; }
.panel .tiles .stat b { font-size: 14px; }
tr.proj td { background: var(--lime-bg) !important; }
.insight { margin-top: 8px; border-radius: 12px; padding: 10px 14px; font-size: 9.8px; line-height: 1.5; break-inside: avoid; }
.insight.amber { background: var(--amber-bg); color: var(--amber); }
.insight.lime { background: var(--lime-bg); color: var(--lime-ink); }
.empty { margin-top: 10px; padding: 22px; text-align: center; color: var(--mute); background: #fafafa; border-radius: 12px; }
`;

/* ───────── helpers ───────── */

const COLOR = { good: "var(--good-bar)", bad: "var(--bad-bar)", blue: "var(--blue-bar)", tds: "var(--tds-bar)", amber: "var(--amber-bar)", lime: "var(--lime)", ink: "var(--ink)" };

// People get a stable avatar colour (by name order) in the accounts report.
const PERSON_TINTS = [
  ["var(--lime-bg)", "var(--lime-ink)"],
  ["var(--blue-bg)", "var(--blue)"],
  ["var(--amber-bg)", "var(--amber)"],
  ["var(--tds-bg)", "var(--tds)"],
  ["var(--good-bg)", "var(--good)"],
];

const STATUS_PILL = {
  in_progress: `<span class="pill amber">In progress</span>`,
  completed: `<span class="pill green">Completed</span>`,
  tds_marked: `<span class="pill pink">TDS marked</span>`,
};

const tone = (n) => (n > 0 ? "good" : n < 0 ? "bad" : "");
const signTone = (n) => (n < 0 ? "bad" : "good");

export function rangeLabel(f, today) {
  if (f.type === "projection") return today ? `Looking ahead from ${dateLong(today)}` : "Looking ahead";
  if (f.from && f.to) return `${dateLong(f.from)} – ${dateLong(f.to)}`;
  if (f.from) return `Since ${dateLong(f.from)}`;
  if (f.to) return `Until ${dateLong(f.to)}`;
  return "All time";
}

function scopeLabel(f, accounts) {
  const acc = f.account ? accounts.find((a) => a.id === f.account) : null;
  if (acc) return `${acc.holder_name} · ${acc.platform}`;
  if (f.holder) return `${f.holder} · all platforms`;
  return "All people and accounts";
}

/** Stat tile. `kind`: good | bad | blue | tds | amber | lime | neutral. */
export const stat = (value, label, kind = "neutral", sub = "") =>
  `<div class="stat ${kind}"><b>${value}</b><span>${kind === "neutral" ? "" : "<i></i>"}${esc(label)}</span>${sub ? `<small>${sub}</small>` : ""}</div>`;

export const heading = (text, color, small = "") =>
  `<h2><span class="dot" style="background:${COLOR[color] ?? color}"></span>${text}${small ? ` <small>${small}</small>` : ""}</h2>`;

const key = (color) => `<span class="k" style="background:${COLOR[color]}"></span>`;

function bar(value, max, kind) {
  const w = max ? Math.min(100, (Math.abs(value) / max) * 100) : 0;
  const cls = kind ?? (value < 0 ? "neg" : "");
  return `<span class="bar"><i class="${cls}" style="width:${w.toFixed(1)}%"></i></span>`;
}

const roiPill = (roi) => `<span class="pill ${roi < 0 ? "red" : "green"}">${pct(roi)}</span>`;

/** Where the final INR came from: TDS | net principal | profit (or a loss). */
function composition(t) {
  if (!t.completedCount) return "";
  const net = Math.max(0, t.netPrincipalDone);
  const tds = Math.max(0, t.tdsDone);
  const profit = t.profit;
  const total = net + tds + Math.max(0, profit);
  const seg = (v, c) => (v > 0 ? `<i style="width:${((v / total) * 100).toFixed(2)}%;background:${COLOR[c]}"></i>` : "");
  const share = (v) => (total ? `${((v / total) * 100).toFixed(1)}%` : "");
  const item = (c, label, v, extra = "") =>
    `<span><i style="background:${COLOR[c]}"></i>${label} <b>${inr(v)}</b><em>${extra || share(v)}</em></span>`;
  return `${heading("Where the money went", "lime", "completed records")}
<div class="comp">
  <div class="comp-bar">${seg(tds, "tds")}${seg(net, "blue")}${seg(profit, "good")}</div>
  <div class="comp-legend">
    ${item("tds", "TDS paid", tds)}
    ${item("blue", "Net principal", net)}
    ${profit >= 0 ? item("good", "Profit", profit) : item("bad", "Loss", Math.abs(profit), "not recovered")}
    <span><i style="background:${COLOR.ink}"></i>Final INR received <b>${inr(t.finalInr)}</b></span>
  </div>
</div>`;
}

function page({ f, user, accounts, today, stats, body, note }) {
  const type = REPORT_TYPES.find((r) => r.value === f.type);
  const who = f.holder ?? (f.account ? accounts.find((a) => a.id === f.account)?.holder_name : null) ?? user.name;
  const status = f.type === "transactions" && f.status !== "all" ? REPORT_STATUSES.find((s) => s.value === f.status)?.label : null;
  const meta = [
    `${type.label} report`,
    scopeLabel(f, accounts),
    rangeLabel(f, today),
    status,
    f.q ? `matching “${f.q}”` : null,
    `generated ${dateLong(today)}`,
  ].filter(Boolean);
  return `
<header class="top">
  <span class="brand">${MARK}<span>Nexarrow Remit</span></span>
  <span class="crumbs"><span>Reports · ${esc(type.label)}</span><span>${esc(rangeLabel(f, today))}</span></span>
  <span class="tag"><i></i>${esc(type.label)} report</span>
</header>
<section class="hero">
  <div class="who">
    <span class="avatar">${esc(initials(who))}</span>
    <div><div class="title">${esc(who)}</div><div class="meta">${meta.map(esc).join(" · ")}</div></div>
  </div>
  <div class="stats">${stats.join("")}</div>
</section>
${body}
${note ? `<div class="note">${INFO}<span>${note}</span></div>` : ""}`;
}

/** Count and principal per status, as coloured tiles. */
function statusTiles(rows) {
  const by = (s) => rows.filter((r) => r.status === s);
  const sum = (list) => list.reduce((s, r) => s + r.calc.principal, 0);
  const losses = rows.filter((r) => r.calc.completed && r.calc.profit < 0);
  return `<div class="tiles">
  ${stat(by("completed").length, "completed", by("completed").length ? "good" : "neutral", inrCompact(sum(by("completed"))))}
  ${stat(by("in_progress").length, "in progress", by("in_progress").length ? "amber" : "neutral", inrCompact(sum(by("in_progress"))))}
  ${stat(by("tds_marked").length, "TDS marked", by("tds_marked").length ? "tds" : "neutral", inrCompact(sum(by("tds_marked"))))}
  ${stat(losses.length, "at a loss", losses.length ? "bad" : "neutral", losses.length ? signedInr(losses.reduce((s, r) => s + r.calc.profit, 0)) : "none")}
</div>`;
}

function recordsTable(rows, { eurCol = true, totalsRow = true } = {}) {
  if (!rows.length) return `<div class="empty">No records match these filters.</div>`;
  const t = totals(rows);
  const eurSum = rows.reduce((s, r) => s + r.calc.eur, 0);
  return `<div class="box"><table>
<thead><tr><th>Date</th><th>Account</th><th class="n">${key("blue")}Principal</th><th class="n">${key("tds")}TDS</th>${eurCol ? `<th class="n">EUR</th>` : ""}<th class="n">Final INR</th><th class="n">${key("good")}Profit</th><th>Status</th></tr></thead>
<tbody>${rows
    .map((r) => {
      const c = r.calc;
      return `<tr class="${c.completed && c.profit < 0 ? "flag" : ""}">
<td>${esc(date(r.remit_date))}${r.received_date ? `<span class="sub">back ${esc(date(r.received_date))}</span>` : ""}</td>
<td>${esc(r.holder_name)} <span class="muted">· ${esc(r.platform)}</span>${r.notes ? `<span class="sub">${esc(r.notes)}</span>` : ""}</td>
<td class="n">${inr(c.principal)}</td>
<td class="n">${c.tds ? `<span class="tdsc">${inr(c.tds)}</span>` : `<span class="muted">—</span>`}</td>
${eurCol ? `<td class="n">${eur(c.eur)}</td>` : ""}
<td class="n">${c.completed ? inr(c.finalInr) : `<span class="muted">—</span>`}</td>
<td class="n ${c.completed ? tone(c.profit) : ""}">${c.completed ? `${signedInr(c.profit)}<span class="sub ${tone(c.profit)}">${pct(c.roi)}</span>` : `<span class="muted">—</span>`}</td>
<td>${STATUS_PILL[r.status] ?? ""}</td></tr>`;
    })
    .join("")}</tbody>
${
  totalsRow
    ? `<tfoot><tr><td colspan="2">Total · ${rows.length} record${rows.length === 1 ? "" : "s"}</td><td class="n">${inr(t.principal)}</td><td class="n tdsc">${inr(t.tds)}</td>${
        eurCol ? `<td class="n">${eur(eurSum)}</td>` : ""
      }<td class="n">${inr(t.finalInr)}</td><td class="n ${tone(t.profit)}">${signedInr(t.profit)}${t.completedCount ? `<span class="sub ${tone(t.profit)}">${pct(t.roi)}</span>` : ""}</td><td></td></tr></tfoot>`
    : ""
}
</table></div>`;
}

function accountTable(rows) {
  const list = byAccount(rows).sort((a, b) => b.principal - a.principal);
  if (!list.length) return `<div class="empty">No records match these filters.</div>`;
  const maxProfit = Math.max(...list.map((a) => Math.abs(a.profit)), 1);
  const done = (k) => rows.filter((r) => r.account_id === k && r.calc.completed);
  return `<div class="box"><table>
<thead><tr><th>Account</th><th class="n">Records</th><th class="n">${key("blue")}Principal</th><th class="n">${key("tds")}TDS</th><th class="n">Final INR</th><th class="n">${key("good")}Profit</th><th class="n">ROI</th><th></th></tr></thead>
<tbody>${list
    .map((a) => {
      const d = done(a.key);
      const principalDone = d.reduce((s, r) => s + r.calc.principal, 0);
      const final = d.reduce((s, r) => s + r.calc.finalInr, 0);
      const roi = principalDone ? (a.profit / principalDone) * 100 : null;
      return `<tr><td>${esc(a.label)} <span class="muted">· ${esc(a.sub)}</span></td><td class="n">${a.count}</td><td class="n">${inr(a.principal)}</td><td class="n tdsc">${a.tds ? inr(a.tds) : `<span class="muted">—</span>`}</td><td class="n">${d.length ? inr(final) : "—"}</td><td class="n ${tone(a.profit)}">${d.length ? signedInr(a.profit) : "—"}</td><td class="n">${roi == null ? "—" : roiPill(roi)}</td><td>${d.length ? bar(a.profit, maxProfit) : ""}</td></tr>`;
    })
    .join("")}</tbody></table></div>`;
}

function monthTable(rows) {
  const months = monthly(rows).sort((a, b) => b.key.localeCompare(a.key));
  if (!months.length) return `<div class="empty">No completed records in this range.</div>`;
  const max = Math.max(...months.map((m) => Math.abs(m.profit)), 1);
  return `<div class="box"><table>
<thead><tr><th>Month</th><th class="n">Completed</th><th class="n">${key("blue")}Principal</th><th class="n">${key("tds")}TDS</th><th class="n">${key("good")}Profit</th><th class="n">ROI</th><th></th></tr></thead>
<tbody>${months
    .map(
      (m) =>
        `<tr><td>${esc(m.label)}</td><td class="n">${m.count}</td><td class="n">${inr(m.principal)}</td><td class="n tdsc">${m.tds ? inr(m.tds) : `<span class="muted">—</span>`}</td><td class="n ${tone(m.profit)}">${signedInr(m.profit)}</td><td class="n">${roiPill(m.roi)}</td><td>${bar(m.profit, max)}</td></tr>`,
    )
    .join("")}</tbody></table></div>`;
}

const PROFIT_NOTE =
  "Profit counts completed records only (final INR minus principal, so TDS is already taken off). TDS-marked records keep their principal and TDS but have no sale data, so they show no profit. Dates filter on the remittance date. Green is a gain, orange-red a loss, blue principal, pink TDS and amber money still in transit.";

/* ───────── report types ───────── */

function profitStat(t, label = "profit") {
  return t.completedCount ? stat(signedInr(t.profit), label, signTone(t.profit)) : stat("—", label);
}

function transactionsReport(ctx) {
  const { rows } = ctx;
  const t = totals(rows);
  return page({
    ...ctx,
    stats: [stat(rows.length, "records"), stat(inrCompact(t.principal), "principal", "blue"), stat(inrCompact(t.tds), "TDS", "tds"), profitStat(t)],
    body: `${statusTiles(rows)}
${heading("Records", "ink", `${rows.length} in range`)}${recordsTable(rows)}`,
    note: PROFIT_NOTE,
  });
}

function overviewReport(ctx) {
  const { rows } = ctx;
  const t = totals(rows);
  const latest = [...rows].sort((a, b) => b.remit_date.localeCompare(a.remit_date) || b.id - a.id).slice(0, 12);
  return page({
    ...ctx,
    stats: [profitStat(t, "net profit"), stat(inrCompact(t.principal), "principal", "blue"), stat(inrCompact(t.tds), "TDS paid", "tds"), stat(inrCompact(t.inTransit), "in transit", t.inTransit ? "amber" : "neutral")],
    body: `
<div class="tiles">
  ${stat(rows.length, "records", "neutral", `${t.completedCount} completed`)}
  ${stat(t.completedCount ? pct(t.roi) : "—", "return on principal", t.completedCount ? signTone(t.roi) : "neutral", "completed records")}
  ${stat(t.completedCount ? signedInr(t.profitExTds) : "—", "if TDS reclaimed", t.completedCount ? signTone(t.profitExTds) : "neutral", "TDS back via ITR")}
  ${stat(t.principal ? `${((t.tds / t.principal) * 100).toFixed(2)}%` : "—", "TDS of principal", "tds", inr(t.tds))}
  ${stat(t.pendingCount, "in progress", t.pendingCount ? "amber" : "neutral", inrCompact(t.inTransit))}
</div>
${composition(t)}
${heading("By account", "blue")}${accountTable(rows)}
${heading("By month", "good", "completed records, by the month the INR came back")}${monthTable(rows)}
${heading("Latest records", "ink", `${latest.length} of ${rows.length}`)}${recordsTable(latest, { eurCol: false, totalsRow: false })}`,
    note: PROFIT_NOTE,
  });
}

function analysisReport(ctx) {
  const { rows } = ctx;
  const t = totals(rows);
  const done = rows.filter((r) => r.calc.completed);
  const tdsRows = rows.filter((r) => r.calc.tds > 0).sort((a, b) => b.remit_date.localeCompare(a.remit_date));
  const accounts = byAccount(done).sort((a, b) => b.profit - a.profit);
  const maxAcc = Math.max(...accounts.map((a) => Math.abs(a.profit)), 1);
  const fyRows = tdsByFy(rows);
  const maxFy = Math.max(...fyRows.map((f) => f.value), 1);
  const withUsdt = done.filter((r) => r.calc.costPerUsdt > 0);
  const spread = t.avgSell - t.avgCost;
  return page({
    ...ctx,
    stats: [
      profitStat(t, "effective profit"),
      t.completedCount ? stat(pct(t.roi), "return", signTone(t.roi)) : stat("—", "return"),
      t.completedCount ? stat(signedInr(t.profitExTds), "if TDS reclaimed", signTone(t.profitExTds)) : stat("—", "if TDS reclaimed"),
      t.best ? stat(signedInr(t.best.calc.profit), "best record", "lime") : stat("—", "best record"),
    ],
    body: `
${composition(t)}
${heading("Monthly profit", "good")}${monthTable(rows)}
${heading("Profit by account", "good", "completed records")}${
      accounts.length
        ? `<div class="box"><table><thead><tr><th>Account</th><th class="n">Completed</th><th class="n">${key("blue")}Principal</th><th class="n">${key("good")}Profit</th><th class="n">ROI</th><th></th></tr></thead><tbody>${accounts
            .map(
              (a) =>
                `<tr><td>${esc(a.label)} <span class="muted">· ${esc(a.sub)}</span></td><td class="n">${a.count}</td><td class="n">${inr(a.principal)}</td><td class="n ${tone(a.profit)}">${signedInr(a.profit)}</td><td class="n">${a.principal ? roiPill((a.profit / a.principal) * 100) : "—"}</td><td>${bar(a.profit, maxAcc)}</td></tr>`,
            )
            .join("")}</tbody></table></div>`
        : `<div class="empty">No completed records in this range.</div>`
    }
${
  withUsdt.length
    ? `${heading("USDT spread", "lime", `${withUsdt.length} records with buy and sell prices`)}<div class="tiles">${stat(`₹${number(t.avgCost)}`, "avg cost per USDT", "blue")}${stat(`₹${number(t.avgSell)}`, "avg sell per USDT", "lime")}${stat(`${spread < 0 ? "-" : "+"}₹${number(Math.abs(spread))}`, "spread per USDT", signTone(spread))}${stat(inrCompact(t.finalInr), "final INR received")}</div>`
    : ""
}
${heading("TDS paid", "tds", `${inr(t.tds)} on ${tdsRows.length} record${tdsRows.length === 1 ? "" : "s"}`)}${
      fyRows.length
        ? `<div class="box"><table><thead><tr><th>Financial year</th><th class="n">Records</th><th class="n">${key("tds")}TDS</th><th></th></tr></thead><tbody>${fyRows
            .map((f) => `<tr><td>${esc(f.label)}</td><td class="n">${f.count}</td><td class="n tdsc">${inr(f.value)}</td><td>${bar(f.value, maxFy, "tds")}</td></tr>`)
            .join("")}</tbody></table></div>
${heading("Records with TDS", "tds")}<div class="box"><table><thead><tr><th>Date</th><th>Account</th><th class="n">${key("blue")}Principal</th><th class="n">${key("tds")}TDS</th><th class="n">Share</th><th>Status</th></tr></thead><tbody>${tdsRows
            .map(
              (r) =>
                `<tr><td>${esc(date(r.remit_date))}</td><td>${esc(r.holder_name)} <span class="muted">· ${esc(r.platform)}</span></td><td class="n">${inr(r.calc.principal)}</td><td class="n tdsc">${inr(r.calc.tds)}</td><td class="n"><span class="pill pink">${((r.calc.tds / r.calc.principal) * 100).toFixed(1)}%</span></td><td>${STATUS_PILL[r.status] ?? ""}</td></tr>`,
            )
            .join("")}</tbody></table></div>`
        : `<div class="empty">No TDS in this range. Every remittance stayed inside the free limit.</div>`
    }`,
    note: `${PROFIT_NOTE} TDS collected on remittances above the ₹10 lakh limit can be claimed against your income tax.`,
  });
}

function accountsReport(ctx) {
  const { rows, accounts, f, fy } = ctx;
  const scoped = filterAccounts(accounts, f);
  const holders = [...new Set(scoped.map((a) => a.holder_name))];
  const allHolders = [...new Set(accounts.map((a) => a.holder_name))].sort((a, b) => a.localeCompare(b));
  const tint = (h) => PERSON_TINTS[allHolders.indexOf(h) % PERSON_TINTS.length];
  const sum = (k) => scoped.reduce((s, a) => s + a.usage[k], 0);
  const exhausted = scoped.filter((a) => a.usage.exhausted).length;
  const usageKind = (u) => (u.exhausted ? "neg" : u.pct >= 80 ? "amberbar" : "");
  const usagePill = (u) =>
    u.exhausted ? `<span class="pill red">Exhausted</span>` : u.pct >= 80 ? `<span class="pill amber">Almost used</span>` : `<span class="pill green">Available</span>`;
  const meter = (u) =>
    `<span class="meter"><span class="bar"><i class="${usageKind(u)}" style="width:${Math.min(100, u.pct).toFixed(1)}%${
      usageKind(u) === "amberbar" ? ";background:var(--amber-bar)" : ""
    }"></i></span>${u.pct.toFixed(0)}%</span>`;
  const sections = holders.map((h) => {
    const list = scoped.filter((a) => a.holder_name === h);
    const [bg, fg] = tint(h);
    const own = rows.filter((r) => list.some((a) => a.id === r.account_id));
    const t = totals(own);
    return `<h2 class="person"><span class="avatar" style="background:${bg};color:${fg}">${esc(initials(h))}</span>${esc(h)} <small>${list.length} platform${list.length === 1 ? "" : "s"} · ${inr(t.principal)} principal${t.completedCount ? ` · <span class="${tone(t.profit)}">${signedInr(t.profit)}</span>` : ""}</small></h2>
<div class="box"><table><thead><tr><th>Platform</th><th class="n">Limit</th><th class="n">Used</th><th class="n">Left</th><th>FY ${esc(fy)} usage</th><th></th><th class="n">Records</th><th class="n">${key("blue")}Principal</th><th class="n">${key("tds")}TDS</th><th class="n">${key("good")}Profit</th></tr></thead><tbody>${list
      .map((a) => {
        const own2 = rows.filter((r) => r.account_id === a.id);
        const t2 = totals(own2);
        return `<tr><td>${esc(a.platform)}</td><td class="n">${inrCompact(a.usage.limit)}</td><td class="n">${inrCompact(a.usage.used)}</td><td class="n ${a.usage.remaining ? "good" : "muted"}">${inrCompact(a.usage.remaining)}</td><td>${meter(a.usage)}</td><td>${usagePill(a.usage)}</td><td class="n">${own2.length}</td><td class="n">${inr(t2.principal)}</td><td class="n tdsc">${t2.tds ? inr(t2.tds) : `<span class="muted">—</span>`}</td><td class="n ${tone(t2.profit)}">${t2.completedCount ? signedInr(t2.profit) : "—"}</td></tr>`;
      })
      .join("")}</tbody></table></div>`;
  });
  return page({
    ...ctx,
    stats: [
      stat(scoped.length, "accounts"),
      stat(inrCompact(sum("used")), "limit used", "blue"),
      stat(inrCompact(sum("remaining")), "free left", sum("remaining") ? "good" : "neutral"),
      stat(exhausted, "exhausted", exhausted ? "bad" : "neutral"),
    ],
    body: sections.length ? sections.join("") : `<div class="empty">No accounts match these filters.</div>`,
    note: `Limit columns are for FY ${esc(fy)} (April to March, ₹10 lakh per person and platform before TDS applies). The meter turns amber at 80% and orange-red once a limit is exhausted. Record, principal, TDS and profit columns follow the selected dates.`,
  });
}


function projectionPanel(p) {
  if (!p.enough) {
    return `<div class="panel"><div class="k2">${esc(p.horizon.label)}</div><div class="empty">Not enough history yet: needs two remittances in the last ${p.span} days and one completed record.</div></div>`;
  }
  return `<div class="panel">
  <div class="k2">${esc(p.horizon.label)} · ${esc(dateLong(p.next.start))} – ${esc(dateLong(p.next.end))}</div>
  <div class="big ${tone(p.profit)}">${signedInr(p.profit)}</div>
  <div class="range">${p.range ? `likely ${signedInr(p.range.low)} to ${signedInr(p.range.high)}` : "projected profit"}</div>
  <div class="tiles">
    ${stat(inrCompact(p.volume), "volume to remit", "blue")}
    ${stat(pct(p.roi * 100), "return", signTone(p.roi))}
    ${stat(inrCompact(p.tds), "TDS to expect", "tds")}
    ${stat(`≈ ${p.records.toFixed(1)}`, "remittances")}
  </div>
</div>`;
}

function historyTable(p) {
  const rowsHtml = p.history.map((b) => ({ ...b, label: `${dateShort(b.start)} – ${dateShort(b.end)}` }));
  const max = Math.max(...rowsHtml.map((b) => b.principal), p.volume, 1);
  return `<div class="box"><table>
<thead><tr><th>${esc(p.horizon.unit === "week" ? "Week" : "30 days")}</th><th class="n">Remittances</th><th class="n">${key("blue")}Principal</th><th></th><th class="n">${key("good")}Profit</th><th class="n">ROI</th></tr></thead>
<tbody>${rowsHtml
    .map(
      (b) =>
        `<tr><td>${esc(b.label)}</td><td class="n">${b.count}</td><td class="n">${inr(b.principal)}</td><td>${bar(b.principal, max, "blue")}</td><td class="n ${b.completed ? tone(b.profit) : ""}">${b.completed ? signedInr(b.profit) : '<span class="muted">—</span>'}</td><td class="n">${b.roi != null ? roiPill(b.roi * 100) : '<span class="muted">—</span>'}</td></tr>`,
    )
    .join("")}
<tr class="proj"><td>Projected · ${esc(dateShort(p.next.start))} – ${esc(dateShort(p.next.end))}</td><td class="n">≈ ${p.records.toFixed(1)}</td><td class="n">${inr(p.volume)}</td><td>${bar(p.volume, max, "blue")}</td><td class="n ${p.profit != null ? tone(p.profit) : ""}">${p.profit != null ? signedInr(p.profit) : "—"}</td><td class="n">${p.roi != null ? roiPill(p.roi * 100) : "—"}</td></tr>
</tbody></table></div>`;
}

function projectionReport(ctx) {
  const { allRows, accounts, today, f } = ctx;
  const scope = { holder: f.holder, account: f.account };
  const week = project(allRows, accounts, today, "week", scope);
  const month = project(allRows, accounts, today, "month", scope);
  const runwayEnd = month.runwayDays != null ? new Date(Date.parse(`${today}T00:00:00Z`) + month.runwayDays * 86_400_000).toISOString().slice(0, 10) : null;
  const insights = [
    month.pendingCount
      ? `<div class="insight amber">${inr(month.pendingPrincipal)} is still in transit across ${month.pendingCount} record${month.pendingCount === 1 ? "" : "s"}${month.pendingProfit != null ? `; at your ROI that's about ${signedInr(month.pendingProfit)} when it lands` : ""}.</div>`
      : "",
    `<div class="insight lime">${
      month.freeLeft <= 0
        ? "No free limit left this FY, so TDS applies to new remittances."
        : month.runwayDays == null
          ? `${inr(month.freeLeft)} of free limit left; nothing remitted recently, so it isn't being used up.`
          : `${inr(month.freeLeft)} of free limit left. At your 30-day pace it lasts about ${Math.round(month.runwayDays)} days (to ${dateLong(runwayEnd)}), then TDS applies.`
    }</div>`,
  ].join("");
  return page({
    ...ctx,
    stats: [
      week.profit != null ? stat(signedInr(week.profit), "next week", signTone(week.profit)) : stat("—", "next week"),
      month.profit != null ? stat(signedInr(month.profit), "next month", signTone(month.profit)) : stat("—", "next month"),
      stat(inrCompact(month.volume), "volume next month", "blue"),
      stat(month.runwayDays != null ? `${Math.round(month.runwayDays)}d` : "—", "free-limit runway", "lime"),
    ],
    body: `
${heading("At your current pace", "lime")}
<div class="cols2">${projectionPanel(week)}${projectionPanel(month)}</div>
${insights}
${heading("Week by week", "blue", `last ${week.history.length} weeks, then next week`)}${historyTable(week)}
${heading("Month by month", "blue", `last ${month.history.length} 30-day periods, then the next 30 days`)}${historyTable(month)}`,
    note: `A projection carries your recent pace forward: volume is principal per day over the last ${week.span} days (week) or ${month.span} days (month); profit is that volume times your ROI on completed records; the likely range uses your best and worst recent periods; TDS uses your recent TDS share. It does not predict USDT or EUR rates, so treat it as a guide.`,
  });
}

const BUILDERS = { transactions: transactionsReport, overview: overviewReport, analysis: analysisReport, accounts: accountsReport, projection: projectionReport };

/** { html, footer, filename } for a workspace and parsed filters. */
export function buildReport(workspace, f) {
  const { user, accounts, transactions, today, fy } = workspace;
  const rows = filterRows(transactions, f).sort((a, b) => b.remit_date.localeCompare(a.remit_date) || b.id - a.id);
  const ctx = { f, user, accounts, rows, allRows: transactions, today, fy };
  const type = REPORT_TYPES.find((r) => r.value === f.type);
  const body = BUILDERS[f.type](ctx);

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(type.label)} report · Nexarrow Remit</title><style>${fonts()}${CSS}</style></head><body>${body}</body></html>`;

  // Chrome draws this in the bottom margin of every page.
  const footer = `<div style="width:100%;padding:0 13mm;display:flex;justify-content:space-between;font-family:Aeonik,Manrope,Helvetica,Arial,sans-serif;font-size:8.5px;color:#8a8a8a;-webkit-print-color-adjust:exact;"><style>${fonts()}</style><span>Nexarrow Remit · ${esc(type.label)} report · ${esc(rangeLabel(f, today))}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;

  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const who = f.account ? accounts.find((a) => a.id === f.account) : null;
  const parts = ["nexarrow-remit", f.type, who ? slug(`${who.holder_name}-${who.platform}`) : f.holder ? slug(f.holder) : null, f.from ?? "start", f.to ?? today];
  return { html, footer, filename: `${parts.filter(Boolean).join("_")}.pdf` };
}
