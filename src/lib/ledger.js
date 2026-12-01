// Investor ledger: investment volume, monthly card charges and money sent, next to
// the EMI and profit paid out. Shared by the owner's Investors page and the portal.

export const ENTRY_KINDS = {
  card_charge: { label: "Card charges", one: "card charge", hint: "Credit card charges you paid this month" },
  transfer: { label: "Money sent", one: "transfer", hint: "Money you sent this month" },
};

export const isEntryKind = (k) => Object.hasOwn(ENTRY_KINDS, k);

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const isMonth = (m) => MONTH_RE.test(String(m));

const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const monthShortFmt = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
const toDate = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1));

/** "2026-11" → "November 2026" */
export const monthName = (m) => monthFmt.format(toDate(m));
/** "2026-11" → "Nov 2026" */
export const monthShortName = (m) => monthShortFmt.format(toDate(m));

/** The last `count` months up to the month of `today` (YYYY-MM-DD), newest first. */
export function recentMonths(today, count = 24) {
  const y = +today.slice(0, 4);
  const m = +today.slice(5, 7) - 1;
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - i, 1));
    return d.toISOString().slice(0, 7);
  });
}

const n = (v) => Number(v) || 0;

/** Month-by-month rows (newest first) for one person. */
export function monthlyLedger({ payouts = [], entries = [] }) {
  const rows = new Map();
  const row = (month) => {
    if (!rows.has(month)) rows.set(month, { month, sent: 0, charges: 0, emi: 0, profit: 0 });
    return rows.get(month);
  };
  for (const e of entries) {
    const r = row(e.month);
    if (e.kind === "transfer") r.sent += n(e.amount);
    else if (e.kind === "card_charge") r.charges += n(e.amount);
  }
  for (const p of payouts) {
    const r = row(p.pay_date.slice(0, 7));
    r.emi += n(p.emi_amount);
    r.profit += n(p.profit_amount);
  }
  return [...rows.values()].sort((a, b) => b.month.localeCompare(a.month));
}

export function ledgerTotals(rows) {
  return rows.reduce(
    (t, r) => ({ sent: t.sent + r.sent, charges: t.charges + r.charges, emi: t.emi + r.emi, profit: t.profit + r.profit }),
    { sent: 0, charges: 0, emi: 0, profit: 0 },
  );
}
