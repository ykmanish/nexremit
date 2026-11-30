"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  CalendarRange,
  Download,
  FileText,
  Gauge,
  Hourglass,
  ListFilter,
  Loader2,
  Search,
  Telescope,
  UserRound,
} from "lucide-react";
import { date, dateShort, inr, inrCompact, initials, pct, signedInr } from "@/lib/format";
import { RANGE_PRESETS, REPORT_STATUSES, REPORT_TYPES, filterRows, filtersToParams, rangeFor } from "@/lib/report-filters";
import { HORIZONS, project } from "@/lib/projection";
import { PAYOUT_STATUSES, filterPayouts, payoutTotals } from "@/lib/payouts";
import { Card, buttonClass, cn, inputClass } from "@/components/ui";
import { Segmented } from "@/components/motion";
import { Select } from "@/components/select";
import { DatePicker } from "@/components/date-picker";

const ease = [0.22, 1, 0.36, 1];

/** Fetches a report PDF and saves it with the server's file name. */
async function downloadReport(filters) {
  const res = await fetch(`/api/reports?${filtersToParams(filters)}`);
  if (!res.ok || !res.headers.get("content-type")?.includes("pdf")) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? "Couldn't build the PDF.");
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "nexarrow-remit-report.pdf";
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function Label({ icon: Icon, children }) {
  return (
    <p className="mb-2 flex items-center gap-2 text-[13px] text-ink-soft">
      <Icon size={14} strokeWidth={1.9} className="text-muted" /> {children}
    </p>
  );
}

/* ───────── Projection ───────── */

function Tile({ tone, label, value, sub }) {
  return (
    <div className={cn("rounded-2xl px-4 py-3.5", tone)}>
      <p className="text-[12px] opacity-80">{label}</p>
      <p className="mt-1 font-display text-[22px] leading-none tracking-[-0.02em] tabular">{value}</p>
      {sub ? <p className="mt-1.5 text-[11.5px] opacity-75">{sub}</p> : null}
    </div>
  );
}

function ProjectionCard({ rows, accounts, today, scope, scopeLabel, onDownload, busy }) {
  const [horizon, setHorizon] = useState("week");
  const p = project(rows, accounts, today, horizon, scope);
  const h = HORIZONS[horizon];
  const bars = [...p.history.map((b) => ({ key: b.end, label: dateShort(b.end), value: b.principal })), { key: "next", label: h.label, value: p.volume, projected: true }];
  const max = Math.max(...bars.map((b) => b.value), 1);
  const runwayEnd = p.runwayDays != null ? new Date(Date.parse(`${today}T00:00:00Z`) + p.runwayDays * 86_400_000).toISOString().slice(0, 10) : null;

  return (
    <Card className="flex flex-col p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-[20px] leading-tight text-ink">
            <Telescope size={18} strokeWidth={1.8} /> Projection
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">
            {scopeLabel} · {dateShort(p.next.start)} – {dateShort(p.next.end)}
          </p>
        </div>
        <Segmented
          value={horizon}
          onChange={setHorizon}
          name="projection-horizon"
          size="sm"
          options={[
            { value: "week", label: "Next week" },
            { value: "month", label: "Next month" },
          ]}
        />
      </div>

      {!p.enough ? (
        <div className="mt-6 rounded-2xl bg-surface-3 px-5 py-8 text-center">
          <p className="text-[15px] text-ink">Not enough history to project yet</p>
          <p className="mt-1 text-[13px] text-muted">
            It needs at least two remittances in the last {p.span} days and one completed record for the ROI.
          </p>
        </div>
      ) : (
        <>
          <motion.div key={horizon} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }} className="mt-6">
            <p className="text-[13px] text-ink-soft">Projected profit, {h.label.toLowerCase()}</p>
            <p className={cn("mt-1 font-display text-[40px] leading-none tracking-[-0.03em] tabular", p.profit < 0 ? "text-bad" : "text-good")}>
              {signedInr(p.profit)}
            </p>
            {p.range ? (
              <p className="mt-2 text-[13px] text-muted tabular">
                Likely between {signedInr(p.range.low)} and {signedInr(p.range.high)}, from your best and worst recent {h.unit}s
              </p>
            ) : null}
          </motion.div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <Tile tone="bg-tile-blue text-tile-blue-fg" label="Volume to remit" value={inrCompact(p.volume)} sub={`${inrCompact(p.perDay)} a day at your pace`} />
            <Tile tone="bg-tile-mint text-tile-mint-fg" label="Return on principal" value={pct(p.roi * 100)} sub={`${p.roiBasis} completed records`} />
            <Tile tone="bg-tile-rose text-tile-rose-fg" label="TDS to expect" value={inrCompact(p.tds)} sub={`${(p.tdsShare * 100).toFixed(2)}% of principal`} />
            <Tile tone="bg-tile-lavender text-tile-lavender-fg" label="Remittances" value={`≈ ${p.records.toFixed(1)}`} sub={`${p.recentCount} in the last ${p.span} days`} />
          </div>

          <div className="mt-6">
            <p className="mb-3 text-[12px] text-muted">Principal remitted per {h.unit}, and the projection</p>
            <div className="flex h-[120px] items-end gap-1.5">
              {bars.map((b, i) => (
                <div key={b.key} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(3, (b.value / max) * 100)}%` }}
                    transition={{ duration: 0.6, delay: i * 0.04, ease }}
                    title={`${b.label}: ${inr(b.value)}`}
                    className={cn(
                      "w-full rounded-lg",
                      b.projected ? "border-2 border-dashed border-lime-deep bg-lime/70" : "bg-tile-blue",
                    )}
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              {bars.map((b) => (
                <span key={b.key} className={cn("min-w-0 flex-1 truncate text-center text-[10.5px]", b.projected ? "text-ink" : "text-muted")}>
                  {b.projected ? "Next" : b.label}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2">
            {p.pendingCount ? (
              <div className="flex items-start gap-3 rounded-2xl bg-tile-peach px-4 py-3 text-tile-peach-fg">
                <Hourglass size={16} className="mt-0.5 shrink-0" />
                <p className="text-[13px] leading-snug">
                  {inr(p.pendingPrincipal)} is still in transit across {p.pendingCount} record{p.pendingCount === 1 ? "" : "s"}. At your ROI that&apos;s about{" "}
                  {signedInr(p.pendingProfit)} when it lands.
                </p>
              </div>
            ) : null}
            <div className="flex items-start gap-3 rounded-2xl bg-tile-lime px-4 py-3 text-tile-lime-fg">
              <Gauge size={16} className="mt-0.5 shrink-0" />
              <p className="text-[13px] leading-snug">
                {p.freeLeft <= 0
                  ? "No free limit left this FY, so TDS applies to new remittances."
                  : p.runwayDays == null
                    ? `${inr(p.freeLeft)} of free limit left; nothing remitted recently, so it isn't being used up.`
                    : `${inr(p.freeLeft)} of free limit left. At this pace it lasts about ${Math.round(p.runwayDays)} days (to ${date(runwayEnd)}), then TDS applies.`}
              </p>
            </div>
          </div>

          <p className="mt-4 text-[11.5px] leading-relaxed text-muted">
            Based on the last {p.span} days ({p.recentCount} remittances, {date(p.from)} – {date(p.to)}). Profit = projected volume × ROI from {p.roiBasis} completed
            records. It&apos;s your recent pace carried forward, not a forecast of rates.
          </p>
        </>
      )}

      <button
        type="button"
        onClick={onDownload}
        disabled={busy}
        className={buttonClass("outline", "md", "mt-5 self-start")}
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
        Projection PDF
      </button>
    </Card>
  );
}

