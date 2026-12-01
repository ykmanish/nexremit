"use client";

import toast from "react-hot-toast";
import { useActionState, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowDownLeft, ArrowUpRight, ChevronRight, CreditCard, Hourglass, Loader2, Plus, Send, UserRound } from "lucide-react";
import { addInvestor } from "@/app/actions/volume";
import { date, inr, inrCompact, initials } from "@/lib/format";
import { Badge, Card, CardHeader, EmptyState, Field, Input, StatStrip, buttonClass } from "@/components/ui";
import { Modal } from "@/components/motion";
import { DatePicker } from "@/components/date-picker";

export const investorHref = (name) => `/investors/person?name=${encodeURIComponent(name)}`;

function AddInvestorForm({ today, onDone }) {
  const router = useRouter();
  const [day, setDay] = useState(today);
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await addInvestor(prev, fd);
    if (res?.ok) {
      toast.success(`${res.name} added`);
      onDone();
      router.push(investorHref(res.name));
    }
    return res;
  }, null);
  const errors = state?.errors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field label="Name" htmlFor="inv_name" error={errors.name}>
        <Input id="inv_name" name="name" placeholder="Rahul Patil" autoFocus aria-invalid={Boolean(errors.name) || undefined} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First investment (optional)" htmlFor="inv_amount" error={errors.amount} hint="Recorded as money in.">
          <Input id="inv_amount" name="amount" inputMode="decimal" prefix="₹" placeholder="0" aria-invalid={Boolean(errors.amount) || undefined} />
        </Field>
        <Field label="Date" htmlFor="inv_date" error={errors.date}>
          <DatePicker id="inv_date" name="date" value={day} onChange={setDay} today={today} max={today} />
        </Field>
      </div>
      <p className="rounded-2xl bg-surface-3 px-4 py-3 text-[13px] text-ink-soft">
        They don&apos;t need a remittance account. Next you can set up their login so they can sign and add their monthly figures.
      </p>
      <button type="submit" disabled={pending} className={buttonClass("ink", "lg", "w-full")}>
        {pending ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />} Add investor
      </button>
    </form>
  );
}

function InvestorCard({ p, index }) {
  const last = p.lastMove;
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index, 8) * 0.04 } }}>
      <Link
        href={investorHref(p.name)}
        className="group flex h-full flex-col rounded-[22px] border border-line bg-surface p-5 transition-colors hover:border-ink/25"
      >
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ink font-display text-[14px] text-surface">{initials(p.name)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] text-ink">{p.name}</p>
            <p className="truncate text-[12px] text-muted">{p.hasLogin ? p.email : "No login yet"}</p>
          </div>
          {p.awaiting ? (
            <Badge tone="warn" icon={Hourglass}>
              {p.awaiting} to sign
            </Badge>
          ) : null}
        </div>

        <div className="mt-5">
          <p className="text-[12px] text-muted">Volume</p>
          <p className="font-display text-[30px] leading-tight tracking-[-0.02em] text-ink tabular">{inr(p.volume)}</p>
          <p className="mt-1 text-[12px] text-muted tabular">
            {p.returned ? `${inrCompact(p.invested)} in · ${inrCompact(p.returned)} returned` : p.invested ? `${inrCompact(p.invested)} invested` : "No volume recorded yet"}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-[12px]">
          <div>
            <p className="flex items-center gap-1 text-muted">
              <Send size={11} /> Sent
            </p>
            <p className="mt-0.5 text-[14px] text-info tabular">{inrCompact(p.sent)}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-muted">
              <CreditCard size={11} /> Card
            </p>
            <p className="mt-0.5 text-[14px] text-bad tabular">{inrCompact(p.charges)}</p>
          </div>
          <div>
            <p className="text-muted">Paid out</p>
            <p className="mt-0.5 text-[14px] text-good tabular">{inrCompact(p.paid)}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-[12px] text-muted">
          <span className="flex items-center gap-1.5">
            {last ? (
              <>
                {last.kind === "return" ? <ArrowUpRight size={13} className="text-bad" /> : <ArrowDownLeft size={13} className="text-info" />}
                {last.kind === "return" ? "Returned" : "In"} {inrCompact(last.amount)} · {date(last.date)}
              </>
            ) : (
              "No movements yet"
            )}
          </span>
          <ChevronRight size={16} className="text-muted transition-transform group-hover:translate-x-0.5" />
        </div>
      </Link>
    </motion.div>
  );
}

export function InvestorsView({ people, today }) {
  const [modal, setModal] = useState({ open: false, n: 0 });
  const openAdd = () => setModal((m) => ({ open: true, n: m.n + 1 }));

  const sum = (k) => people.reduce((s, p) => s + p[k], 0);
  const awaiting = sum("awaiting");

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-0">
        <CardHeader
          className="mb-0 px-5 pb-4 pt-5 sm:px-6"
          title="All investors"
          hint="Tap a card to see that person's volume, records and signatures"
          action={
            <button type="button" onClick={openAdd} className={buttonClass("primary")}>
              <Plus size={16} /> Add investor
            </button>
          }
        />
        <StatStrip
          stats={[
            { label: "Total volume", value: inrCompact(sum("volume")), sub: `${people.length} investor${people.length === 1 ? "" : "s"}` },
            { label: "Returned so far", value: inrCompact(sum("returned")), sub: `${inrCompact(sum("invested"))} came in` },
            { label: "Money sent to you", value: inrCompact(sum("sent")), sub: `${inrCompact(sum("charges"))} card charges` },
            { label: "Waiting to sign", value: awaiting, sub: awaiting ? "Volume records sent to sign" : "Nothing pending" },
          ]}
        />
      </Card>

      {people.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {people.map((p, i) => (
            <InvestorCard key={p.name} p={p} index={i} />
          ))}
          <button
            type="button"
            onClick={openAdd}
            className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-[22px] border border-dashed border-line-strong text-muted transition-colors hover:border-ink/30 hover:text-ink"
          >
            <span className="grid size-11 place-items-center rounded-full bg-surface-3">
              <Plus size={20} />
            </span>
            <span className="text-[14px]">Add investor</span>
          </button>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={UserRound}
            title="No investors yet"
            body="Add the people who invest with you to track their volume, returns and signatures."
            action={
              <button type="button" onClick={openAdd} className={buttonClass("primary")}>
                <Plus size={16} /> Add investor
              </button>
            }
          />
        </Card>
      )}

      <Modal open={modal.open} onClose={() => setModal((m) => ({ ...m, open: false }))} title="Add investor" description="Someone who invests with you." size="sm">
        <AddInvestorForm key={modal.n} today={today} onDone={() => setModal((m) => ({ ...m, open: false }))} />
      </Modal>
    </div>
  );
}
