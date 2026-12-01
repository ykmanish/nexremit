"use client";

import toast from "react-hot-toast";
import { useActionState, useState, useTransition } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  CircleCheckBig,
  Euro,
  IndianRupee,
  Loader2,
  ReceiptText,
  RotateCcw,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { completeRecord, deleteRecord, markTdsOnly, recordProfit, reopenRecord } from "@/app/actions/records";
import { Menu, MenuItem, MenuLabel } from "@/components/popover";
import { inrFromUsdt, num, round, usdtFromEur } from "@/lib/calc";
import { date, eur, inr, number, pct, signedInr, signedRate, usdt as fmtUsdt } from "@/lib/format";
import { Badge, Button, Delta, Field, Input, StatusBadge, buttonClass, cn } from "@/components/ui";
import { Modal } from "@/components/motion";
import { DatePicker } from "@/components/date-picker";
import { CompositionDonut } from "@/components/charts";

function TetherIcon({ size = 18 }) {
  return (
    <span className="font-display leading-none" style={{ fontSize: size }}>
      ₮
    </span>
  );
}

/* ───────── INR → EUR → USDT → INR pipeline ───────── */

export function FlowPipeline({ tx }) {
  const c = tx.calc;
  const steps = [
    {
      icon: IndianRupee,
      label: "Remitted",
      value: inr(c.principal),
      sub: c.tds ? `TDS ${inr(c.tds)}` : "No TDS",
      done: true,
    },
    {
      icon: Euro,
      label: "EUR received",
      value: eur(c.eur),
      sub: `@ ₹${number(tx.eur_inr_rate)} / EUR`,
      done: true,
    },
    {
      icon: TetherIcon,
      label: "USDT bought",
      value: c.profitOnly ? "Skipped" : c.completed ? fmtUsdt(c.usdt) : c.tdsMarked ? "No data" : "Pending",
      sub: c.profitOnly
        ? "Profit recorded directly"
        : c.completed
          ? `@ €${number(tx.usdt_price_eur, 4)} / USDT`
          : c.tdsMarked
            ? "Not recorded"
            : "Awaiting receipt",
      done: c.completed && !c.profitOnly,
    },
    {
      icon: IndianRupee,
      label: "INR received",
      value: c.completed ? inr(c.finalInr) : c.tdsMarked ? "No data" : "Pending",
      sub: c.profitOnly
        ? `${signedInr(c.profit)} profit`
        : c.completed
          ? `@ ₹${number(tx.usdt_sell_inr)} / USDT`
          : c.tdsMarked
            ? "Not recorded"
            : "Awaiting sale",
      done: c.completed,
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] md:items-stretch">
      {steps.map((s, i) => {
        const Icon = s.icon;
        return (
          <div key={s.label} className="contents">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className={cn(
                "rounded-2xl border p-3",
                s.done ? "border-line bg-surface-2" : "border-dashed border-line-strong bg-transparent",
              )}
            >
              <div
                className={cn(
                  "mb-2 grid size-8 place-items-center rounded-lg",
                  s.done ? "bg-lime text-lime-ink" : "bg-surface-3 text-muted",
                )}
              >
                <Icon size={16} strokeWidth={1.9} />
              </div>
              <p className="text-[11px] uppercase tracking-[0.08em] text-muted">{s.label}</p>
              <p className={cn("mt-0.5 text-[15px] tabular", s.done ? "text-ink" : "text-muted")}>{s.value}</p>
              <p className="mt-0.5 text-[11px] text-muted tabular">{s.sub}</p>
            </motion.div>
            {i < steps.length - 1 ? (
              <div className="hidden items-center justify-center text-muted md:flex" aria-hidden>
                <ArrowRight size={16} />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function Metric({ label, value, tone, sub }) {
  return (
    <div className="rounded-xl bg-surface-2 px-3.5 py-3">
      <p className="text-[12px] text-muted">{label}</p>
      <p
        className={cn(
          "mt-0.5 text-[16px] tabular",
          tone === "good" ? "text-good" : tone === "bad" ? "text-bad" : "text-ink",
        )}
      >
        {value}
      </p>
      {sub ? <p className="text-[11px] text-muted">{sub}</p> : null}
    </div>
  );
}

/* ───────── Close without sale data: Record profit or Mark TDS ───────── */

/**
 * One dropdown instead of two buttons. "Record profit" opens a short form for
 * the profit you made, without the USDT buy and sell details. "Mark TDS only"
 * closes the record in one click (principal + TDS kept, no profit).
 */
export function CloseMenu({ tx, size = "sm", className, onMarked, onProfit, label = "Close" }) {
  const [pending, startTransition] = useTransition();
  return (
    <Menu
      label="Close record"
      placement="bottom-end"
      className="w-[280px]"
      trigger={({ onClick, ...props }) => (
        <button
          {...props}
          disabled={pending}
          onClick={(e) => {
            e.stopPropagation();
            onClick(e);
          }}
          className={buttonClass("outline", size, cn("group", className))}
        >
          {pending ? <Loader2 size={14} className="animate-spin" /> : <CircleCheckBig size={14} />}
          {label}
          <ChevronDown size={14} className="text-muted transition-transform duration-200 group-aria-expanded:rotate-180" />
        </button>
      )}
    >
      <MenuLabel>No sale details?</MenuLabel>
      <MenuItem icon={TrendingUp} onSelect={() => onProfit?.(tx)} className="items-start [&>svg]:mt-0.5">
        <span className="block text-ink">Record profit</span>
        <span className="block whitespace-normal text-[12px] text-muted">Enter the profit you made, skip the USDT rates</span>
      </MenuItem>
      <MenuItem
        icon={ReceiptText}
        className="items-start [&>svg]:mt-0.5"
        onSelect={() =>
          startTransition(async () => {
            const res = await markTdsOnly(tx.id);
            if (res?.ok) {
              toast.success("Marked as TDS only");
              onMarked?.(tx);
            } else toast.error(res?.message ?? "Couldn't mark it.");
          })
        }
      >
        <span className="block text-ink">Mark TDS only</span>
        <span className="block whitespace-normal text-[12px] text-muted">
          Keeps principal and {tx.calc.tds ? `TDS of ${inr(tx.calc.tds)}` : "no TDS"}, no profit
        </span>
      </MenuItem>
    </Menu>
  );
}

/* ───────── Record profit ───────── */

export function ProfitDialog({ tx, today, open, onClose }) {
  const [profit, setProfit] = useState("");
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await recordProfit(prev, fd);
    if (res?.ok) {
      toast.success("Profit recorded");
      onClose?.();
    } else if (res?.message) toast.error(res.message);
    return res;
  }, null);
  const errors = state?.errors ?? {};
  if (!tx) return null;
  const c = tx.calc;
  const p = num(profit);
  const ready = profit.trim() !== "" && c.principal + p > 0;
  const finalInr = c.principal + p;
  const roi = c.principal ? (p / c.principal) * 100 : 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="Record profit"
      description={`${tx.holder_name} · ${tx.platform} — ${inr(c.principal)} remitted on ${date(tx.remit_date)}`}
    >
      <form action={action} className="flex flex-col gap-5">
        <input type="hidden" name="id" value={tx.id} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Profit made" htmlFor="profit" error={errors.profit} hint="After all fees. Use − for a loss.">
            <Input
              id="profit"
              name="profit"
              inputMode="decimal"
              autoComplete="off"
              placeholder="12,500"
              prefix="₹"
              value={profit}
              onChange={(e) => setProfit(e.target.value)}
              aria-invalid={Boolean(errors.profit) || undefined}
              autoFocus
            />
          </Field>
          <Field label="Received on" htmlFor="profit_received_date" error={errors.received_date}>
            <DatePicker
              id="profit_received_date"
              name="received_date"
              defaultValue={today}
              min={tx.remit_date}
              max={today}
              today={today}
            />
          </Field>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Metric label="Principal" value={inr(c.principal)} sub={c.tds ? `TDS ${inr(c.tds)}` : "No TDS"} />
          <Metric label="Final INR" value={ready ? inr(finalInr) : "—"} />
          <Metric label="ROI" value={ready ? pct(roi) : "—"} tone={!ready ? undefined : p >= 0 ? "good" : "bad"} />
        </div>

        {state?.message ? <p className="text-[13px] text-bad">{state.message}</p> : null}
        <button type="submit" disabled={pending || !ready} className={buttonClass("ink", "lg", "w-full")}>
          {pending ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
          Save profit
        </button>
      </form>
    </Modal>
  );
}

/* ───────── Mark received ───────── */

export function ReceiveDialog({ tx, today, open, onClose, onDone }) {
  const [price, setPrice] = useState("");
  const [usdtOverride, setUsdtOverride] = useState(null);
  const [sell, setSell] = useState("");
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await completeRecord(prev, fd);
    if (res?.ok) {
      toast.success("Marked received");
      (onDone ?? onClose)?.();
    } else if (res?.message) toast.error(res.message);
    return res;
  }, null);
  const errors = state?.errors ?? {};

  if (!tx) return null;
  const c = tx.calc;
  const computedUsdt = usdtFromEur(c.eur, price);
  const usdtValue = usdtOverride ?? (computedUsdt ? String(computedUsdt) : "");
  const finalInr = inrFromUsdt(usdtValue, sell);
  const profit = finalInr ? finalInr - c.principal : 0;
  const roi = finalInr && c.principal ? (profit / c.principal) * 100 : 0;
  const ready = finalInr > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Mark as received"
      description={`${tx.holder_name} · ${tx.platform} — ${eur(c.eur)} from ${inr(c.principal)} remitted on ${date(tx.remit_date)}`}
    >
      <form action={action} className="grid gap-6 md:grid-cols-[1fr_300px]">
        <input type="hidden" name="id" value={tx.id} />
        <div className="flex flex-col gap-4">
          <Field
            label="USDT buy price"
            htmlFor="usdt_price_eur"
            error={errors.usdt_price_eur}
            hint="How many EUR you paid for 1 USDT"
          >
            <Input
              id="usdt_price_eur"
              name="usdt_price_eur"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.8650"
              prefix="€"
              suffix="per USDT"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              aria-invalid={Boolean(errors.usdt_price_eur) || undefined}
              autoFocus
            />
          </Field>

          <Field
            label="Total USDT received"
            htmlFor="usdt_received"
            error={errors.usdt_received}
            hint={computedUsdt ? `Calculated: ${number(computedUsdt, 4)} USDT. Edit it if fees changed the amount.` : "Fills in once you enter the buy price"}
            aside={
              usdtOverride !== null ? (
                <button
                  type="button"
                  onClick={() => setUsdtOverride(null)}
                  className="inline-flex items-center gap-1 text-[12px] text-muted hover:text-ink"
                >
                  <RotateCcw size={12} /> Use calculated
                </button>
              ) : null
            }
          >
            <Input
              id="usdt_received"
              name="usdt_received"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              suffix="USDT"
              value={usdtValue}
              onChange={(e) => setUsdtOverride(e.target.value)}
            />
          </Field>

          <Field label="USDT sell price" htmlFor="usdt_sell_inr" error={errors.usdt_sell_inr} hint="INR you got for 1 USDT">
            <Input
              id="usdt_sell_inr"
              name="usdt_sell_inr"
              inputMode="decimal"
              autoComplete="off"
              placeholder="95.20"
              prefix="₹"
              suffix="per USDT"
              value={sell}
              onChange={(e) => setSell(e.target.value)}
              aria-invalid={Boolean(errors.usdt_sell_inr) || undefined}
            />
          </Field>

          <Field label="Received on" htmlFor="received_date" error={errors.received_date}>
            <DatePicker
              id="received_date"
              name="received_date"
              defaultValue={today}
              min={tx.remit_date}
              max={today}
              today={today}
            />
          </Field>

          {state?.message ? <p className="text-[13px] text-bad">{state.message}</p> : null}
        </div>

        <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface-2 p-4">
          <p className="text-[12px] uppercase tracking-[0.1em] text-muted">Result</p>
          <div>
            <p className="text-[12px] text-muted">Final INR received</p>
            <p className="font-display text-[30px] leading-tight text-ink tabular">{ready ? inr(finalInr) : "—"}</p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[13px]">
            <div>
              <p className="text-muted">Principal</p>
              <p className="tabular text-ink">{inr(c.principal)}</p>
            </div>
            <div>
              <p className="text-muted">TDS paid</p>
              <p className="tabular text-ink">{inr(c.tds)}</p>
            </div>
            <div>
              <p className="text-muted">Profit</p>
              <p className={cn("tabular", !ready ? "text-muted" : profit >= 0 ? "text-good" : "text-bad")}>
                {ready ? signedInr(profit) : "—"}
              </p>
            </div>
            <div>
              <p className="text-muted">ROI</p>
              <p className="tabular text-ink">{ready ? pct(roi) : "—"}</p>
            </div>
          </div>
          {ready ? (
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
              <CompositionDonut
                netPrincipal={c.netPrincipal}
                tds={c.tds}
                profit={round(profit)}
                size={150}
              />
            </motion.div>
          ) : null}
          <button type="submit" disabled={pending || !ready} className={buttonClass("primary", "lg", "mt-auto w-full")}>
            {pending ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
            Save as received
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ───────── Record detail ───────── */

export function RecordDetail({ tx, open, onClose, onReceive, onProfit }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  if (!tx) return null;
  const c = tx.calc;

  const close = () => {
    setConfirming(false);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title={`${tx.holder_name} · ${tx.platform}`}
      description={`Remitted ${date(tx.remit_date)}${tx.received_date ? ` · Received ${date(tx.received_date)}` : ""}`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          {confirming ? (
            <div className="flex items-center gap-2">
              <span className="text-[13px] text-ink-soft">Delete this record for good?</span>
              <Button
                variant="danger"
                size="sm"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    await deleteRecord(tx.id);
                    toast.success("Record deleted");
                    close();
                  })
                }
              >
                {pending ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Delete
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="sm" className="text-bad hover:bg-bad-bg hover:text-bad" onClick={() => setConfirming(true)}>
              <Trash2 size={14} /> Delete
            </Button>
          )}
          <div className="flex flex-wrap gap-2">
            {c.pending ? (
              <>
                <CloseMenu tx={tx} onProfit={onProfit} />
                <Button variant="primary" size="sm" onClick={() => onReceive(tx)}>
                  <CalendarCheck size={14} /> Mark received
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      await reopenRecord(tx.id);
                      toast.success("Moved back to in progress");
                      // A TDS-marked record stays open here so you can see it's back in progress.
                      if (c.completed) close();
                    })
                  }
                >
                  <RotateCcw size={14} /> Move back to in progress
                </Button>
                {c.tdsMarked ? (
                  <>
                    <Button variant="outline" size="sm" onClick={() => onProfit(tx)}>
                      <TrendingUp size={14} /> Record profit
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => onReceive(tx)}>
                      <CalendarCheck size={14} /> Add sale details
                    </Button>
                  </>
                ) : null}
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={tx.status} />
          {c.tds ? <Badge tone="info">TDS applied</Badge> : <Badge>Within free limit</Badge>}
          {c.completed ? <Delta value={c.roi}>{pct(c.roi)} ROI</Delta> : null}
        </div>

        <FlowPipeline tx={tx} />

        {c.completed ? (
          <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
            <div className="grid grid-cols-2 content-start gap-2">
              <Metric label="Principal remitted" value={inr(c.principal)} />
              <Metric label="TDS paid" value={inr(c.tds)} />
              <Metric label="Final received" value={inr(c.finalInr)} />
              <Metric label="Effective profit" value={signedInr(c.profit)} tone={c.profit >= 0 ? "good" : "bad"} sub={pct(c.roi)} />
              <Metric
                label="Profit if TDS reclaimed"
                value={signedInr(c.profitExTds)}
                sub="TDS can be claimed in your ITR"
              />
              {c.profitOnly ? (
                <Metric label="Spread per USDT" value="—" sub="Profit was recorded directly" />
              ) : (
                <Metric
                  label="Spread per USDT"
                  value={signedRate(c.sellPerUsdt - c.costPerUsdt)}
                  tone={c.sellPerUsdt - c.costPerUsdt >= 0 ? "good" : "bad"}
                  sub={`Cost ₹${number(c.costPerUsdt)} → Sell ₹${number(c.sellPerUsdt)}`}
                />
              )}
            </div>
            <div className="rounded-2xl border border-line p-4">
              <p className="mb-3 text-[13px] text-ink-soft">Where the final INR came from</p>
              <CompositionDonut netPrincipal={c.netPrincipal} tds={c.tds} profit={c.profit} size={170} />
            </div>
          </div>
        ) : c.tdsMarked ? (
          <div className="rounded-2xl border border-dashed border-line-strong p-5 text-center">
            <p className="text-[14px] text-ink">Closed without sale data</p>
            <p className="mt-1 text-[13px] text-muted">
              Principal {inr(c.principal)} and TDS {inr(c.tds)} are recorded. There&apos;s no profit for this record
              until you record it or add the USDT buy and sell details.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line-strong p-5 text-center">
            <p className="text-[14px] text-ink">Waiting for {eur(c.eur)} to land</p>
            <p className="mt-1 text-[13px] text-muted">
              When it arrives, mark it received and add the USDT buy and sell prices to see your profit.
              No sale data? Use Close → “Record profit” or “Mark TDS only”.
            </p>
          </div>
        )}

        {tx.notes ? (
          <div>
            <p className="mb-1 text-[12px] text-muted">Notes</p>
            <p className="text-[14px] text-ink-soft">{tx.notes}</p>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

/** Opens detail and receive dialogs for a list of records. */
export function useRecordDialogs() {
  // Keep the last record around after closing so the exit animation has content.
  const [detail, setDetail] = useState({ tx: null, open: false });
  const [receive, setReceive] = useState({ tx: null, open: false, n: 0 });
  const [profit, setProfit] = useState({ tx: null, open: false, n: 0 });
  return {
    detail,
    receive,
    profit,
    openProfit: (tx) => {
      setDetail((d) => ({ ...d, open: false }));
      setProfit((r) => ({ tx, open: true, n: r.n + 1 }));
    },
    closeProfit: () => setProfit((r) => ({ ...r, open: false })),
    openDetail: (tx) => setDetail({ tx, open: true }),
    openReceive: (tx) => {
      setDetail((d) => ({ ...d, open: false }));
      setReceive((r) => ({ tx, open: true, n: r.n + 1 }));
    },
    closeDetail: () => setDetail((d) => ({ ...d, open: false })),
    closeReceive: () => setReceive((r) => ({ ...r, open: false })),
  };
}

export function RecordDialogs({ dialogs, rows, today }) {
  // Look rows up by id so the dialogs show fresh data after a refresh.
  const fresh = (tx) => (tx ? rows.find((r) => r.id === tx.id) ?? tx : null);
  return (
    <>
      <RecordDetail
        tx={fresh(dialogs.detail.tx)}
        open={dialogs.detail.open}
        onClose={dialogs.closeDetail}
        onReceive={dialogs.openReceive}
        onProfit={dialogs.openProfit}
      />
      <ProfitDialog
        key={`p${dialogs.profit.n}`}
        tx={fresh(dialogs.profit.tx)}
        today={today}
        open={dialogs.profit.open}
        onClose={dialogs.closeProfit}
      />
      <ReceiveDialog
        key={dialogs.receive.n}
        tx={fresh(dialogs.receive.tx)}
        today={today}
        open={dialogs.receive.open}
        onClose={dialogs.closeReceive}
      />
    </>
  );
}
