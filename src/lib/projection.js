// Run-rate projection for the next week or month, shared by the Reports page
// and the Projection PDF. Deliberately simple so every number can be explained:
//   volume  = recent principal per day × days ahead
//   profit  = volume × recent ROI on completed records
//   range   = volume × the worst and best period ROI in the look-back
//   TDS     = volume × recent TDS share of principal
//   runway  = free limit left ÷ recent principal per day
import { filterAccounts, filterRows } from "./report-filters";

export const HORIZONS = {
  week: { value: "week", label: "Next week", days: 7, lookback: 56, buckets: 8, unit: "week" },
  month: { value: "month", label: "Next month", days: 30, lookback: 120, buckets: 6, unit: "month" },
};

const DAY = 86_400_000;
const ms = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const addDays = (d, n) => iso(ms(d) + n * DAY);

function sums(list) {
  const done = list.filter((r) => r.calc.completed);
  const principal = list.reduce((s, r) => s + r.calc.principal, 0);
  const principalDone = done.reduce((s, r) => s + r.calc.principal, 0);
  const profit = done.reduce((s, r) => s + r.calc.profit, 0);
  const tds = list.reduce((s, r) => s + r.calc.tds, 0);
  return { count: list.length, completed: done.length, principal, principalDone, profit, tds, roi: principalDone ? profit / principalDone : null };
}

/**
 * Projection for `horizon` ("week" | "month"). `scope` takes the report filters'
 * person/account ({ holder, account }); dates don't apply to a projection.
 */
export function project(allRows, allAccounts, today, horizon = "week", scope = {}) {
  const h = HORIZONS[horizon] ?? HORIZONS.week;
  const f = { holder: scope.holder ?? null, account: scope.account ?? null, status: "all" };
  const rows = filterRows(allRows, f);
  const accounts = filterAccounts(allAccounts, f);

  // Look back over the window, or over the whole history if it is shorter.
  const first = rows.reduce((m, r) => (r.remit_date < m ? r.remit_date : m), today);
  const age = Math.round((ms(today) - ms(first)) / DAY) + 1;
  const span = Math.max(7, Math.min(h.lookback, age));
  const from = addDays(today, -(span - 1));
  const recent = rows.filter((r) => r.remit_date >= from && r.remit_date <= today);
  const r = sums(recent);
  const all = sums(rows);

  // ROI: recent completed records first, then all-time ones.
  const roi = r.roi ?? all.roi;
  const roiBasis = r.roi != null ? "recent" : all.roi != null ? "all-time" : null;
  const perDay = r.principal / span;
  const volume = perDay * h.days;
  const records = (r.count / span) * h.days;
  const tdsShare = r.principal ? r.tds / r.principal : all.principal ? all.tds / all.principal : 0;

  // History in the horizon's own steps (rolling 7- or 30-day windows), oldest first.
  const history = [];
  for (let b = h.buckets - 1; b >= 0; b--) {
    const end = addDays(today, -b * h.days);
    const start = addDays(end, -(h.days - 1));
    const s = sums(rows.filter((x) => x.remit_date >= start && x.remit_date <= end));
    history.push({ start, end, ...s });
  }
  const rois = history.filter((x) => x.roi != null && x.principalDone > 0).map((x) => x.roi);
  const range = rois.length >= 2 && roi != null ? { low: volume * Math.min(...rois), high: volume * Math.max(...rois) } : null;

  const pending = rows.filter((x) => x.calc.pending);
  const pendingPrincipal = pending.reduce((s, x) => s + x.calc.principal, 0);
  const freeLeft = accounts.reduce((s, a) => s + a.usage.remaining, 0);

  return {
    horizon: h,
    from,
    to: today,
    span,
    next: { start: addDays(today, 1), end: addDays(today, h.days) },
    enough: roi != null && r.count >= 2,
    recentCount: r.count,
    perDay,
    volume,
    records,
    roi,
    roiBasis,
    profit: roi != null ? volume * roi : null,
    range,
    tdsShare,
    tds: volume * tdsShare,
    pendingCount: pending.length,
    pendingPrincipal,
    pendingProfit: roi != null ? pendingPrincipal * roi : null,
    freeLeft,
    runwayDays: perDay > 0 ? freeLeft / perDay : null,
    history,
  };
}
