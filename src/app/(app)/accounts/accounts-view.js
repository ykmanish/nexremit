"use client";

import toast from "react-hot-toast";
import { useActionState, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, CircleCheck, Landmark, Loader2, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { deleteAccount, saveAccount, setLimitExhausted } from "@/app/actions/records";
import { DEFAULT_FREE_LIMIT } from "@/lib/calc";
import { inr, inrCompact, initials, signedInr } from "@/lib/format";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, StatPill, StatStrip, buttonClass, cn } from "@/components/ui";
import { useShellAction } from "@/components/app-shell";
import { Modal, Reveal, Segmented } from "@/components/motion";
import { LimitMeter } from "@/components/charts";
import { Combobox } from "@/components/combobox";

const PLATFORMS = ["Wise", "Skrill", "Revolut", "Niyo Global", "BookMyForex", "Western Union", "HDFC Bank", "ICICI Bank"];

function AccountForm({ account, holders, onDone }) {
  const [exhausted, setExhausted] = useState(account?.limit_exhausted ? "yes" : "no");
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await saveAccount(prev, fd);
    if (res?.ok) {
      toast.success(account?.id ? "Account updated" : "Account added");
      onDone();
    } else if (res?.message) toast.error(res.message);
    return res;
  }, null);
  const errors = state?.errors ?? {};

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {account?.id ? <input type="hidden" name="id" value={account.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Account holder" htmlFor="holder_name" error={errors.holder_name} hint="The person remitting, e.g. Mayur">
          <Combobox
            id="holder_name"
            name="holder_name"
            placeholder="Mayur"
            defaultValue={account?.holder_name}
            options={holders}
            hint="Existing holders"
            invalid={Boolean(errors.holder_name)}
            autoFocus
          />
        </Field>
        <Field label="Remittance platform" htmlFor="platform" error={errors.platform}>
          <Combobox
            id="platform"
            name="platform"
            placeholder="Wise"
            defaultValue={account?.platform}
            options={PLATFORMS}
            hint="Popular platforms"
            invalid={Boolean(errors.platform)}
          />
        </Field>
      </div>

      <Field label="Free limit this financial year" htmlFor="free_limit" error={errors.free_limit} hint="₹10,00,000 under LRS before TDS kicks in">
        <Input
          id="free_limit"
          name="free_limit"
          inputMode="decimal"
          prefix="₹"
          defaultValue={account?.free_limit ?? DEFAULT_FREE_LIMIT}
        />
      </Field>

      <div className="rounded-2xl border border-line bg-surface-2 p-4">
        <p className="mb-3 text-[14px] text-ink">Is the ₹10 lakh limit already exhausted?</p>
        <Segmented
          name="limit_exhausted"
          value={exhausted}
          onChange={setExhausted}
          options={[
            { value: "no", label: "No" },
            { value: "yes", label: "Yes, exhausted" },
          ]}
        />
        <Reveal show={exhausted === "no"} className="pt-4">
          <Field
            label="Already used this FY (outside this app)"
            htmlFor="opening_used"
            error={errors.opening_used}
            hint="Leave at 0 if every remittance this year will be logged here."
          >
            <Input
              id="opening_used"
              name="opening_used"
              inputMode="decimal"
              prefix="₹"
              defaultValue={account && !account.limit_exhausted ? account.opening_used : 0}
            />
          </Field>
        </Reveal>
        <Reveal show={exhausted === "yes"} className="pt-3">
          <p className="flex items-center gap-2 text-[13px] text-bad">
            <Ban size={14} /> New remittances on this account will be flagged for TDS.
          </p>
        </Reveal>
      </div>

      {state?.message ? <p className="text-[13px] text-bad">{state.message}</p> : null}

      <button type="submit" disabled={pending} className={buttonClass("ink", "lg", "mt-1 w-full")}>
        {pending ? <Loader2 size={18} className="animate-spin" /> : null}
        {account?.id ? "Save changes" : "Add account"}
      </button>
    </form>
  );
}

