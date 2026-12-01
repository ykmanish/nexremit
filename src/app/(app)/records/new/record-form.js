"use client";

import toast from "react-hot-toast";
import { useActionState, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  Euro,
  IndianRupee,
  Landmark,
  Loader2,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { createRecord } from "@/app/actions/records";
import { eurFromInr, financialYear, num } from "@/lib/calc";
import { eur, inr, inrCompact, initials, number } from "@/lib/format";
import { Badge, ButtonLink, Card, EmptyState, Field, Input, buttonClass, cn, inputClass } from "@/components/ui";
import { Reveal, Segmented } from "@/components/motion";
import { Select } from "@/components/select";
import { DatePicker } from "@/components/date-picker";
import { LimitMeter } from "@/components/charts";

function Step({ n, title, children, done }) {
  return (
    <div className="relative pl-11">
      <div
        className={cn(
          "absolute left-0 top-0 grid size-7 place-items-center rounded-full border text-[12px] transition-colors duration-300",
          done ? "border-transparent bg-lime text-lime-ink" : "border-line-strong text-muted",
        )}
      >
        {done ? <Check size={14} strokeWidth={2.4} /> : n}
      </div>
      <h3 className="mb-4 pt-0.5 text-[15px] text-ink">{title}</h3>
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  );
}

export function RecordForm({ accounts, today }) {
  const [formKey, setFormKey] = useState(0);
  const [saved, setSaved] = useState(null);

  if (!accounts.length) {
    return (
      <Card>
        <EmptyState
          icon={Landmark}
          title="Add a remittance account first"
          body="Records belong to an account — a person and the platform they remit through, like Mayur on Wise."
          action={<ButtonLink href="/accounts">Add an account</ButtonLink>}
        />
      </Card>
    );
  }

  return (
    <AnimatePresence mode="wait">
      {saved ? (
        <motion.div
          key="done"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
        >
          <Card className="mx-auto max-w-lg py-12 text-center">
            <motion.div
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 16, delay: 0.1 }}
              className="mx-auto mb-5 grid size-16 place-items-center rounded-full bg-lime text-lime-ink"
            >
              <CheckCircle2 size={30} strokeWidth={1.8} />
            </motion.div>
            <h2 className="font-display text-2xl text-ink">Record saved</h2>
            <p className="mx-auto mt-2 max-w-sm text-[14px] text-muted">
              {inr(saved.inr)} → {eur(saved.eur)} is now <span className="text-warn">in progress</span>. Mark it
              received from Transactions once the USDT is sold.
            </p>
            <div className="mt-7 flex justify-center gap-2">
              <button
                type="button"
                className={buttonClass("outline")}
                onClick={() => {
                  setSaved(null);
                  setFormKey((k) => k + 1);
                }}
              >
                Add another
              </button>
              <Link href="/transactions" className={buttonClass("ink")}>
                View transactions <ArrowRight size={16} />
              </Link>
            </div>
          </Card>
        </motion.div>
      ) : (
        <motion.div key={`form-${formKey}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
          <Form accounts={accounts} today={today} onSaved={setSaved} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Form({ accounts, today, onSaved }) {
  const [accountId, setAccountId] = useState(String(accounts[0].id));
  const [remitDate, setRemitDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState("");
  const [tdsChoice, setTdsChoice] = useState(null); // null = follow the limit hint
  const [tds, setTds] = useState("");
  const [eurOverride, setEurOverride] = useState(null);
  const [notes, setNotes] = useState("");

  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await createRecord(prev, fd);
    if (res?.ok) toast.success("Record saved");
    else if (res?.message) toast.error(res.message);
    if (res?.ok) onSaved({ inr: num(fd.get("inr_amount")), eur: num(fd.get("eur_received")) });
    return res;
  }, null);
  const errors = state?.errors ?? {};

  const account = accounts.find((a) => String(a.id) === accountId);
  const inrAmount = num(amount);
  const sameFy = financialYear(remitDate || today) === financialYear(today);
  const remaining = sameFy ? account.usage.remaining : account.usage.limit;
  const crossesLimit = inrAmount > 0 && inrAmount > remaining;
  const tdsOn = tdsChoice ?? (crossesLimit ? "yes" : "no");
  const tdsAmount = tdsOn === "yes" ? num(tds) : 0;
  const computedEur = eurFromInr(inrAmount, rate, tdsAmount);
  const eurValue = eurOverride ?? (computedEur ? String(computedEur) : "");
  const projected = {
    ...account.usage,
    used: (sameFy ? account.usage.used : 0) + inrAmount,
  };
  projected.pct = Math.min(100, (projected.used / projected.limit) * 100);
  projected.remaining = Math.max(0, projected.limit - projected.used);
  projected.exhausted = projected.used >= projected.limit;

  const step1 = Boolean(accountId && remitDate);
  const step2 = inrAmount > 0 && num(rate) > 0;
  const step3 = tdsOn === "no" || num(tds) > 0;

  return (
    <form action={action} className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]" noValidate>
      <Card className="p-6 sm:p-7">
        <div className="flex flex-col gap-8">
          <Step n={1} title="Account and date" done={step1}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Remittance account" htmlFor="account_id" error={errors.account_id}>
                <Select
                  id="account_id"
                  name="account_id"
                  value={accountId}
                  onChange={setAccountId}
                  aria-label="Remittance account"
                  options={accounts.map((a) => ({
                    value: String(a.id),
                    label: `${a.holder_name} · ${a.platform}`,
                    description: a.usage.exhausted
                      ? "Free limit exhausted, TDS applies"
                      : `${inrCompact(a.usage.remaining)} of ${inrCompact(a.usage.limit)} free left`,
                    leading: (
                      <span className="grid size-7 place-items-center rounded-full bg-surface-3 font-display text-[11px] text-ink">
                        {initials(a.holder_name)}
                      </span>
                    ),
                    trailing: a.usage.exhausted ? <Badge tone="bad">Used</Badge> : null,
                  }))}
                />
              </Field>
              <Field label="Remittance date" htmlFor="remit_date" error={errors.remit_date}>
                <DatePicker
                  id="remit_date"
                  name="remit_date"
                  value={remitDate}
                  onChange={setRemitDate}
                  max={today}
                  today={today}
                />
              </Field>
            </div>
          </Step>

          <Step n={2} title="What you sent" done={step2}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="INR remitted (principal)" htmlFor="inr_amount" error={errors.inr_amount}>
                <Input
                  id="inr_amount"
                  name="inr_amount"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="2,00,000"
                  prefix="₹"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  aria-invalid={Boolean(errors.inr_amount) || undefined}
                />
              </Field>
              <Field label="EUR → INR rate" htmlFor="eur_inr_rate" error={errors.eur_inr_rate} hint="₹ for 1 EUR">
                <Input
                  id="eur_inr_rate"
                  name="eur_inr_rate"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="100.25"
                  prefix="₹"
                  suffix="per EUR"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  aria-invalid={Boolean(errors.eur_inr_rate) || undefined}
                />
              </Field>
            </div>
          </Step>

          <Step n={3} title="Is TDS applied?" done={step2 && step3}>
            <AnimatePresence initial={false}>
              {crossesLimit ? (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex gap-2.5 rounded-xl bg-warn-bg px-3.5 py-3 text-[13px] text-warn">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <span>
                      This goes {inrCompact(inrAmount - remaining)} past the free limit left on {account.holder_name} ·{" "}
                      {account.platform} ({inrCompact(remaining)} left), so TDS likely applies.
                    </span>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
            <Segmented
              name="tds_applied"
              value={tdsOn}
              onChange={(v) => {
                setTdsChoice(v);
                setEurOverride(null);
              }}
              options={[
                { value: "no", label: "No" },
                { value: "yes", label: "Yes, TDS deducted" },
              ]}
              className="self-start"
            />
            <Reveal show={tdsOn === "yes"}>
              <Field
                label="TDS amount"
                htmlFor="tds_amount"
                error={errors.tds_amount}
                hint="Deducted from the principal, so less EUR is credited."
              >
                <Input
                  id="tds_amount"
                  name="tds_amount"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="20,000"
                  prefix="₹"
                  value={tds}
                  onChange={(e) => {
                    setTds(e.target.value);
                    setEurOverride(null);
                  }}
                  aria-invalid={Boolean(errors.tds_amount) || undefined}
                />
              </Field>
            </Reveal>
          </Step>

          <Step n={4} title="EUR received" done={num(eurValue) > 0}>
            <Field
              label="EUR credited"
              htmlFor="eur_received"
              hint={
                computedEur
                  ? `Calculated as (₹${number(inrAmount)}${tdsAmount ? ` − ₹${number(tdsAmount)} TDS` : ""}) ÷ ${number(rate)}. Change it if the platform credited a different amount.`
                  : "Fills in from the amount and rate"
              }
              aside={
                eurOverride !== null ? (
                  <button
                    type="button"
                    onClick={() => setEurOverride(null)}
                    className="inline-flex items-center gap-1 text-[12px] text-muted hover:text-ink"
                  >
                    <RotateCcw size={12} /> Use calculated
                  </button>
                ) : null
              }
            >
              <Input
                id="eur_received"
                name="eur_received"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                prefix="€"
                value={eurValue}
                onChange={(e) => setEurOverride(e.target.value)}
              />
            </Field>
            <Field label="Notes (optional)" htmlFor="notes">
              <textarea
                id="notes"
                name="notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reference number, bank, anything worth remembering"
                className={cn(inputClass, "h-auto resize-none py-2.5")}
              />
            </Field>
          </Step>
        </div>
      </Card>

      {/* Live preview */}
      <div className="xl:sticky xl:top-[96px] xl:self-start">
        <Card className="overflow-hidden p-0">
          <div className="bg-[#0d0d0d] p-6 text-white">
            <div className="flex items-center justify-between">
              <p className="text-[12px] uppercase tracking-[0.12em] text-white/50">Live preview</p>
              <Badge tone="warn">Will be in progress</Badge>
            </div>
            <div className="mt-5 flex flex-col gap-1">
              <PreviewRow icon={IndianRupee} label="You remit" value={inrAmount ? inr(inrAmount) : "₹0"} />
              <AnimatePresence initial={false}>
                {tdsAmount > 0 ? (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <PreviewRow icon={ShieldCheck} label="TDS kept" value={`− ${inr(tdsAmount)}`} muted />
                  </motion.div>
                ) : null}
              </AnimatePresence>
              <div className="flex justify-center py-1 text-white/30" aria-hidden>
                <ArrowDown size={16} />
              </div>
              <PreviewRow icon={Euro} label="You receive" value={eur(num(eurValue))} big />
              {num(rate) > 0 ? (
                <p className="text-right text-[12px] text-white/40 tabular">at ₹{number(rate)} per EUR</p>
              ) : null}
            </div>
          </div>
          <div className="p-6">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[13px] text-ink-soft">
                Free limit · {account.holder_name} on {account.platform}
              </p>
              {projected.exhausted ? <Badge tone="bad">Exhausted</Badge> : null}
            </div>
            <LimitMeter usage={projected} />
            <p className="mt-3 text-[12px] text-muted">
              {sameFy ? "Includes this remittance." : "This date is in a different financial year."} The ₹10L LRS limit
              resets every April.
            </p>
            {state?.message ? <p className="mt-3 text-[13px] text-bad">{state.message}</p> : null}
            <button type="submit" disabled={pending} className={buttonClass("primary", "lg", "mt-6 w-full")}>
              {pending ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
              Save record
            </button>
          </div>
        </Card>
      </div>
    </form>
  );
}

function PreviewRow({ icon: Icon, label, value, muted, big }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="flex items-center gap-2.5 text-[13px] text-white/60">
        <span className={cn("grid size-7 place-items-center rounded-lg", muted ? "bg-white/10" : "bg-lime text-lime-ink")}>
          <Icon size={14} strokeWidth={2} />
        </span>
        {label}
      </span>
      <motion.span
        key={value}
        initial={{ opacity: 0.4, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn("tabular", big ? "font-display text-[26px] text-lime" : muted ? "text-white/60" : "text-white")}
      >
        {value}
      </motion.span>
    </div>
  );
}
