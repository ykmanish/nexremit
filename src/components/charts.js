"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { inr, inrCompact, number, pct } from "@/lib/format";
import { cn } from "@/components/ui";

const axisProps = {
  axisLine: false,
  tickLine: false,
  tick: { fill: "var(--chart-text)", fontSize: 11 },
};

function TooltipBox({ title, rows }) {
  return (
    <div className="min-w-[160px] rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-[12px]">
      {title ? <p className="mb-1.5 text-muted">{title}</p> : null}
      <div className="flex flex-col gap-1">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink-soft">
              {r.color ? <span className="size-2 rounded-full" style={{ background: r.color }} /> : null}
              {r.label}
            </span>
            <span className="tabular text-ink">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────── Donut: where the final INR came from ───────── */

export function CompositionDonut({ netPrincipal, tds, profit, size = 220, centerLabel = "Final received" }) {
  const [active, setActive] = useState(null);
  const loss = profit < 0;
  const finalInr = netPrincipal + tds + profit;
  const data = loss
    ? [
        { key: "recovered", label: "Recovered", value: Math.max(0, finalInr), color: "var(--series-principal)" },
        { key: "loss", label: "Loss", value: Math.abs(profit), color: "var(--bad)" },
      ]
    : [
        { key: "principal", label: "Net principal", value: netPrincipal, color: "var(--series-principal)" },
        { key: "tds", label: "TDS paid", value: tds, color: "var(--series-tds)" },
        { key: "profit", label: "Profit", value: profit, color: "var(--series-profit)" },
      ].filter((d) => d.value > 0);
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const focus = active != null ? data[active] : null;

  return (
    <div className="@container">
    <div className="flex flex-col items-center gap-5 @[30rem]:flex-row">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={data.length > 1 ? 1.5 : 0}
              cornerRadius={4}
              stroke="var(--surface)"
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
              animationDuration={900}
              onMouseEnter={(_, i) => setActive(i)}
              onMouseLeave={() => setActive(null)}
            >
              {data.map((d, i) => (
                <Cell
                  key={d.key}
                  fill={d.color}
                  style={{ transition: "opacity .2s", opacity: active == null || active === i ? 1 : 0.35, cursor: "pointer" }}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-[18%] text-center">
          {size >= 180 ? (
            <span className="text-[10px] uppercase tracking-[0.1em] text-muted">{focus ? focus.label : centerLabel}</span>
          ) : null}
          <span
            className="mt-1 font-display leading-none text-ink tabular"
            style={{ fontSize: Math.round(size * 0.1) }}
          >
            {inrCompact(focus ? focus.value : finalInr)}
          </span>
          <span className="mt-1 text-[11px] text-muted tabular">
            {focus ? `${((focus.value / total) * 100).toFixed(1)}%` : size >= 180 ? inr(finalInr) : "received"}
          </span>
        </div>
      </div>

      <ul className="flex w-full flex-col gap-2.5">
        {data.map((d, i) => (
          <li
            key={d.key}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            className={cn(
              "flex items-center justify-between gap-3 rounded-xl px-3 py-2 transition-colors",
              active === i ? "bg-surface-3" : "bg-surface-2",
            )}
          >
            <span className="flex items-center gap-2 text-[13px] text-ink-soft">
              <span className="size-2.5 rounded-full" style={{ background: d.color }} />
              {d.label}
            </span>
            <span className="text-right">
              <span className="block text-[13px] text-ink tabular">{inr(d.value)}</span>
              <span className="block text-[11px] text-muted tabular">{((d.value / total) * 100).toFixed(1)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
    </div>
  );
}

/* ───────── Cumulative profit area ───────── */

export function ProfitArea({ data, height = 240 }) {
  if (!data.length) return <ChartEmpty height={height} />;
  return (
    <div style={{ height }} className="-mx-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--series-profit)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--series-profit)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="label" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} width={56} tickFormatter={inrCompact} />
          <Tooltip
            cursor={{ stroke: "var(--chart-axis)", strokeWidth: 1 }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TooltipBox
                  title={payload[0].payload.label}
                  rows={[
                    { label: "This trade", value: inr(payload[0].payload.profit), color: "var(--series-profit)" },
                    { label: "Running total", value: inr(payload[0].payload.cumulative) },
                  ]}
                />
              ) : null
            }
          />
          <Area
            type="monotone"
            dataKey="cumulative"
            stroke="var(--series-profit)"
            strokeWidth={2}
            fill="url(#profitFill)"
            dot={false}
            activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2, fill: "var(--series-profit)" }}
            animationDuration={1000}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ───────── Monthly profit columns ───────── */

export function MonthlyBars({ data, height = 260, dataKey = "profit", label = "Profit" }) {
  if (!data.length) return <ChartEmpty height={height} />;
  return (
    <div style={{ height }} className="-mx-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} width={56} tickFormatter={inrCompact} />
          <ReferenceLine y={0} stroke="var(--chart-axis)" />
          <Tooltip
            cursor={{ fill: "var(--surface-3)", opacity: 0.6 }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TooltipBox
                  title={payload[0].payload.label}
                  rows={[
                    { label, value: inr(payload[0].payload[dataKey]), color: "var(--series-profit)" },
                    { label: "Trades", value: payload[0].payload.count },
                    ...(payload[0].payload.roi != null ? [{ label: "Avg ROI", value: pct(payload[0].payload.roi) }] : []),
                  ]}
                />
              ) : null
            }
          />
          <Bar dataKey={dataKey} maxBarSize={24} radius={[4, 4, 0, 0]} animationDuration={900}>
            {data.map((d) => (
              <Cell key={d.label} fill={d[dataKey] < 0 ? "var(--bad)" : "var(--series-profit)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ───────── USDT buy cost vs sell rate (same unit, one axis) ───────── */

export function RateLines({ data, height = 260 }) {
  if (!data.length) return <ChartEmpty height={height} />;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-[12px] text-ink-soft">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-principal" /> Cost per USDT (incl. TDS)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-profit" /> Sell rate
        </span>
      </div>
      <div style={{ height }} className="-mx-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" {...axisProps} minTickGap={20} />
            <YAxis {...axisProps} width={48} domain={["dataMin - 1", "dataMax + 1"]} tickFormatter={(v) => `₹${v.toFixed(0)}`} />
            <Tooltip
              cursor={{ stroke: "var(--chart-axis)", strokeWidth: 1 }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={payload[0].payload.label}
                    rows={[
                      { label: "Cost / USDT", value: `₹${number(payload[0].payload.cost)}`, color: "var(--series-principal)" },
                      { label: "Sell / USDT", value: `₹${number(payload[0].payload.sell)}`, color: "var(--series-profit)" },
                      { label: "Spread", value: `₹${number(payload[0].payload.sell - payload[0].payload.cost)}` },
                    ]}
                  />
                ) : null
              }
            />
            {["cost", "sell"].map((k) => (
              <Line
                key={k}
                type="monotone"
                dataKey={k}
                stroke={k === "cost" ? "var(--series-principal)" : "var(--series-profit)"}
                strokeWidth={2}
                dot={{ r: 3.5, strokeWidth: 2, stroke: "var(--surface)", fill: k === "cost" ? "var(--series-principal)" : "var(--series-profit)" }}
                activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--surface)" }}
                animationDuration={1000}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ───────── Horizontal bars built in HTML ───────── */

export function HBars({ items, format = inr, color = "var(--series-profit)" }) {
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 1);
  return (
    <ul className="flex flex-col gap-3.5">
      {items.map((item, idx) => (
        <li key={item.key} className="group">
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate text-ink-soft">
              {item.label}
              {item.sub ? <span className="ml-1.5 text-muted">· {item.sub}</span> : null}
            </span>
            <span className="tabular text-ink">{format(item.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-3">
            <motion.div
              className="h-full rounded-full"
              style={{ background: item.value < 0 ? "var(--bad)" : item.color ?? color }}
              initial={{ width: 0 }}
              animate={{ width: `${(Math.abs(item.value) / max) * 100}%` }}
              transition={{ duration: 0.8, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** LRS limit meter: fills toward the limit, turns warning / danger as it gets close. */
export function LimitMeter({ usage, compact = false }) {
  const tone = usage.exhausted ? "var(--bad)" : usage.pct >= 80 ? "var(--warn)" : "var(--series-profit)";
  return (
    <div>
      <div className={cn("relative overflow-hidden rounded-full bg-surface-3", compact ? "h-1.5" : "h-2.5")}>
        <motion.div
          className="h-full rounded-full"
          style={{ background: tone }}
          initial={{ width: 0 }}
          animate={{ width: `${usage.pct}%` }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      {!compact ? (
        <div className="mt-2 flex items-center justify-between text-[12px] text-muted tabular">
          <span>
            {inrCompact(usage.used)} of {inrCompact(usage.limit)} used
          </span>
          <span>{usage.exhausted ? "Limit exhausted" : `${inrCompact(usage.remaining)} left`}</span>
        </div>
      ) : null}
    </div>
  );
}

function ChartEmpty({ height }) {
  return (
    <div style={{ height }} className="grid place-items-center rounded-xl border border-dashed border-line text-[13px] text-muted">
      Complete a record to see this chart
    </div>
  );
}