function AccountCard({ account, onEdit, index }) {
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const u = account.usage;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0, transition: { delay: index * 0.05 } }}
      exit={{ opacity: 0, scale: 0.96 }}
      className="group flex flex-col rounded-[20px] border border-line bg-surface p-5 transition-colors hover:border-line-strong"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-surface-3 text-ink">
            <Landmark size={18} strokeWidth={1.8} />
          </div>
          <div>
            <p className="text-[15px] text-ink">{account.platform}</p>
            <p className="text-[12px] text-muted">{account.holder_name}</p>
          </div>
        </div>
        {u.exhausted ? (
          <Badge tone="bad" icon={Ban}>
            Exhausted
          </Badge>
        ) : u.pct >= 80 ? (
          <Badge tone="warn">Almost used</Badge>
        ) : (
          <Badge tone="good" icon={CircleCheck}>
            Available
          </Badge>
        )}
      </div>

      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-display text-[24px] text-ink tabular">
          {inrCompact(u.used)}
          <span className="ml-1.5 font-sans text-[13px] text-muted">of {inrCompact(u.limit)}</span>
        </span>
        <span className="text-[13px] text-muted tabular">{u.pct.toFixed(0)}% used</span>
      </div>
      <LimitMeter usage={u} compact />
      <p className="mt-2 text-[12px] text-muted tabular">
        {u.exhausted
          ? "Limit exhausted, TDS applies to new remittances"
          : `${inr(u.remaining)} left before TDS`}
        {u.opening > 0 && !account.limit_exhausted ? ` · ${inrCompact(u.opening)} used outside the app` : ""}
      </p>

      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-[12px]">
        <div>
          <dt className="text-muted">Records</dt>
          <dd className="mt-0.5 text-[14px] text-ink tabular">{account.txCount}</dd>
        </div>
        <div>
          <dt className="text-muted">Profit</dt>
          <dd className={cn("mt-0.5 text-[14px] tabular", account.profit >= 0 ? "text-good" : "text-bad")}>
            {signedInr(account.profit)}
          </dd>
        </div>
        <div>
          <dt className="text-muted">TDS paid</dt>
          <dd className="mt-0.5 text-[14px] text-ink tabular">{inr(account.tds)}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await setLimitExhausted(account.id, !account.limit_exhausted);
              toast.success(account.limit_exhausted ? "Limit available again" : "Marked as exhausted");
            })
          }
        >
          {pending ? <Loader2 size={14} className="animate-spin" /> : account.limit_exhausted ? <CircleCheck size={14} /> : <Ban size={14} />}
          {account.limit_exhausted ? "Unmark exhausted" : "Mark exhausted"}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onEdit(account)} aria-label={`Edit ${account.platform}`}>
          <Pencil size={14} /> Edit
        </Button>
        {confirm ? (
          <span className="ml-auto flex items-center gap-1">
            <Button
              variant="danger"
              size="sm"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await deleteAccount(account.id);
                  if (!res.ok) {
                    setError(res.message);
                    toast.error(res.message);
                  } else toast.success(`${account.platform} account deleted`);
                  setConfirm(false);
                })
              }
            >
              Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
          </span>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto text-muted hover:bg-bad-bg hover:text-bad"
            onClick={() => {
              setError("");
              setConfirm(true);
            }}
            aria-label={`Delete ${account.platform}`}
          >
            <Trash2 size={14} />
          </Button>
        )}
      </div>
      {error ? <p className="mt-2 text-[12px] text-bad">{error}</p> : null}
    </motion.div>
  );
}

export function AccountsView({ accounts, fy }) {
  const [modal, setModal] = useState({ open: false, account: null, n: 0 });
  const holders = [...new Set(accounts.map((a) => a.holder_name))];
  const groups = holders.map((h) => {
    const list = accounts.filter((a) => a.holder_name === h);
    return {
      holder: h,
      accounts: list,
      used: list.reduce((s, a) => s + a.usage.used, 0),
      profit: list.reduce((s, a) => s + a.profit, 0),
    };
  });

  const open = (account = null) => setModal((m) => ({ open: true, account, n: m.n + 1 }));
  const close = () => setModal((m) => ({ ...m, open: false }));
  // The navbar's "Add account" button opens this page's dialog.
  useShellAction("add-account", open);

  const sum = (key) => accounts.reduce((s, a) => s + a.usage[key], 0);
  const exhausted = accounts.filter((a) => a.usage.exhausted).length;

  return (
    <div className="flex flex-col gap-4">
      {!accounts.length ? (
        <Card>
          <EmptyState
            icon={UserRound}
            title="No accounts yet"
            body="Add each person and remittance platform you use — for example Mayur on Wise — to track their ₹10 lakh limit."
            action={
              <button type="button" onClick={() => open()} className={buttonClass("primary")}>
                <Plus size={16} /> Add your first account
              </button>
            }
          />
        </Card>
      ) : (
        <>
          <Card className="p-0">
            <CardHeader
              className="mb-0 px-5 pb-4 pt-5 sm:px-6"
              title={`Free limits, FY ${fy}`}
              hint="₹10 lakh per person and platform before TDS applies"
            />
            <StatStrip
              stats={[
                {
                  label: "Accounts",
                  value: accounts.length,
                  sub: `${holders.length} ${holders.length === 1 ? "person" : "people"}`,
                },
                { label: "Limit used", value: inrCompact(sum("used")), sub: `of ${inrCompact(sum("limit"))}` },
                { label: "Free left", value: inrCompact(sum("remaining")), sub: "Before TDS applies" },
                {
                  label: "Exhausted",
                  value: exhausted,
                  pill: exhausted ? <StatPill tone="warn">TDS applies</StatPill> : <StatPill tone="good">None</StatPill>,
                },
              ]}
            />
          </Card>

          {groups.map((g) => (
            <section key={g.holder} className="rounded-[24px] border border-line bg-surface-2 p-3 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center gap-3 px-1 pt-1">
                <div className="grid size-10 place-items-center rounded-full bg-ink font-display text-[13px] text-surface">
                  {initials(g.holder)}
                </div>
                <div className="mr-auto min-w-0">
                  <h2 className="font-display text-[18px] leading-tight text-ink">{g.holder}</h2>
                  <p className="text-[12px] text-muted">
                    {g.accounts.length} platform{g.accounts.length > 1 ? "s" : ""} · {inrCompact(g.used)} used this FY ·{" "}
                    <span className={cn("tabular", g.profit >= 0 ? "text-good" : "text-bad")}>
                      {signedInr(g.profit)} profit
                    </span>
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => open({ holder_name: g.holder, free_limit: DEFAULT_FREE_LIMIT, opening_used: 0 })}
                >
                  <Plus size={14} /> Platform
                </Button>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <AnimatePresence>
                  {g.accounts.map((a, i) => (
                    <AccountCard key={a.id} account={a} index={i} onEdit={open} />
                  ))}
                </AnimatePresence>
              </div>
            </section>
          ))}
        </>
      )}

      <Modal
        open={modal.open}
        onClose={close}
        title={modal.account?.id ? "Edit account" : "Add remittance account"}
        description="A person plus the platform they remit through."
      >
        <AccountForm key={modal.n} account={modal.account} holders={holders} onDone={close} />
      </Modal>
    </div>
  );
}
