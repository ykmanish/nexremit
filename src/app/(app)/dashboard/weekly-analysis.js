"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CalendarRange, ChartColumnBig, ReceiptText, Table2, TrendingUp, Trophy, Wallet } from "lucide-react";
import { inr, inrCompact, signedInr } from "@/lib/format";
import { Card, IconTile, SectionTitle, cn } from "@/components/ui";
import { Segmented } from "@/components/motion";
import { DatePicker } from "@/components/date-picker";

const DAY = 86_400_000;
const toMs = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const addDays = (iso, n) => new Date(toMs(iso) + n * DAY).toISOString().slice(0, 10);
const mondayOf = (iso) => addDays(iso, -((new Date(toMs(iso)).getUTCDay() + 6) % 7));
const short = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const fmt = (iso) => short.format(new Date(toMs(iso)));

const RANGES = [
  { value: "4", label: "4W" },
  { value: "8", label: "8W" },
  { value: "12", label: "12W" },
  { value: "26", label: "26W" },
  { value: "custom", label: "Custom", icon: CalendarRange },
];

const SHOW = [
  { value: "both", label: "Both" },
  { value: "profit", label: "Profit" },
  { value: "tds", label: "TDS" },
];

const MAX_WEEKS = 104;

/**
 * Buckets records into Monday-start weeks. Profit lands in the week the INR came
 * back (received date); TDS lands in the week it was deducted (remit date).
 */
function buildWeeks(rows, from, to) {
  const start = mondayOf(from);
  const end = mondayOf(to);
  const weeks = [];
  for (let w = start; w <= end && weeks.length < MAX_WEEKS; w = addDays(w, 7)) {
    weeks.push({ key: w, end: addDays(w, 6), label: fmt(w), profit: 0, tds: 0, closed: 0, taxed: 0 });
  }
  const byKey = new Map(weeks.map((w) => [w.key, w]));
  for (const t of rows) {
    if (t.calc.completed) {
      const d = t.received_date || t.remit_date;
      const w = d >= from && d <= to ? byKey.get(mondayOf(d)) : null;
      if (w) {
        w.profit += t.calc.profit;
        w.closed += 1;
      }
    }
    if (t.calc.tds > 0 && t.remit_date >= from && t.remit_date <= to) {
      const w = byKey.get(mondayOf(t.remit_date));
      if (w) {
        w.tds += t.calc.tds;
        w.taxed += 1;
      }
    }
  }
  let running = 0;
  for (const w of weeks) {
    running += w.profit;
    w.cumulative = running;
  }
  return weeks;
}

function Tile({ icon, tone, label, value, sub }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-[18px] bg-surface-2 p-4">
      <IconTile icon={icon} tone={tone} size="sm" />
      <div className="min-w-0">
        <p className="truncate text-[12px] text-muted">{label}</p>
        <p className="mt-0.5 truncate font-display text-[22px] leading-tight tracking-[-0.02em] text-ink tabular">{value}</p>
        {sub ? <p className="mt-0.5 truncate text-[12px] text-muted">{sub}</p> : null}
      </div>
    </div>
  );
}

function WeekTooltip({ active, payload, show }) {
  if (!active || !payload?.length) return null;
  const w = payload[0].payload;
  return (
    <div className="min-w-[190px] rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-[12px]">
      <p className="mb-1.5 text-muted">
        {fmt(w.key)} – {fmt(w.end)}
      </p>
      <div className="flex flex-col gap-1">
        {show !== "tds" ? (
          <Row color="var(--series-profit)" label={`Profit · ${w.closed} closed`} value={signedInr(w.profit)} />
        ) : null}
        {show !== "profit" ? <Row color="var(--series-tds)" label={`TDS · ${w.taxed} record${w.taxed === 1 ? "" : "s"}`} value={inr(w.tds)} /> : null}
        {show !== "tds" ? <Row label="Running profit" value={signedInr(w.cumulative)} dashed /> : null}
      </div>
    </div>
  );
}

