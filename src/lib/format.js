const inr0 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur2 = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const plain = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const plain4 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 });

export function inr(value, { decimals = false } = {}) {
  const n = Number(value) || 0;
  return (decimals ? inr2 : inr0).format(n);
}

/** ₹12.4L / ₹1.2Cr style compact rupees. */
export function inrCompact(value) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5)}L`;
  if (abs >= 1e3) return `${sign}₹${trim(abs / 1e3)}K`;
  return `${sign}₹${Math.round(abs)}`;
}

function trim(n) {
  return n >= 100 ? n.toFixed(0) : n.toFixed(n >= 10 ? 1 : 2).replace(/\.?0+$/, "");
}

export function eur(value) {
  return eur2.format(Number(value) || 0);
}

export function usdt(value) {
  return `${plain.format(Number(value) || 0)} USDT`;
}

export function number(value, digits = 2) {
  return (digits > 2 ? plain4 : plain).format(Number(value) || 0);
}

export function pct(value, digits = 2) {
  const n = Number(value) || 0;
  return `${n > 0 ? "+" : ""}${n.toFixed(digits)}%`;
}

/** Signed rupees with paise, e.g. "+₹1.72" or "-₹12.59". */
export function signedRate(value) {
  const n = Number(value) || 0;
  return `${n > 0 ? "+" : n < 0 ? "-" : ""}₹${plain.format(Math.abs(n))}`;
}

export function signedInr(value) {
  const n = Number(value) || 0;
  return `${n > 0 ? "+" : n < 0 ? "-" : ""}${inr0.format(Math.abs(n))}`;
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" });

function parse(d) {
  // Dates are stored as YYYY-MM-DD; read them as local noon to avoid TZ drift.
  return new Date(`${String(d).slice(0, 10)}T12:00:00`);
}

export function date(d) {
  return d ? dateFmt.format(parse(d)) : "—";
}

export function dateShort(d) {
  return d ? shortDate.format(parse(d)) : "—";
}

export function monthLabel(key) {
  return monthFmt.format(parse(`${key}-01`));
}

export function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

const utcMonthShort = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
const utcMonthLong = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const utcDay = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const utcWeekday = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });
const utcLong = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function utc(d) {
  const s = String(d);
  return new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +(s.slice(8, 10) || 1)));
}

/** "2026-11" → "Nov" */
export function monthShort(key) {
  return utcMonthShort.format(utc(key));
}

/** "2026-11" → "November 2026" */
export function monthLong(key) {
  return utcMonthLong.format(utc(key));
}

/** "2026-11-05" → "Thu, 5 Nov" */
export function dayLabel(d) {
  return utcDay.format(utc(d));
}

/** "2026-11-05" → "Thu" */
export function weekday(d) {
  return utcWeekday.format(utc(d));
}

/** "2026-11-05" → "5 Nov, 2026" (reference style) */
export function dateLong(d) {
  return d ? utcLong.format(utc(d)) : "—";
}
