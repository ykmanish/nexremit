// Report filters shared by the export dialog (to preview counts) and the PDF route.
import { financialYear } from "./calc";

export const REPORT_TYPES = [
  { value: "overview", label: "Overview", description: "Totals, accounts and months at a glance" },
  { value: "transactions", label: "Transactions", description: "Every record with its numbers and status" },
  { value: "analysis", label: "Profit analysis", description: "Profit by month and account, plus TDS" },
  { value: "accounts", label: "Accounts", description: "Each person's platforms and ₹10L limits" },
  { value: "projection", label: "Projection", description: "Next week and month from your recent pace" },
  { value: "payouts", label: "Payouts", description: "EMI and profit paid, stamped with signatures" },
  { value: "investors", label: "Investors", description: "Volume, returns, money sent and card charges" },
];

export const RANGE_PRESETS = [
  { value: "all", label: "All time" },
  { value: "fy", label: "This FY" },
  { value: "last-fy", label: "Last FY" },
  { value: "month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "custom", label: "Custom" },
];

export const REPORT_STATUSES = [
  { value: "all", label: "All statuses" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "tds_marked", label: "TDS marked" },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const iso = (d) => d.toISOString().slice(0, 10);
const utc = (s) => new Date(`${s}T00:00:00Z`);

/** { from, to } (inclusive YYYY-MM-DD, null = open) for a preset, relative to today. */
export function rangeFor(preset, today) {
  const t = utc(today);
  const y = t.getUTCFullYear();
  const m = t.getUTCMonth();
  if (preset === "fy" || preset === "last-fy") {
    const start = Number(financialYear(today).slice(0, 4)) - (preset === "last-fy" ? 1 : 0);
    return { from: `${start}-04-01`, to: preset === "fy" ? today : `${start + 1}-03-31` };
  }
  if (preset === "month") return { from: iso(new Date(Date.UTC(y, m, 1))), to: today };
  if (preset === "last-month") return { from: iso(new Date(Date.UTC(y, m - 1, 1))), to: iso(new Date(Date.UTC(y, m, 0))) };
  if (preset === "30" || preset === "90") {
    return { from: iso(new Date(t.getTime() - (Number(preset) - 1) * 86_400_000)), to: today };
  }
  return { from: null, to: null };
}

/** Reads and validates report filters from URL search params (or a plain object). */
export function parseFilters(input) {
  const get = (k) => (typeof input?.get === "function" ? input.get(k) : input?.[k]) ?? "";
  const type = REPORT_TYPES.some((r) => r.value === get("type")) ? get("type") : "transactions";
  const from = DATE_RE.test(get("from")) ? get("from") : null;
  const to = DATE_RE.test(get("to")) ? get("to") : null;
  const status = REPORT_STATUSES.some((s) => s.value === get("status")) ? get("status") : "all";
  const account = /^\d+$/.test(String(get("account"))) ? Number(get("account")) : null;
  const holder = String(get("holder")).trim().slice(0, 80) || null;
  const q = String(get("q")).trim().slice(0, 80) || null;
  return { type, from, to: from && to && to < from ? from : to, status, account, holder, q };
}

/** The same filters as URL search params, skipping defaults. */
export function filtersToParams(f) {
  const p = new URLSearchParams({ type: f.type });
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  if (f.holder) p.set("holder", f.holder);
  if (f.account) p.set("account", String(f.account));
  if (f.status && f.status !== "all") p.set("status", f.status);
  if (f.q) p.set("q", f.q);
  return p;
}

/** Records that match the filters (date range on the remit date). */
export function filterRows(rows, f) {
  const q = f.q?.toLowerCase();
  return rows.filter(
    (t) =>
      (!f.from || t.remit_date >= f.from) &&
      (!f.to || t.remit_date <= f.to) &&
      (!f.holder || t.holder_name === f.holder) &&
      (!f.account || t.account_id === f.account) &&
      (f.status === "all" || !f.status || t.status === f.status) &&
      (!q || `${t.holder_name} ${t.platform} ${t.notes ?? ""}`.toLowerCase().includes(q)),
  );
}

/** Accounts in scope for the person / account filters. */
export function filterAccounts(accounts, f) {
  return accounts.filter((a) => (!f.holder || a.holder_name === f.holder) && (!f.account || a.id === f.account));
}
