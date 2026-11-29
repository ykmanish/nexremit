// Aggregations over records that already carry `calc` (see breakdown() in calc.js).
import { financialYear } from "./calc";
import { dateShort, monthLabel } from "./format";

export const PERIODS = [
  { value: "all", label: "All time" },
  { value: "fy", label: "This FY" },
  { value: "90", label: "90 days" },
  { value: "30", label: "30 days" },
];

function daysBetween(a, b) {
  return (new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86_400_000;
}

export function filterByPeriod(rows, period, today) {
  if (period === "all") return rows;
  if (period === "fy") {
    const fy = financialYear(today);
    return rows.filter((t) => financialYear(t.remit_date) === fy);
  }
  const days = Number(period);
  return rows.filter((t) => daysBetween(t.remit_date, today) <= days);
}

export function totals(rows) {
  const done = rows.filter((t) => t.calc.completed);
  const pending = rows.filter((t) => t.calc.pending);
  // Records with USDT legs; "Record profit" ones have no rates to average.
  const traded = done.filter((t) => !t.calc.profitOnly);
  const sum = (list, k) => list.reduce((s, t) => s + t.calc[k], 0);
  const principalDone = sum(done, "principal");
  const profit = sum(done, "profit");
  const best = done.reduce((b, t) => (!b || t.calc.profit > b.calc.profit ? t : b), null);
  return {
    count: rows.length,
    completedCount: done.length,
    pendingCount: pending.length,
    markedCount: rows.filter((t) => t.calc.tdsMarked).length,
    principal: sum(rows, "principal"),
    principalDone,
    netPrincipalDone: sum(done, "netPrincipal"),
    tds: sum(rows, "tds"),
    tdsDone: sum(done, "tds"),
    finalInr: sum(done, "finalInr"),
    profit,
    profitExTds: sum(done, "profitExTds"),
    roi: principalDone > 0 ? (profit / principalDone) * 100 : 0,
    inTransit: sum(pending, "principal"),
    eurInTransit: sum(pending, "eur"),
    usdt: sum(done, "usdt"),
    best,
    avgEurRate: rows.length ? rows.reduce((s, t) => s + Number(t.eur_inr_rate), 0) / rows.length : 0,
    avgSell: traded.length ? traded.reduce((s, t) => s + t.calc.sellPerUsdt, 0) / traded.length : 0,
    avgCost: traded.length ? traded.reduce((s, t) => s + t.calc.costPerUsdt, 0) / traded.length : 0,
  };
}

function completedAsc(rows) {
  return rows
    .filter((t) => t.calc.completed)
    .sort((a, b) => (a.received_date || a.remit_date).localeCompare(b.received_date || b.remit_date) || a.id - b.id);
}

export function cumulativeProfit(rows) {
  let running = 0;
  return completedAsc(rows).map((t) => {
    running += t.calc.profit;
    return { label: dateShort(t.received_date || t.remit_date), profit: t.calc.profit, cumulative: running };
  });
}

export function monthly(rows) {
  const map = new Map();
  for (const t of completedAsc(rows)) {
    const key = String(t.received_date || t.remit_date).slice(0, 7);
    const m = map.get(key) ?? { key, profit: 0, principal: 0, tds: 0, count: 0 };
    m.profit += t.calc.profit;
    m.principal += t.calc.principal;
    m.tds += t.calc.tds;
    m.count += 1;
    map.set(key, m);
  }
  return [...map.values()].map((m) => ({
    ...m,
    label: monthLabel(m.key),
    roi: m.principal ? (m.profit / m.principal) * 100 : 0,
  }));
}

export function rateSeries(rows) {
  return completedAsc(rows)
    .filter((t) => !t.calc.profitOnly)
    .map((t) => ({
    label: dateShort(t.received_date || t.remit_date),
    cost: Math.round(t.calc.costPerUsdt * 100) / 100,
    sell: Math.round(t.calc.sellPerUsdt * 100) / 100,
  }));
}

export function byAccount(rows) {
  const map = new Map();
  for (const t of rows) {
    const key = t.account_id;
    const a = map.get(key) ?? {
      key,
      label: t.holder_name,
      sub: t.platform,
      profit: 0,
      principal: 0,
      tds: 0,
      count: 0,
    };
    a.profit += t.calc.profit;
    a.principal += t.calc.principal;
    a.tds += t.calc.tds;
    a.count += 1;
    map.set(key, a);
  }
  return [...map.values()];
}

export function tdsByFy(rows) {
  const map = new Map();
  for (const t of rows) {
    if (!t.calc.tds) continue;
    const fy = financialYear(t.remit_date);
    const f = map.get(fy) ?? { key: fy, label: `FY ${fy}`, value: 0, count: 0 };
    f.value += t.calc.tds;
    f.count += 1;
    map.set(fy, f);
  }
  return [...map.values()].sort((a, b) => b.key.localeCompare(a.key));
}

const completedKey = (t) => String(t.received_date || t.remit_date).slice(0, 7);

function monthKeys(endKey, n) {
  const y = +endKey.slice(0, 4);
  const m = +endKey.slice(5, 7) - 1;
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - (n - 1 - i), 1)).toISOString().slice(0, 7));
}

/**
 * The last `n` calendar months of completed profit, ending this month. If none
 * of those months has a completed record, the window ends at the latest one.
 */
export function monthWindow(rows, today, n = 6) {
  const done = rows.filter((t) => t.calc.completed);
  const have = new Set(done.map(completedKey));
  let keys = monthKeys(today.slice(0, 7), n);
  if (have.size && !keys.some((k) => have.has(k))) keys = monthKeys([...have].sort().at(-1), n);
  return keys.map((key) => {
    const list = done.filter((t) => completedKey(t) === key);
    const profit = list.reduce((s, t) => s + t.calc.profit, 0);
    const principal = list.reduce((s, t) => s + t.calc.principal, 0);
    return { key, profit, principal, count: list.length, roi: principal ? (profit / principal) * 100 : 0 };
  });
}
