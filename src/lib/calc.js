// Pure money maths shared by the server and the browser.

export const DEFAULT_FREE_LIMIT = 1_000_000; // ₹10 lakh LRS limit without TDS

export function num(value) {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export function round(value, digits = 2) {
  const f = 10 ** digits;
  return Math.round((num(value) + Number.EPSILON) * f) / f;
}

/** EUR credited after the bank keeps TDS out of the principal. */
export function eurFromInr(inr, eurInrRate, tds = 0) {
  const net = num(inr) - num(tds);
  const rate = num(eurInrRate);
  if (net <= 0 || rate <= 0) return 0;
  return round(net / rate, 2);
}

/** USDT bought with the received EUR at a price quoted in EUR per USDT. */
export function usdtFromEur(eur, priceEur) {
  const p = num(priceEur);
  if (num(eur) <= 0 || p <= 0) return 0;
  return round(num(eur) / p, 4);
}

/** INR received after selling USDT at an INR price per USDT. */
export function inrFromUsdt(usdt, sellInr) {
  if (num(usdt) <= 0 || num(sellInr) <= 0) return 0;
  return round(num(usdt) * num(sellInr), 2);
}

/** Full breakdown of one record. Works for in-progress rows too (no profit yet). */
export function breakdown(tx) {
  const principal = num(tx.inr_amount);
  const tds = tx.tds_applied ? num(tx.tds_amount) : 0;
  const netPrincipal = principal - tds;
  const completed = tx.status === "completed";
  // Closed with "No data · Mark TDS": only principal and TDS count, no profit.
  const tdsMarked = tx.status === "tds_marked";
  const finalInr = completed ? num(tx.inr_final) : 0;
  const profit = completed ? finalInr - principal : 0;
  const profitExTds = completed ? finalInr - netPrincipal : 0;
  const usdt = num(tx.usdt_received);
  return {
    principal,
    tds,
    netPrincipal,
    eur: num(tx.eur_received),
    usdt,
    finalInr,
    profit,
    profitExTds,
    roi: completed && principal > 0 ? (profit / principal) * 100 : 0,
    // What one USDT really cost you in INR, including TDS.
    costPerUsdt: completed && usdt > 0 ? principal / usdt : 0,
    sellPerUsdt: completed ? num(tx.usdt_sell_inr) : 0,
    completed,
    // Closed with "Record profit": final INR is known, the USDT legs aren't.
    profitOnly: completed && usdt <= 0,
    tdsMarked,
    // Still waiting for the money to come back.
    pending: !completed && !tdsMarked,
  };
}

/** Indian financial year label (Apr–Mar) for a YYYY-MM-DD date. */
export function financialYear(dateStr) {
  const [y, m] = String(dateStr).slice(0, 10).split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** Limit usage of an account for the given financial year. */
export function limitUsage(account, transactions, fy) {
  const limit = num(account.free_limit) || DEFAULT_FREE_LIMIT;
  const opening = account.limit_fy === fy ? num(account.opening_used) : 0;
  const remitted = transactions
    .filter((t) => t.account_id === account.id && financialYear(t.remit_date) === fy)
    .reduce((sum, t) => sum + num(t.inr_amount), 0);
  const flagged = Boolean(account.limit_exhausted) && account.limit_fy === fy;
  const used = flagged ? Math.max(limit, opening + remitted) : opening + remitted;
  const exhausted = flagged || used >= limit;
  return {
    limit,
    used,
    remitted,
    opening,
    remaining: Math.max(0, limit - used),
    pct: Math.min(100, limit > 0 ? (used / limit) * 100 : 0),
    exhausted,
  };
}