function Row({ color, label, value, dashed }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1.5 text-ink-soft">
        {dashed ? (
          <span className="w-3 border-t-2 border-dashed border-ink/50" />
        ) : (
          <span className="size-2 rounded-full" style={{ background: color }} />
        )}
        {label}
      </span>
      <span className="tabular text-ink">{value}</span>
    </div>
  );
}

function Legend({ show }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-soft">
      {show !== "tds" ? (
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-profit" /> Profit
        </span>
      ) : null}
      {show !== "profit" ? (
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-tds" /> TDS paid
        </span>
      ) : null}
      {show !== "tds" ? (
        <span className="flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-ink/50" /> Running profit
        </span>
      ) : null}
    </div>
  );
}

/** Weekly profit and TDS over a chosen range, as a chart or a table. */
export function WeeklyAnalysis({ rows, today }) {
  const [range, setRange] = useState("8");
  const [show, setShow] = useState("both");
  const [view, setView] = useState("chart");
  const [custom, setCustom] = useState(() => ({ from: addDays(mondayOf(today), -7 * 7), to: today }));

  let from;
  let to;
  if (range === "custom") {
    from = custom.from <= custom.to ? custom.from : custom.to;
    to = custom.from <= custom.to ? custom.to : custom.from;
  } else {
    to = today;
    from = addDays(mondayOf(today), -7 * (Number(range) - 1));
  }
  const weeks = buildWeeks(rows, from, to);
  const profit = weeks.reduce((s, w) => s + w.profit, 0);
  const tds = weeks.reduce((s, w) => s + w.tds, 0);
  const closed = weeks.reduce((s, w) => s + w.closed, 0);
  const taxed = weeks.reduce((s, w) => s + w.taxed, 0);
  const best = weeks.reduce((b, w) => (w.closed && (!b || w.profit > b.profit) ? w : b), null);
  const active = weeks.filter((w) => w.closed).length;
  const empty = !closed && !taxed;
  const truncated = weeks.length >= MAX_WEEKS;

  return (
    <Card className="p-5 sm:p-6">
      <SectionTitle
        eyebrow="Weekly analysis"
        eyebrowIcon={ChartColumnBig}
        title="Profit and TDS"
        muted="week by week"
        hint={`${fmt(from)} – ${fmt(to)} · ${weeks.length} week${weeks.length === 1 ? "" : "s"}${truncated ? " (capped at 2 years)" : ""}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented name="weekly-range" size="sm" value={range} onChange={setRange} options={RANGES} />
          </div>
        }
      />

      {range === "custom" ? (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-5 grid gap-3 rounded-[18px] bg-surface-2 p-3 sm:grid-cols-2"
        >
          <label className="flex flex-col gap-1.5 text-[12px] text-muted">
            From
            <DatePicker value={custom.from} onChange={(v) => setCustom((c) => ({ ...c, from: v }))} max={today} today={today} />
          </label>
          <label className="flex flex-col gap-1.5 text-[12px] text-muted">
            To
            <DatePicker value={custom.to} onChange={(v) => setCustom((c) => ({ ...c, to: v }))} max={today} today={today} />
          </label>
        </motion.div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile
          icon={TrendingUp}
          tone="mint"
          label="Profit"
          value={signedInr(profit)}
          sub={`${closed} record${closed === 1 ? "" : "s"} closed`}
        />
        <Tile
          icon={ReceiptText}
          tone="rose"
          label="TDS paid"
          value={inr(tds)}
          sub={`on ${taxed} remittance${taxed === 1 ? "" : "s"}`}
        />
        <Tile
          icon={Wallet}
          tone="lavender"
          label="Profit if TDS reclaimed"
          value={signedInr(profit + tds)}
          sub={`${inrCompact(weeks.length ? profit / weeks.length : 0)} avg / week`}
        />
        <Tile
          icon={Trophy}
          tone="peach"
          label="Best week"
          value={best ? signedInr(best.profit) : "—"}
          sub={best ? `${fmt(best.key)} – ${fmt(best.end)}` : `${active} profitable weeks`}
        />
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Legend show={show} />
        <div className="flex items-center gap-2">
          <Segmented name="weekly-show" size="sm" value={show} onChange={setShow} options={SHOW} />
          <Segmented
            name="weekly-view"
            size="sm"
            value={view}
            onChange={setView}
            options={[
              { value: "chart", label: "Chart", icon: ChartColumnBig },
              { value: "table", label: "Table", icon: Table2 },
            ]}
          />
        </div>
      </div>

      {empty ? (
        <div className="mt-4 grid h-[260px] place-items-center rounded-[18px] border border-dashed border-line-strong px-6 text-center text-[13px] text-muted">
          No profit or TDS in this range. Try a wider one.
        </div>
      ) : view === "chart" ? (
        <div className="-mx-2 mt-4 h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={weeks} margin={{ top: 8, right: 12, left: 4, bottom: 0 }} barGap={2} barCategoryGap="24%">
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--chart-text)", fontSize: 11 }}
                minTickGap={16}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--chart-text)", fontSize: 11 }}
                width={56}
                tickFormatter={inrCompact}
              />
              <ReferenceLine y={0} stroke="var(--chart-axis)" />
              <Tooltip cursor={{ fill: "var(--surface-3)", opacity: 0.6 }} content={<WeekTooltip show={show} />} />
              {show !== "tds" ? (
                <Bar
                  dataKey="profit"
                  name="Profit"
                  fill="var(--series-profit)"
                  maxBarSize={22}
                  radius={[4, 4, 0, 0]}
                  animationDuration={800}
                />
              ) : null}
              {show !== "profit" ? (
                <Bar
                  dataKey="tds"
                  name="TDS"
                  fill="var(--series-tds)"
                  maxBarSize={22}
                  radius={[4, 4, 0, 0]}
                  animationDuration={800}
                />
              ) : null}
              {show !== "tds" ? (
                <Line
                  type="linear"
                  dataKey="cumulative"
                  stroke="var(--ink)"
                  strokeOpacity={0.5}
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  activeDot={{ r: 4, stroke: "var(--surface)", strokeWidth: 2, fill: "var(--ink)" }}
                  animationDuration={900}
                />
              ) : null}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-4 max-h-[300px] overflow-auto rounded-[18px] bg-surface-2">
          <table className="w-full text-left text-[13px]">
            <thead className="sticky top-0 bg-surface-2">
              <tr className="border-b border-line text-[12px] text-muted">
                <th className="px-4 py-2.5 font-normal">Week</th>
                {show !== "tds" ? <th className="px-3 py-2.5 text-right font-normal">Closed</th> : null}
                {show !== "tds" ? <th className="px-3 py-2.5 text-right font-normal">Profit</th> : null}
                {show !== "profit" ? <th className="px-3 py-2.5 text-right font-normal">TDS</th> : null}
                {show !== "tds" ? <th className="px-4 py-2.5 text-right font-normal">Running</th> : null}
              </tr>
            </thead>
            <tbody>
              {[...weeks].reverse().map((w) => (
                <tr key={w.key} className="border-b border-line last:border-0">
                  <td className="px-4 py-2.5 text-ink tabular">
                    {fmt(w.key)} – {fmt(w.end)}
                  </td>
                  {show !== "tds" ? <td className="px-3 py-2.5 text-right text-ink-soft tabular">{w.closed || "—"}</td> : null}
                  {show !== "tds" ? (
                    <td
                      className={cn(
                        "px-3 py-2.5 text-right tabular",
                        !w.closed ? "text-muted" : w.profit >= 0 ? "text-good" : "text-bad",
                      )}
                    >
                      {w.closed ? signedInr(w.profit) : "—"}
                    </td>
                  ) : null}
                  {show !== "profit" ? (
                    <td className={cn("px-3 py-2.5 text-right tabular", w.tds ? "text-ink" : "text-muted")}>
                      {w.tds ? inr(w.tds) : "—"}
                    </td>
                  ) : null}
                  {show !== "tds" ? <td className="px-4 py-2.5 text-right text-ink-soft tabular">{signedInr(w.cumulative)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
