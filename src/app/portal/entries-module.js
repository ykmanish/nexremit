"use client";

import toast from "react-hot-toast";
import { useActionState, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { addEntry, deleteEntry } from "@/app/actions/portal";
import { inr } from "@/lib/format";
import { monthName, monthShortName, recentMonths } from "@/lib/ledger";
import { Button, Card, EmptyState, Field, Input, StatPill, buttonClass, cn, inputClass } from "@/components/ui";
import { Select } from "@/components/select";

function EntryForm({ kind, today, onSaved, ownerFirst }) {
  const months = recentMonths(today, 24);
  const [month, setMonth] = useState(months[0]);
  const [n, setN] = useState(0);
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await addEntry(prev, fd);
    if (res?.ok) {
      toast.success(kind === "card_charge" ? "Card charge added" : "Money sent added");
      setN((x) => x + 1);
      onSaved?.();
    }
    return res;
  }, null);
  const errors = state?.errors ?? {};

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[180px_180px_1fr_auto] sm:items-start" noValidate>
      <input type="hidden" name="kind" value={kind} />
      <Field label="Month" htmlFor={`${kind}-month`} error={errors.month}>
        <Select
          id={`${kind}-month`}
          name="month"
          value={month}
          onChange={setMonth}
          aria-label="Month"
          options={months.map((m) => ({ value: m, label: monthName(m) }))}
        />
      </Field>
      <Field label="Amount" htmlFor={`${kind}-amount`} error={errors.amount}>
        <Input key={`a${n}`} id={`${kind}-amount`} name="amount" inputMode="decimal" prefix="₹" placeholder="0" aria-invalid={Boolean(errors.amount) || undefined} />
      </Field>
      <Field label="Note (optional)" htmlFor={`${kind}-note`}>
        <input
          key={`n${n}`}
          id={`${kind}-note`}
          name="note"
          className={inputClass}
          placeholder={kind === "card_charge" ? "HDFC card, annual fee" : `UPI to ${ownerFirst}, ref 4321`}
        />
      </Field>
      <div className="sm:pt-[26px]">
        <button type="submit" disabled={pending} className={buttonClass("ink", "md", "h-11 w-full sm:w-auto")}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Add
        </button>
      </div>
      {state?.message ? <p className="text-[13px] text-bad sm:col-span-4">{state.message}</p> : null}
    </form>
  );
}

function EntryRow({ entry }) {
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] text-ink">{entry.note || "No note"}</p>
        <p className="text-[12px] text-muted">Added {entry.created_at.slice(0, 10)}</p>
      </div>
      <span className="font-display text-[17px] text-ink tabular">{inr(entry.amount, { decimals: entry.amount % 1 !== 0 })}</span>
      {confirm ? (
        <span className="flex items-center gap-1">
          <Button variant="danger" size="sm" disabled={pending} onClick={() =>
              startTransition(async () => {
                const res = await deleteEntry(entry.id);
                if (res?.ok) toast.success("Entry deleted");
                else toast.error(res?.message ?? "Couldn't delete it.");
              })
            }>
            {pending ? <Loader2 size={14} className="animate-spin" /> : null} Delete
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
        </span>
      ) : (
        <Button variant="ghost" size="sm" className="text-muted hover:bg-bad-bg hover:text-bad" onClick={() => setConfirm(true)} aria-label="Delete entry">
          <Trash2 size={14} />
        </Button>
      )}
    </motion.li>
  );
}

/** One module of the portal: monthly card charges, or money sent to the owner. */
export function EntriesModule({ kind, entries, today, title, hint, emptyTitle, emptyBody, ownerFirst = "them" }) {
  const mine = entries.filter((e) => e.kind === kind);
  const months = [...new Set(mine.map((e) => e.month))];
  const total = mine.reduce((s, e) => s + e.amount, 0);
  const thisMonth = mine.filter((e) => e.month === today.slice(0, 7)).reduce((s, e) => s + e.amount, 0);

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-[20px] leading-tight text-ink">{title}</h2>
            <p className="mt-0.5 text-[13px] text-muted">{hint}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatPill>This month {inr(thisMonth)}</StatPill>
            <StatPill tone="good">All time {inr(total)}</StatPill>
          </div>
        </div>
        <EntryForm kind={kind} today={today} ownerFirst={ownerFirst} />
      </Card>

      {months.length ? (
        months.map((m) => {
          const list = mine.filter((e) => e.month === m);
          return (
            <section key={m} className="rounded-[24px] border border-line bg-surface-2 p-3 sm:p-4">
              <div className="mb-3 flex items-baseline justify-between px-1">
                <h3 className="font-display text-[17px] text-ink">{monthShortName(m)}</h3>
                <span className="text-[14px] text-ink tabular">{inr(list.reduce((s, e) => s + e.amount, 0))}</span>
              </div>
              <ul className={cn("flex flex-col gap-2")}>
                <AnimatePresence initial={false}>
                  {list.map((e) => (
                    <EntryRow key={e.id} entry={e} />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          );
        })
      ) : (
        <Card>
          <EmptyState title={emptyTitle} body={emptyBody} />
        </Card>
      )}
    </div>
  );
}