/* ───────── Page ───────── */

export function ReportsView({ rows, accounts, today, payouts = [] }) {
  const [type, setType] = useState("overview");
  const [preset, setPreset] = useState("fy");
  const [custom, setCustom] = useState(() => rangeFor("fy", today));
  const [holder, setHolder] = useState("all");
  const [account, setAccount] = useState("all");
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  const holders = [...new Set([...accounts.map((a) => a.holder_name), ...payouts.map((p) => p.holder_name)])].sort((a, b) => a.localeCompare(b));
  const holderAccounts = accounts.filter((a) => holder === "all" || a.holder_name === holder);
  const isProjection = type === "projection";
  const isTx = type === "transactions";
  const isPayouts = type === "payouts";
  const range = isProjection ? { from: null, to: null } : preset === "custom" ? custom : rangeFor(preset, today);
  const filters = {
    type,
    from: range.from,
    to: range.to,
    holder: holder === "all" ? null : holder,
    account: account === "all" ? null : Number(account),
    status: isTx || isPayouts ? status : "all",
    q: isTx && q.trim() ? q.trim() : null,
  };
  const matched = filterRows(rows, filters);
  const paid = payoutTotals(filterPayouts(payouts, { ...filters, payoutStatus: isPayouts ? status : "all" }));
  const principal = matched.reduce((s, r) => s + r.calc.principal, 0);
  const profit = matched.filter((r) => r.calc.completed).reduce((s, r) => s + r.calc.profit, 0);
  const scopeAccount = accounts.find((a) => String(a.id) === account);
  const scopeLabel = scopeAccount ? `${scopeAccount.holder_name} · ${scopeAccount.platform}` : holder !== "all" ? holder : "All people";

  const run = async (which, f) => {
    setBusy(which);
    setError("");
    try {
      await downloadReport(f);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <Card className="p-6">
        <h2 className="font-display text-[20px] leading-tight text-ink">Build a report</h2>
        <p className="mt-0.5 text-[13px] text-muted">Pick what to include, then download it as a PDF.</p>

        <div className="mt-6 flex flex-col gap-6">
          <div>
            <Label icon={FileText}>Report</Label>
            <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3" role="radiogroup" aria-label="Report">
              {REPORT_TYPES.map((r) => {
                const on = r.value === type;
                return (
                  <button
                    key={r.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setType(r.value);
                      setStatus("all");
                    }}
                    className={cn(
                      "rounded-2xl border px-4 py-3 text-left transition-colors",
                      on ? "border-transparent bg-lime text-lime-ink" : "border-line bg-surface-2 text-ink hover:border-line-strong",
                    )}
                  >
                    <span className="block text-[15px]">{r.label}</span>
                    <span className={cn("mt-0.5 block text-[12px]", on ? "text-lime-ink/75" : "text-muted")}>{r.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label icon={CalendarRange}>Dates</Label>
            {isProjection ? (
              <p className="rounded-xl bg-surface-3 px-3.5 py-2.5 text-[13px] text-ink-soft">
                A projection looks ahead from today using your recent pace, so dates don&apos;t apply.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {RANGE_PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setPreset(p.value)}
                      aria-pressed={preset === p.value}
                      className={cn(
                        "h-9 rounded-full border px-3.5 text-[13px] transition-colors",
                        preset === p.value
                          ? "border-transparent bg-ink text-surface"
                          : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                {preset === "custom" ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="mb-1.5 text-[12px] text-muted">From</p>
                      <DatePicker
                        id="report-from"
                        value={custom.from ?? ""}
                        onChange={(v) => setCustom((c) => ({ from: v, to: c.to && c.to < v ? v : c.to }))}
                        max={today}
                        today={today}
                      />
                    </div>
                    <div>
                      <p className="mb-1.5 text-[12px] text-muted">To</p>
                      <DatePicker
                        id="report-to"
                        value={custom.to ?? ""}
                        onChange={(v) => setCustom((c) => ({ ...c, to: v }))}
                        min={custom.from ?? undefined}
                        max={today}
                        today={today}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-[12px] text-muted tabular">
                    {range.from || range.to ? `${date(range.from)} – ${date(range.to ?? today)}` : "Every record, from the first one"}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label icon={UserRound}>Person</Label>
              <Select
                value={holder}
                onChange={(v) => {
                  setHolder(v);
                  setAccount("all");
                }}
                aria-label="Person"
                options={[
                  { value: "all", label: "All people" },
                  ...holders.map((h) => ({
                    value: h,
                    label: h,
                    description: `${accounts.filter((a) => a.holder_name === h).length} platform(s)`,
                    leading: (
                      <span className="grid size-7 place-items-center rounded-full bg-surface-3 font-display text-[11px] text-ink">
                        {initials(h)}
                      </span>
                    ),
                  })),
                ]}
              />
            </div>
            {isPayouts ? null : (
              <div>
                <Label icon={ListFilter}>Account</Label>
                <Select
                  value={account}
                  onChange={setAccount}
                  aria-label="Account"
                  options={[
                    { value: "all", label: holder === "all" ? "All accounts" : `All of ${holder}'s accounts` },
                    ...holderAccounts.map((a) => ({
                      value: String(a.id),
                      label: `${a.holder_name} · ${a.platform}`,
                      description: `${rows.filter((r) => r.account_id === a.id).length} records`,
                    })),
                  ]}
                />
              </div>
            )}
          </div>

          {isPayouts ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label icon={ListFilter}>Signature</Label>
                <Select value={status} onChange={setStatus} aria-label="Signature status" options={PAYOUT_STATUSES} />
              </div>
            </div>
          ) : null}

          {isTx ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label icon={ListFilter}>Status</Label>
                <Select value={status} onChange={setStatus} aria-label="Status" options={REPORT_STATUSES} />
              </div>
              <div>
                <Label icon={Search}>Search</Label>
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Holder, platform or notes"
                  aria-label="Search records"
                  className={inputClass}
                />
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
          <div className="text-[13px] tabular">
            {isPayouts ? (
              <>
                <p className="text-ink">
                  {paid.count} payout{paid.count === 1 ? "" : "s"} · {inrCompact(paid.total)} paid
                </p>
                <p className="mt-0.5 text-good">
                  {inrCompact(paid.emi)} EMI · {inrCompact(paid.profit)} profit · {paid.signed} signed
                </p>
              </>
            ) : isProjection ? (
              <p className="text-ink-soft">Next week and next month for {scopeLabel.toLowerCase() === "all people" ? "everyone" : scopeLabel}</p>
            ) : (
              <>
                <p className="text-ink">
                  {matched.length} record{matched.length === 1 ? "" : "s"} · {inrCompact(principal)} principal
                </p>
                <p className={cn("mt-0.5", profit < 0 ? "text-bad" : "text-good")}>{signedInr(profit)} profit on completed records</p>
              </>
            )}
          </div>
          <button type="button" onClick={() => run("report", filters)} disabled={Boolean(busy)} className={buttonClass("primary", "lg")}>
            {busy === "report" ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
            {busy === "report" ? "Building PDF…" : "Download PDF"}
          </button>
        </div>
        {error ? (
          <p className="mt-4 rounded-xl bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad" role="alert">
            {error}
          </p>
        ) : null}
      </Card>

      <ProjectionCard
        rows={rows}
        accounts={accounts}
        today={today}
        scope={{ holder: filters.holder, account: filters.account }}
        scopeLabel={scopeLabel}
        busy={busy === "projection"}
        onDownload={() => run("projection", { ...filters, type: "projection", from: null, to: null, status: "all", q: null })}
      />
    </div>
  );
}
