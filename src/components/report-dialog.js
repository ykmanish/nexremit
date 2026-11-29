"use client";

import { useState } from "react";
import { CalendarRange, Download, FileText, ListFilter, Loader2, UserRound, X } from "lucide-react";
import { inrCompact, initials } from "@/lib/format";
import {
  RANGE_PRESETS,
  REPORT_STATUSES,
  REPORT_TYPES,
  filterRows,
  filtersToParams,
  rangeFor,
} from "@/lib/report-filters";
import { Modal } from "@/components/motion";
import { Select } from "@/components/select";
import { DatePicker } from "@/components/date-picker";
import { buttonClass, cn } from "@/components/ui";
import { useShellAction } from "@/components/app-shell";

/**
 * Hooks a page up to the navbar's "Export PDF" button. `defaults` is read from
 * the page's current filters every time the dialog opens.
 */
export function ReportExport({ rows, accounts, today, defaults }) {
  const [state, setState] = useState({ open: false, n: 0 });
  useShellAction("export-report", () => setState((s) => ({ open: true, n: s.n + 1 })));
  return (
    <ReportDialog
      key={state.n}
      open={state.open}
      onClose={() => setState((s) => ({ ...s, open: false }))}
      rows={rows}
      accounts={accounts}
      today={today}
      defaults={defaults}
    />
  );
}

/** Dashboard/analysis period values → report date presets. */
export const presetFromPeriod = (period) => ({ all: "all", fy: "fy", 90: "90", 30: "30" })[period] ?? "all";

function Label({ icon: Icon, children }) {
  return (
    <p className="mb-2 flex items-center gap-2 text-[13px] text-ink-soft">
      <Icon size={14} strokeWidth={1.9} className="text-muted" /> {children}
    </p>
  );
}

/**
 * Export a PDF report. `defaults` comes from the page's current filters:
 * { type, preset, holder, account, status, q }.
 */
export function ReportDialog({ open, onClose, rows, accounts, today, defaults = {} }) {
  const [type, setType] = useState(defaults.type ?? "transactions");
  const [preset, setPreset] = useState(defaults.preset ?? "all");
  const [custom, setCustom] = useState(() => rangeFor("fy", today));
  const [holder, setHolder] = useState(defaults.holder ?? "all");
  const [account, setAccount] = useState(defaults.account ? String(defaults.account) : "all");
  const [status, setStatus] = useState(defaults.status ?? "all");
  const [q, setQ] = useState(defaults.q ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const holders = [...new Set(accounts.map((a) => a.holder_name))].sort((a, b) => a.localeCompare(b));
  const holderAccounts = accounts.filter((a) => holder === "all" || a.holder_name === holder);
  const range = preset === "custom" ? custom : rangeFor(preset, today);
  const isTx = type === "transactions";
  const filters = {
    type,
    from: range.from,
    to: range.to,
    holder: holder === "all" ? null : holder,
    account: account === "all" ? null : Number(account),
    status: isTx ? status : "all",
    q: isTx && q ? q : null,
  };
  const matched = filterRows(rows, filters);
  const principal = matched.reduce((s, r) => s + r.calc.principal, 0);

  const download = async () => {
    setBusy(true);
    setError("");
    try {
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
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      size="lg"
      title="Export PDF report"
      description="Pick the report, the dates and whose accounts to include."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-muted tabular">
            {type === "accounts"
              ? `${(holder === "all" ? accounts : holderAccounts).filter((a) => account === "all" || String(a.id) === account).length} accounts · ${matched.length} records in range`
              : `${matched.length} record${matched.length === 1 ? "" : "s"} · ${inrCompact(principal)} principal`}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} disabled={busy} className={buttonClass("ghost", "md")}>
              Cancel
            </button>
            <button type="button" onClick={download} disabled={busy} className={buttonClass("ink", "md")}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              {busy ? "Building PDF…" : "Download PDF"}
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <div>
          <Label icon={FileText}>Report</Label>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Report">
            {REPORT_TYPES.map((r) => {
              const on = r.value === type;
              return (
                <button
                  key={r.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setType(r.value)}
                  className={cn(
                    "rounded-2xl border px-4 py-3 text-left transition-colors",
                    on ? "border-ink bg-ink text-surface" : "border-line bg-surface-2 text-ink hover:border-line-strong",
                  )}
                >
                  <span className="block text-[15px]">{r.label}</span>
                  <span className={cn("mt-0.5 block text-[12px]", on ? "text-surface/70" : "text-muted")}>{r.description}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <Label icon={CalendarRange}>Dates</Label>
          <div className="flex flex-wrap gap-1.5">
            {RANGE_PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPreset(p.value)}
                aria-pressed={preset === p.value}
                className={cn(
                  "h-9 rounded-full border px-3.5 text-[13px] transition-colors",
                  preset === p.value ? "border-transparent bg-lime text-lime-ink" : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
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
              {range.from || range.to ? `${range.from ?? "start"} → ${range.to ?? "today"}` : "Every record, from the first one"}
            </p>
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
        </div>

        {isTx ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label icon={ListFilter}>Status</Label>
              <Select value={status} onChange={setStatus} aria-label="Status" options={REPORT_STATUSES} />
            </div>
            {q ? (
              <div>
                <Label icon={ListFilter}>Search</Label>
                <span className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface-2 pl-3.5 pr-1.5 text-[14px] text-ink">
                  “{q}”
                  <button
                    type="button"
                    onClick={() => setQ("")}
                    aria-label="Remove search filter"
                    className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-3 hover:text-ink"
                  >
                    <X size={14} />
                  </button>
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <p className="rounded-xl bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
