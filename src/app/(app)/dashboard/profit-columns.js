"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowLeftRight, ChartPie, MoreVertical } from "lucide-react";
import { monthWindow } from "@/lib/stats";
import { inr, inrCompact, monthLong, monthShort, pct, signedInr } from "@/lib/format";
import { Card, Delta, cn } from "@/components/ui";
import { AnimatedNumber } from "@/components/motion";
import { Menu, MenuItem } from "@/components/popover";

const ease = [0.22, 1, 0.36, 1];

export function KebabMenu({ children, label = "More options" }) {
  return (
    <Menu
      label={label}
      trigger={(props) => (
        <button
          {...props}
          aria-label={label}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-ink-soft transition-colors hover:text-ink aria-expanded:bg-surface-3"
        >
          <MoreVertical size={16} />
        </button>
      )}
    >
      {children}
    </Menu>
  );
}

/** Six months of profit as tall rounded columns; hover or tap a month to read it. */
export function ProfitColumns({ rows, today }) {
  const months = monthWindow(rows, today, 6);
  const latest = months.findLastIndex((m) => m.count > 0);
  const [pinned, setPinned] = useState(latest >= 0 ? latest : months.length - 1);
  const [hover, setHover] = useState(null);
  const idx = hover ?? pinned;
  const m = months[idx];
  const prev = months[idx - 1];

  const hasData = months.some((x) => x.count);
  const max = Math.max(...months.map((x) => Math.abs(x.profit)), 1);
  const withData = months.filter((x) => x.count);
  const avg = withData.length ? withData.reduce((s, x) => s + x.profit, 0) / withData.length : 0;
  const heightOf = (x) => (!x.count ? 14 : Math.max(20, (Math.abs(x.profit) / max) * 100));
  const avgAt = avg > 0 && withData.length > 1 ? Math.max(20, (avg / max) * 100) : null;
  const change = prev?.count && prev.profit !== 0 ? ((m.profit - prev.profit) / Math.abs(prev.profit)) * 100 : null;

  return (
    <Card className="flex h-full flex-col p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[20px] leading-tight text-ink">Profit performance</h2>
          <p className="mt-0.5 text-[13px] text-muted">Completed records by the month they came back</p>
        </div>
        <KebabMenu>
          <MenuItem href="/analysis" icon={ChartPie}>
            Open profit analysis
          </MenuItem>
          <MenuItem href="/transactions?status=completed" icon={ArrowLeftRight}>
            Completed records
          </MenuItem>
        </KebabMenu>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p
            className={cn(
              "font-display text-[36px] leading-none tracking-[-0.02em]",
              m.profit < 0 ? "text-bad" : "text-ink",
            )}
          >
            <AnimatedNumber value={m.profit} format={(n) => signedInr(n)} />
          </p>
          <p className="mt-2 text-[13px] text-ink-soft tabular">
            {monthLong(m.key)}
            {m.count ? ` · ${m.count} record${m.count > 1 ? "s" : ""} · ${inr(m.principal)} in` : " · nothing completed"}
          </p>
        </div>
        {change != null ? (
          <span className="flex items-center gap-2 text-[13px] text-ink-soft">
            <Delta value={change}>{Math.abs(change).toFixed(0)}%</Delta>
            vs {monthShort(prev.key)}
          </span>
        ) : m.count ? (
          <span className="flex items-center gap-2 text-[13px] text-ink-soft">
            <Delta value={m.roi}>{pct(m.roi)}</Delta>
            ROI
          </span>
        ) : null}
      </div>

      <div className="relative mt-7 flex flex-1 flex-col justify-end">
        {/* Left gutter on sm+ holds the average tag so it never covers a column label */}
        <div className={cn("relative flex h-[220px] items-end gap-2 sm:gap-3", avgAt != null && "sm:pl-[84px]")}>
          {avgAt != null ? (
            <div className="pointer-events-none absolute inset-x-0 z-10" style={{ bottom: `${avgAt}%` }} aria-hidden>
              <div className="border-t-2 border-dotted border-ink/25" />
              <span
                className="absolute left-0 top-0 hidden -translate-y-1/2 rounded-l-md bg-ink py-0.5 pl-2 pr-3.5 text-[11px] text-surface tabular sm:block"
                style={{ clipPath: "polygon(0 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 0 100%)" }}
              >
                Avg {inrCompact(avg)}
              </span>
            </div>
          ) : null}

          {months.map((x, i) => {
            const on = i === idx;
            const neg = x.profit < 0;
            return (
              <button
                key={x.key}
                type="button"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => setPinned(i)}
                aria-pressed={i === pinned}
                aria-label={`${monthLong(x.key)}: ${x.count ? `${signedInr(x.profit)} profit from ${x.count} records` : "no completed records"}`}
                className="group relative flex h-full min-w-0 flex-1 items-end rounded-[14px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <motion.span
                  initial={{ height: 0 }}
                  animate={{ height: `${heightOf(x)}%` }}
                  transition={{ duration: 0.7, delay: i * 0.06, ease }}
                  className={cn(
                    "flex w-full justify-center whitespace-nowrap rounded-[14px] pt-2 text-[10.5px] tracking-tight tabular transition-colors duration-200 sm:text-[12px] sm:tracking-normal",
                    !x.count
                      ? "bg-surface-3/70 text-muted"
                      : on
                        ? neg
                          ? "bg-bad text-white"
                          : "bg-lime text-lime-ink"
                        : neg
                          ? "bg-bad-bg text-bad"
                          : "bg-surface-3 text-ink-soft group-hover:bg-line-strong",
                  )}
                >
                  {x.count ? inrCompact(x.profit) : "—"}
                </motion.span>
              </button>
            );
          })}
        </div>
        <div className={cn("mt-3 flex gap-2 sm:gap-3", avgAt != null && "sm:pl-[84px]")} aria-hidden>
          {months.map((x, i) => (
            <span
              key={x.key}
              className={cn("min-w-0 flex-1 text-center text-[13px] transition-colors", i === idx ? "text-ink" : "text-muted")}
            >
              {monthShort(x.key)}
            </span>
          ))}
        </div>

        {!hasData ? (
          <div className="absolute inset-x-0 top-1/3 flex justify-center px-4">
            <p className="rounded-xl border border-line bg-surface px-3.5 py-2 text-center text-[13px] text-muted">
              Profit shows here once a record is marked received
            </p>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
