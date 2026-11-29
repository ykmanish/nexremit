"use client";

import { useMemo, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeftRight, CalendarCheck, ChevronRight, FilePlus2, ListFilter, Loader2, Search, Undo2, X } from "lucide-react";
import { reopenRecord } from "@/app/actions/records";
import { date, eur, inr, pct, signedInr } from "@/lib/format";
import { totals } from "@/lib/stats";
import { Button, ButtonLink, Card, EmptyState, StatStrip, StatusBadge, buttonClass, cn, inputClass } from "@/components/ui";
import { Segmented } from "@/components/motion";
import { Select } from "@/components/select";
import { CloseMenu, RecordDialogs, useRecordDialogs } from "@/components/records";
import { ReportExport } from "@/components/report-dialog";

const STATUS = [
  { value: "all", label: "All" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "tds_marked", label: "TDS marked" },
];

const statusFrom = (v) => (STATUS.some((s) => s.value === v) ? v : "all");

/**
 * In progress: "Received" (opens the sale form) and a "Close" dropdown with
 * "Record profit" (short form) and "Mark TDS only" (one click). Right after marking, an Undo puts it back in progress.
 */
function RowActions({ t, onReceive, onProfit, justMarked, onMarked, onUndone, stretch = false }) {
  const [undoing, startUndo] = useTransition();
  if (t.calc.pending) {
    return (
      <div onClick={(e) => e.stopPropagation()} className={cn("flex items-center gap-2", stretch ? "w-full" : "justify-end")}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onReceive(t);
          }}
          className={buttonClass("primary", "sm", stretch && "flex-1")}
        >
          <CalendarCheck size={14} /> Received
        </button>
        <CloseMenu tx={t} onMarked={onMarked} onProfit={onProfit} className={stretch ? "flex-1" : undefined} />
      </div>
    );
  }
  if (t.calc.tdsMarked && justMarked) {
    return (
      <div className={cn("flex items-center gap-2", stretch ? "w-full" : "justify-end")}>
        <span className="text-[12px] text-muted">TDS marked</span>
        <Button
          variant="ghost"
          size="sm"
          disabled={undoing}
          onClick={(e) => {
            e.stopPropagation();
            startUndo(async () => {
              await reopenRecord(t.id);
              onUndone();
            });
          }}
        >
          {undoing ? <Loader2 size={14} className="animate-spin" /> : <Undo2 size={14} />} Undo
        </Button>
      </div>
    );
  }
  return null;
}

export function TransactionsView({ rows, accounts, today }) {
  // ?q= and ?status= come from the command palette and the notifications panel.
  const params = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const urlStatus = statusFrom(params.get("status"));
  const [seen, setSeen] = useState({ q: urlQ, status: urlStatus });
  const [status, setStatus] = useState(urlStatus);
  const [account, setAccount] = useState("all");
  const [query, setQuery] = useState(urlQ);
  if (seen.q !== urlQ || seen.status !== urlStatus) {
    setSeen({ q: urlQ, status: urlStatus });
    setQuery(urlQ);
    setStatus(urlStatus);
  }
  const dialogs = useRecordDialogs();
  // The record just closed with "No data · Mark TDS", so its row can offer Undo.
  const [justMarked, setJustMarked] = useState(null);
  const hasMarked = rows.some((t) => t.calc.tdsMarked);
  const statusOptions = hasMarked || status === "tds_marked" ? STATUS : STATUS.filter((s) => s.value !== "tds_marked");
  const actionProps = (t) => ({
    t,
    onReceive: dialogs.openReceive,
    onProfit: dialogs.openProfit,
    justMarked: justMarked === t.id,
    onMarked: () => setJustMarked(t.id),
    onUndone: () => setJustMarked(null),
  });
  const showActions = (t) => t.calc.pending || (justMarked === t.id && t.calc.tdsMarked);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (t) =>
        (status === "all" || t.status === status) &&
        (account === "all" || String(t.account_id) === account) &&
        (!q || `${t.holder_name} ${t.platform} ${t.notes ?? ""}`.toLowerCase().includes(q)),
    );
  }, [rows, status, account, query]);

  const sum = totals(filtered);

  if (!rows.length) {
    return (
      <Card>
        <EmptyState
          icon={ArrowLeftRight}
          title="No records yet"
          body="Add your first remittance and it will show up here, in progress, until you mark it received."
          action={
            <ButtonLink href="/records/new">
              <FilePlus2 size={16} /> Add record
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Filters + the totals they produce, in one panel */}
      <Card className="p-0">
        <div className="flex flex-col gap-3 px-5 pb-5 pt-5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="-mx-1 max-w-[calc(100%+0.5rem)] overflow-x-auto px-1 [scrollbar-width:none]">
            <Segmented value={status} onChange={setStatus} options={statusOptions} name="status-filter" />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search holder, platform, notes"
                aria-label="Search records"
                className={cn(inputClass, "h-10 pl-9 pr-9 text-[14px] sm:w-64")}
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-surface-3 hover:text-ink"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>
            <Select
              value={account}
              onChange={setAccount}
              aria-label="Filter by account"
              icon={ListFilter}
              placement="bottom-end"
              className="h-10 text-[14px] sm:w-60"
              options={[
                { value: "all", label: "All accounts", description: `${rows.length} records` },
                ...accounts.map((a) => ({
                  value: String(a.id),
                  label: `${a.holder_name} · ${a.platform}`,
                  description: `${rows.filter((r) => r.account_id === a.id).length} records`,
                })),
              ]}
            />
          </div>
        </div>

        <StatStrip
          stats={[
            {
              label: "Records",
              value: sum.count,
              sub: `${sum.pendingCount} in progress`,
            },
            { label: "Principal", value: inr(sum.principal), sub: `TDS ${inr(sum.tds)}` },
            { label: "Final received", value: inr(sum.finalInr), sub: `${sum.completedCount} completed` },
            {
              label: "Profit",
              value: signedInr(sum.profit),
              tone: sum.profit < 0 ? "bad" : undefined,
              sub: `${pct(sum.roi)} ROI`,
            },
          ]}
        />
      </Card>

      <Card className="overflow-hidden p-0">
        {/* Desktop table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-[14px]">
            <thead>
              <tr className="border-b border-line text-[12px] text-muted">
                <th className="px-5 py-3 font-normal">Account</th>
                <th className="px-3 py-3 font-normal">Remitted</th>
                <th className="px-3 py-3 text-right font-normal">Principal</th>
                <th className="px-3 py-3 text-right font-normal">TDS</th>
                <th className="px-3 py-3 text-right font-normal">EUR</th>
                <th className="px-3 py-3 text-right font-normal">Final INR</th>
                <th className="px-3 py-3 text-right font-normal">Profit</th>
                <th className="px-3 py-3 font-normal">Status</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {filtered.map((t, i) => (
                  <motion.tr
                    key={t.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i * 0.025, 0.3) } }}
                    exit={{ opacity: 0 }}
                    onClick={() => dialogs.openDetail(t)}
                    className="group cursor-pointer border-b border-line last:border-0 hover:bg-surface-2"
                  >
                    <td className="px-5 py-3.5">
                      <p className="text-ink">{t.holder_name}</p>
                      <p className="text-[12px] text-muted">{t.platform}</p>
                    </td>
                    <td className="px-3 py-3.5 text-ink-soft tabular">{date(t.remit_date)}</td>
                    <td className="px-3 py-3.5 text-right text-ink tabular">{inr(t.calc.principal)}</td>
                    <td className="px-3 py-3.5 text-right tabular text-ink-soft">{t.calc.tds ? inr(t.calc.tds) : "—"}</td>
                    <td className="px-3 py-3.5 text-right tabular text-ink-soft">{eur(t.calc.eur)}</td>
                    <td className="px-3 py-3.5 text-right tabular text-ink">{t.calc.completed ? inr(t.calc.finalInr) : "—"}</td>
                    <td
                      className={cn(
                        "px-3 py-3.5 text-right tabular",
                        !t.calc.completed ? "text-muted" : t.calc.profit >= 0 ? "text-good" : "text-bad",
                      )}
                    >
                      {t.calc.completed ? (
                        <>
                          {signedInr(t.calc.profit)}
                          <span className="block text-[11px] text-muted">{pct(t.calc.roi)}</span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      {showActions(t) ? (
                        <RowActions {...actionProps(t)} />
                      ) : (
                        <ChevronRight size={16} className="ml-auto text-muted transition-transform group-hover:translate-x-0.5" />
                      )}
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <ul className="divide-y divide-line md:hidden">
          {filtered.map((t) => (
            <li key={t.id} className="px-4 py-4">
              <button
                type="button"
                onClick={() => dialogs.openDetail(t)}
                className="flex w-full flex-col gap-2 text-left"
              >
                <div className="flex w-full items-start justify-between gap-3">
                  <div>
                    <p className="text-ink">
                      {t.holder_name} <span className="text-muted">· {t.platform}</span>
                    </p>
                    <p className="text-[12px] text-muted">{date(t.remit_date)}</p>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
                <div className="flex w-full items-end justify-between">
                  <div>
                    <p className="text-[12px] text-muted">Principal</p>
                    <p className="tabular text-ink">{inr(t.calc.principal)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[12px] text-muted">Profit</p>
                    <p className={cn("tabular", !t.calc.completed ? "text-muted" : t.calc.profit >= 0 ? "text-good" : "text-bad")}>
                      {t.calc.completed ? signedInr(t.calc.profit) : t.calc.tdsMarked ? "No data" : "Pending"}
                    </p>
                  </div>
                </div>
              </button>
              {showActions(t) ? (
                <div className="mt-3">
                  <RowActions {...actionProps(t)} stretch />
                </div>
              ) : null}
            </li>
          ))}
        </ul>

        {!filtered.length ? (
          <p className="px-5 py-12 text-center text-[14px] text-muted">No records match these filters.</p>
        ) : null}
      </Card>

      <RecordDialogs dialogs={dialogs} rows={rows} today={today} />
      <ReportExport
        rows={rows}
        accounts={accounts}
        today={today}
        defaults={{
          type: "transactions",
          status,
          q: query.trim(),
          account: account === "all" ? null : Number(account),
          holder: accounts.find((a) => String(a.id) === account)?.holder_name,
        }}
      />
    </div>
  );
}
