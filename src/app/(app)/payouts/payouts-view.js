"use client";

import toast from "react-hot-toast";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useActionState, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  CircleDashed,
  Copy,
  Download,
  FileDown,
  HandCoins,
  Hourglass,
  KeyRound,
  Link2,
  Loader2,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Signature,
  Trash2,
  UserRound,
  UserX,
} from "lucide-react";
import { cancelSignature, deletePayout, deletePerson, emailSignLink, removeMemberLogin, requestSignature, savePayout, saveMember } from "@/app/actions/payouts";
import { date, inr, inrCompact, initials } from "@/lib/format";
import { filterPayouts, payoutKind, payoutTotals } from "@/lib/payouts";
import { downloadPdf } from "@/lib/download";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, StatPill, StatStrip, buttonClass, cn, inputClass } from "@/components/ui";
import { useShellAction } from "@/components/app-shell";
import { Modal, Reveal, Segmented } from "@/components/motion";
import { Select } from "@/components/select";
import { DatePicker } from "@/components/date-picker";

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const signLink = (token) => `${window.location.origin}/sign/${token}`;

export function useCopy() {
  const [copied, setCopied] = useState(null);
  const copy = async (text, key = "x") => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older browsers: select-and-copy fallback.
      const t = document.createElement("textarea");
      t.value = text;
      document.body.append(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1800);
  };
  return [copied, copy];
}

export function PayoutStatusBadge({ status }) {
  if (status === "signed")
    return (
      <Badge tone="good" icon={ShieldCheck}>
        Signed
      </Badge>
    );
  if (status === "awaiting")
    return (
      <Badge tone="warn" icon={Hourglass}>
        Awaiting signature
      </Badge>
    );
  return (
    <Badge tone="neutral" icon={CircleDashed}>
      Not sent
    </Badge>
  );
}

/* ───────── Payout form ───────── */

function Toggle({ on, onChange, label, sub }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cn(
        "flex flex-1 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
        on ? "border-transparent bg-lime text-lime-ink" : "border-line bg-surface-2 text-ink hover:border-line-strong",
      )}
    >
      <span
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-md border",
          on ? "border-lime-ink bg-lime-ink text-lime" : "border-line-strong bg-surface",
        )}
      >
        {on ? <Check size={13} strokeWidth={3} /> : null}
      </span>
      <span>
        <span className="block text-[15px]">{label}</span>
        <span className={cn("block text-[12px]", on ? "text-lime-ink/70" : "text-muted")}>{sub}</span>
      </span>
    </button>
  );
}

function PayoutForm({ payout, holders, today, onDone }) {
  const [holder, setHolder] = useState(payout?.holder_name ?? (holders.length === 1 ? holders[0] : ""));
  const [payDate, setPayDate] = useState(payout?.pay_date ?? today);
  const [hasEmi, setHasEmi] = useState(payout ? payout.emi_amount > 0 : true);
  const [hasProfit, setHasProfit] = useState(payout ? payout.profit_amount > 0 : false);
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await savePayout(prev, fd);
    if (res?.ok) {
      toast.success(payout?.id ? "Payout updated" : "Payout added");
      onDone();
    } else if (res?.message) toast.error(res.message);
    return res;
  }, null);
  const errors = state?.errors ?? {};

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {payout?.id ? <input type="hidden" name="id" value={payout.id} /> : null}
      <input type="hidden" name="has_emi" value={hasEmi ? "yes" : "no"} />
      <input type="hidden" name="has_profit" value={hasProfit ? "yes" : "no"} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Paid to" htmlFor="holder_name" error={errors.holder_name}>
          <Select
            id="holder_name"
            name="holder_name"
            value={holder}
            onChange={setHolder}
            placeholder="Pick a person"
            aria-label="Paid to"
            invalid={Boolean(errors.holder_name)}
            options={holders.map((h) => ({
              value: h,
              label: h,
              leading: (
                <span className="grid size-7 place-items-center rounded-full bg-surface-3 font-display text-[11px] text-ink">
                  {initials(h)}
                </span>
              ),
            }))}
          />
        </Field>
        <Field label="Payment date" htmlFor="pay_date" error={errors.pay_date}>
          <DatePicker id="pay_date" name="pay_date" value={payDate} onChange={setPayDate} today={today} invalid={Boolean(errors.pay_date)} />
        </Field>
      </div>

      <div>
        <p className="mb-2 text-[13px] text-ink-soft">What are you paying?</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Toggle on={hasEmi} onChange={setHasEmi} label="EMI" sub="Loan instalment" />
          <Toggle on={hasProfit} onChange={setHasProfit} label="Profit" sub="Their share of the profit" />
        </div>
        {errors.kind ? <p className="mt-1.5 text-[12px] text-bad">{errors.kind}</p> : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Reveal show={hasEmi}>
          <Field label="EMI amount" htmlFor="emi_amount" error={errors.emi_amount}>
            <Input
              id="emi_amount"
              name="emi_amount"
              inputMode="decimal"
              prefix="₹"
              defaultValue={payout?.emi_amount || ""}
              aria-invalid={Boolean(errors.emi_amount) || undefined}
            />
          </Field>
        </Reveal>
        <Reveal show={hasProfit}>
          <Field label="Profit amount" htmlFor="profit_amount" error={errors.profit_amount}>
            <Input
              id="profit_amount"
              name="profit_amount"
              inputMode="decimal"
              prefix="₹"
              defaultValue={payout?.profit_amount || ""}
              aria-invalid={Boolean(errors.profit_amount) || undefined}
            />
          </Field>
        </Reveal>
      </div>

      <Field label="Reference (optional)" htmlFor="reference" hint="UPI / bank reference, e.g. UTR number">
        <input id="reference" name="reference" className={inputClass} defaultValue={payout?.reference ?? ""} placeholder="UTR 4321…" />
      </Field>
      <Field label="Notes (optional)" htmlFor="notes">
        <textarea
          id="notes"
          name="notes"
          rows={2}
          defaultValue={payout?.notes ?? ""}
          className={cn(inputClass, "h-auto py-2.5")}
          placeholder="November EMI for the car loan"
        />
      </Field>

      {state?.message ? <p className="text-[13px] text-bad">{state.message}</p> : null}

      <button type="submit" disabled={pending} className={buttonClass("ink", "lg", "mt-1 w-full")}>
        {pending ? <Loader2 size={18} className="animate-spin" /> : null}
        {payout?.id ? "Save changes" : "Add payout"}
      </button>
    </form>
  );
}

/* ───────── Login for a person ───────── */

export function MemberForm({ holder, member, onDone }) {
  const [reset, setReset] = useState(false);
  const [copied, copy] = useCopy();
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await saveMember(prev, fd);
    if (res?.ok) toast.success(res.password ? (res.emailed ? `Login created and emailed to ${res.email}` : "Login created") : "Login saved");
    return res;
  }, null);
  const errors = state?.errors ?? {};

  if (state?.ok) {
    const loginUrl = `${window.location.origin}/login`;
    const message = state.password
      ? `Hi ${state.holder}, your Nexarrow Remit login:\n${loginUrl}\nEmail: ${state.email}\nOne-time password: ${state.password}\nYou'll set your own password when you first log in.`
      : null;
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-2xl bg-good-bg px-4 py-3 text-good">
          <ShieldCheck size={18} />
          <p className="text-[14px]">
            {state.password
              ? state.emailed
                ? `Login ready. We emailed it to ${state.email}.`
                : `Login ready for ${state.holder}.`
              : `Saved. ${state.holder} keeps their current password.`}
          </p>
        </div>
        {state.password ? (
          <>
            <div className="rounded-2xl border border-line bg-surface-2 p-4">
              <p className="text-[12px] text-muted">Email</p>
              <p className="text-[15px] text-ink">{state.email}</p>
              <p className="mt-3 text-[12px] text-muted">One-time password (shown only now)</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="font-display text-[22px] tracking-wider text-ink">{state.password}</code>
                <Button variant="outline" size="sm" onClick={() => copy(state.password, "pw")}>
                  {copied === "pw" ? <Check size={14} /> : <Copy size={14} />} Copy
                </Button>
              </div>
            </div>
            <p className="text-[13px] text-muted">
              They log in at <span className="text-ink">{loginUrl}</span>
              {state.mail ? ", confirm their email with a code we send, and choose their own password." : " and must choose their own password the first time."}
              {state.mail && !state.emailed ? <span className="mt-1 block text-bad">The invite email couldn&apos;t be sent, so share these details yourself.</span> : null}
            </p>
            <button type="button" onClick={() => copy(message, "msg")} className={buttonClass("primary", "lg", "w-full")}>
              {copied === "msg" ? <Check size={18} /> : <Copy size={18} />}
              {copied === "msg" ? "Copied" : "Copy login message to share"}
            </button>
          </>
        ) : null}
        <Button variant="ghost" onClick={onDone}>
          Done
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="holder_name" value={holder} />
      <input type="hidden" name="reset_password" value={reset ? "yes" : "no"} />
      <Field
        label="Their email"
        htmlFor="member_email"
        error={errors.email}
        hint="They log in with this email. Only this email can sign their payouts."
      >
        <Input
          id="member_email"
          name="email"
          type="email"
          autoComplete="off"
          defaultValue={state?.values?.email ?? member?.email ?? ""}
          placeholder="mayur@example.com"
          aria-invalid={Boolean(errors.email) || undefined}
          autoFocus
        />
      </Field>
      {errors.holder_name ? <p className="text-[12px] text-bad">{errors.holder_name}</p> : null}

      {member?.has_login ? (
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface-2 p-4">
          <input type="checkbox" checked={reset} onChange={(e) => setReset(e.target.checked)} className="mt-0.5 size-4 accent-[var(--ink)]" />
          <span>
            <span className="block text-[14px] text-ink">Reset their password</span>
            <span className="block text-[12px] text-muted">Gives a new one-time password; they set their own on next login.</span>
          </span>
        </label>
      ) : (
        <p className="rounded-2xl bg-surface-3 px-4 py-3 text-[13px] text-ink-soft">
          You&apos;ll get a one-time password to share. On first login they must set their own.
        </p>
      )}

      <button type="submit" disabled={pending} className={buttonClass("ink", "lg", "w-full")}>
        {pending ? <Loader2 size={18} className="animate-spin" /> : <KeyRound size={18} />}
        {member?.has_login ? "Save" : "Create login"}
      </button>
    </form>
  );
}

/* ───────── Signing link ───────── */

function LinkPanel({ payout, link, onClose }) {
  const [copied, copy] = useCopy();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState(link);
  const [mailState, setMailState] = useState({ sending: false, error: "" });
  const url = signLink(current.token);
  const resend = async () => {
    setMailState({ sending: true, error: "" });
    const res = await emailSignLink(payout.id);
    if (res.ok) {
      setCurrent((c) => ({ ...c, emailedAt: res.emailedAt }));
      toast.success(`Emailed to ${current.email}`);
    } else toast.error(res.message);
    setMailState({ sending: false, error: res.ok ? "" : res.message });
  };
  const message = `Hi ${payout.holder_name}, please sign the receipt for ${inr(payout.total)} (${payoutKind(payout)}, ${date(payout.pay_date)}):\n${url}\nLog in with ${current.email}.`;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-line bg-surface-2 p-4">
        <p className="text-[12px] text-muted">Signing link</p>
        <p className="mt-1 break-all text-[14px] text-ink">{url}</p>
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-muted">
          <Mail size={13} /> Only <span className="text-ink">{current.email}</span> can sign, after logging in.
        </p>
      </div>
      {current.mail ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-3 px-4 py-3 text-[13px]">
          <span className={current.emailedAt ? "text-good" : "text-ink-soft"}>
            {current.emailedAt ? `Emailed to ${current.email}` : "Not emailed yet"}
          </span>
          <Button variant="outline" size="sm" disabled={mailState.sending} onClick={resend}>
            {mailState.sending ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
            {current.emailedAt ? "Email again" : "Email link"}
          </Button>
          {mailState.error ? <p className="basis-full text-[12px] text-bad">{mailState.error}</p> : null}
        </div>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={() => copy(url, "url")} className={buttonClass("outline", "lg")}>
          {copied === "url" ? <Check size={18} /> : <Link2 size={18} />} {copied === "url" ? "Copied" : "Copy link"}
        </button>
        <button type="button" onClick={() => copy(message, "msg")} className={buttonClass("primary", "lg")}>
          {copied === "msg" ? <Check size={18} /> : <Copy size={18} />} {copied === "msg" ? "Copied" : "Copy message"}
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await requestSignature(payout.id, { renew: true });
              if (res.ok) {
                setCurrent(res);
                toast.success("New link made; the old one stopped working");
              } else toast.error(res.message);
            })
          }
        >
          {pending ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} New link (old one stops working)
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-bad hover:bg-bad-bg"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await cancelSignature(payout.id);
              toast.success("Signing request cancelled");
              onClose();
            })
          }
        >
          Cancel request
        </Button>
      </div>
    </div>
  );
}

/* ───────── Rows ───────── */

function PayoutRow({ payout: p, onEdit, onLink, onNeedLogin, index }) {
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");

  const getLink = () =>
    startTransition(async () => {
      setError("");
      const res = await requestSignature(p.id);
      if (res.ok) {
        if (p.status === "draft") toast.success(res.emailedAt ? `Sent to ${res.email} to sign` : "Signing link ready");
        onLink(p, res);
      } else if (res.needsLogin) onNeedLogin(p.holder_name, res.message);
      else {
        setError(res.message);
        toast.error(res.message);
      }
    });

  const receipt = async () => {
    setBusy(true);
    setError("");
    try {
      await downloadPdf(`/api/payouts/pdf?id=${p.id}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index, 10) * 0.03 } }}
      exit={{ opacity: 0 }}
      className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 sm:p-5 xl:flex-row xl:items-center"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 font-display text-[13px] text-ink">
          {initials(p.holder_name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[15px] text-ink">
            {p.holder_name} <span className="text-muted">· {date(p.pay_date)}</span>
          </p>
          <p className="truncate text-[12px] text-muted">
            #{p.id}
            {p.reference ? ` · ${p.reference}` : ""}
            {p.notes ? ` · ${p.notes}` : ""}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] tabular xl:justify-end">
        {p.emi_amount > 0 ? (
          <span>
            <span className="text-muted">EMI </span>
            <span className="text-ink">{inr(p.emi_amount)}</span>
          </span>
        ) : null}
        {p.profit_amount > 0 ? (
          <span>
            <span className="text-muted">Profit </span>
            <span className="text-good">{inr(p.profit_amount)}</span>
          </span>
        ) : null}
        <span className="font-display text-[18px] text-ink">{inr(p.total)}</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 xl:shrink-0 xl:justify-end">
        <PayoutStatusBadge status={p.status} />
        {p.status === "signed" ? (
          <span className="text-[11.5px] text-muted" title={`Signed by ${p.signature.email}`}>
            {p.signature.code}
          </span>
        ) : (
          <Button variant={p.status === "awaiting" ? "outline" : "primary"} size="sm" disabled={pending} onClick={getLink}>
            {pending ? <Loader2 size={14} className="animate-spin" /> : <Signature size={14} />}
            {p.status === "awaiting" ? "Sign link" : "Send to sign"}
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={busy} onClick={receipt} aria-label={`Receipt PDF for payout ${p.id}`}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />} PDF
        </Button>
        {p.status !== "signed" ? (
          confirm ? (
            <span className="flex items-center gap-1">
              <Button
                variant="danger"
                size="sm"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await deletePayout(p.id);
                    if (!res.ok) {
                      setError(res.message);
                      toast.error(res.message);
                    } else toast.success("Payout deleted");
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
            <>
              <Button variant="ghost" size="sm" onClick={() => onEdit(p)} aria-label={`Edit payout ${p.id}`}>
                <Pencil size={14} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-muted hover:bg-bad-bg hover:text-bad"
                onClick={() => setConfirm(true)}
                aria-label={`Delete payout ${p.id}`}
              >
                <Trash2 size={14} />
              </Button>
            </>
          )
        ) : null}
      </div>
      {error ? <p className="text-[12px] text-bad xl:basis-full">{error}</p> : null}
    </motion.li>
  );
}

function PersonCard({ name, member, payouts, onLogin, hasAccounts }) {
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null); // "delete" | "login"
  const [error, setError] = useState("");
  const t = payoutTotals(payouts);
  const removePerson = async () => {
    const res = await deletePerson(name);
    if (res.ok) toast.success(`${name} deleted`);
    else {
      setError(res.message);
      toast.error(res.message);
    }
  };
  const removeLogin = async () => {
    await removeMemberLogin(name);
    toast.success(`${name}'s login removed`);
  };
  const statement = async () => {
    setBusy(true);
    try {
      await downloadPdf(`/api/payouts/pdf?holder=${encodeURIComponent(name)}`);
    } catch {
      // downloadPdf already showed the error as a toast.
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col rounded-[20px] border border-line bg-surface p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink font-display text-[13px] text-surface">
          {initials(name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] text-ink">{name}</p>
          <p className="truncate text-[12px] text-muted">{member?.has_login ? member.email : "No login yet"}</p>
        </div>
        {member?.has_login ? (
          member.must_change_password ? (
            <Badge tone="warn">Invited</Badge>
          ) : (
            <Badge tone="good" icon={ShieldCheck}>
              Active
            </Badge>
          )
        ) : (
          <Badge>No login</Badge>
        )}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-[12px]">
        <div>
          <dt className="text-muted">EMI paid</dt>
          <dd className="mt-0.5 text-[14px] text-ink tabular">{inrCompact(t.emi)}</dd>
        </div>
        <div>
          <dt className="text-muted">Profit paid</dt>
          <dd className="mt-0.5 text-[14px] text-good tabular">{inrCompact(t.profit)}</dd>
        </div>
        <div>
          <dt className="text-muted">Signed</dt>
          <dd className="mt-0.5 text-[14px] text-ink tabular">
            {t.signed}/{t.count}
          </dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-nowrap items-center gap-1.5">
        <Button variant={member?.has_login ? "outline" : "primary"} size="sm" onClick={() => onLogin(name)}>
          <KeyRound size={14} /> {member?.has_login ? "Login" : "Set up login"}
        </Button>
        <Button variant="ghost" size="sm" disabled={busy || !t.count} onClick={statement}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Statement
        </Button>
        {member?.has_login ? (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto px-2.5 text-muted hover:bg-bad-bg hover:text-bad"
            title="Remove login"
            aria-label={`Remove ${name}'s login`}
            onClick={() => setDialog("login")}
          >
            <UserX size={14} />
          </Button>
        ) : null}
        {!hasAccounts ? (
          <Button
            variant="ghost"
            size="sm"
            className={cn("px-2.5 text-muted hover:bg-bad-bg hover:text-bad", !member?.has_login && "ml-auto")}
            title="Delete from Payouts"
            aria-label={`Delete ${name} from Payouts`}
            onClick={() => setDialog("delete")}
          >
            <Trash2 size={14} />
          </Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={dialog === "login"}
        onClose={() => setDialog(null)}
        title={`Remove ${name}'s login?`}
        body="They won't be able to log in any more, and their email becomes free to use again. Their signed records stay."
        confirmLabel="Remove login"
        onConfirm={removeLogin}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onClose={() => setDialog(null)}
        title={`Delete ${name}?`}
        body="This permanently removes them and everything recorded for them. It can't be undone."
        items={[
          member?.has_login ? `Their login (${member.email})` : "Their record",
          `${t.count} payout record${t.count === 1 ? "" : "s"}${t.signed ? `, ${t.signed} signed` : ""}`,
          "Their volume records and monthly entries",
        ]}
        confirmLabel={`Delete ${name}`}
        onConfirm={removePerson}
      />
      {!hasAccounts ? <p className="mt-2 text-[11.5px] text-muted">No remittance accounts left, so you can delete this person and their records.</p> : null}
      {error ? <p className="mt-2 text-[12px] text-bad">{error}</p> : null}
    </div>
  );
}

/* ───────── Page ───────── */

export function PayoutsView({ payouts, members, holders, accountHolders = [], today }) {
  const [form, setForm] = useState({ open: false, payout: null, n: 0 });
  const [login, setLogin] = useState({ open: false, holder: null, note: "", n: 0 });
  const [link, setLink] = useState({ open: false, payout: null, data: null, n: 0 });
  const [status, setStatus] = useState("all");
  const [person, setPerson] = useState("all");

  const openForm = (payout = null) => setForm((f) => ({ open: true, payout, n: f.n + 1 }));
  useShellAction("add-payout", openForm);
  const openLogin = (holder, note = "") => setLogin((l) => ({ open: true, holder, note, n: l.n + 1 }));

  const memberOf = (h) => members.find((m) => sameName(m.holder_name, h));
  const list = filterPayouts(payouts, { holder: person === "all" ? null : person, payoutStatus: status });
  const all = payoutTotals(payouts);
  const awaiting = payouts.filter((p) => p.status === "awaiting").length;
  const counts = { all: payouts.length, ...Object.fromEntries(["signed", "awaiting", "draft"].map((s) => [s, payouts.filter((p) => p.status === s).length])) };

  if (!holders.length) {
    return (
      <Card>
        <EmptyState
          icon={UserRound}
          title="Add a person first"
          body="Payouts go to the people on your remittance accounts. Add an account, then record the EMI or profit you pay them."
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-0">
        <CardHeader
          className="mb-0 px-5 pb-4 pt-5 sm:px-6"
          title="Paid so far"
          hint="EMI and profit you've paid, and who has signed for them"
          action={
            <Button variant="primary" onClick={() => openForm()}>
              <Plus size={16} /> Add payout
            </Button>
          }
        />
        <StatStrip
          stats={[
            { label: "Total paid", value: inrCompact(all.total), sub: `${all.count} payout${all.count === 1 ? "" : "s"}` },
            { label: "EMI paid", value: inrCompact(all.emi), sub: "Loan instalments" },
            { label: "Profit paid", value: inrCompact(all.profit), sub: "Profit shares" },
            {
              label: "Signed",
              value: `${all.signed}/${all.count}`,
              pill: awaiting ? (
                <StatPill tone="warn">{awaiting} waiting</StatPill>
              ) : counts.draft ? (
                <StatPill>{counts.draft} not sent</StatPill>
              ) : all.count ? (
                <StatPill tone="good">All signed</StatPill>
              ) : null,
            },
          ]}
        />
      </Card>

      <section className="rounded-[24px] border border-line bg-surface-2 p-3 sm:p-4">
        <div className="mb-3 px-1 pt-1">
          <h2 className="font-display text-[18px] leading-tight text-ink">People</h2>
          <p className="text-[12px] text-muted">Give each person a login so they can sign their payouts and see them in their own dashboard.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {holders.map((h) => (
            <PersonCard
              key={h}
              name={h}
              member={memberOf(h)}
              payouts={payouts.filter((p) => sameName(p.holder_name, h))}
              onLogin={openLogin}
              hasAccounts={accountHolders.includes(h.toLowerCase())}
            />
          ))}
        </div>
      </section>

      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 px-1 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-[20px] leading-tight text-ink">Records</h2>
            <p className="text-[13px] text-muted">Date-wise, newest first. Signed records are locked as proof.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <Select
              value={person}
              onChange={setPerson}
              aria-label="Person"
              size="sm"
              className="w-full sm:w-44"
              options={[{ value: "all", label: "All people" }, ...holders.map((h) => ({ value: h, label: h }))]}
            />
            <Segmented
              name="payout-status"
              size="sm"
              value={status}
              onChange={setStatus}
              options={[
                { value: "all", label: `All ${counts.all}` },
                { value: "awaiting", label: `Waiting ${counts.awaiting}` },
                { value: "signed", label: `Signed ${counts.signed}` },
                { value: "draft", label: `Not sent ${counts.draft}` },
              ]}
            />
          </div>
        </div>

        {list.length ? (
          <ul className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {list.map((p, i) => (
                <PayoutRow
                  key={p.id}
                  index={i}
                  payout={p}
                  onEdit={openForm}
                  onLink={(payout, data) => setLink((l) => ({ open: true, payout, data, n: l.n + 1 }))}
                  onNeedLogin={openLogin}
                />
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <EmptyState
            icon={HandCoins}
            title={payouts.length ? "Nothing matches" : "No payouts yet"}
            body={payouts.length ? "Try another person or status." : "Record each EMI or profit you pay, then send it to the person to sign."}
            action={
              payouts.length ? null : (
                <button type="button" onClick={() => openForm()} className={buttonClass("primary")}>
                  <Plus size={16} /> Add your first payout
                </button>
              )
            }
          />
        )}
      </Card>

      <Modal
        open={form.open}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
        title={form.payout?.id ? "Edit payout" : "Add payout"}
        description="EMI, profit, or both, paid on one date."
      >
        <PayoutForm key={form.n} payout={form.payout} holders={holders} today={today} onDone={() => setForm((f) => ({ ...f, open: false }))} />
      </Modal>

      <Modal
        open={login.open}
        onClose={() => setLogin((l) => ({ ...l, open: false }))}
        title={`${memberOf(login.holder ?? "")?.has_login ? "Login for" : "Set up login for"} ${login.holder ?? ""}`}
        description={login.note || "They'll see their payouts and sign them from their own dashboard."}
        size="sm"
      >
        <MemberForm key={login.n} holder={login.holder ?? ""} member={memberOf(login.holder ?? "")} onDone={() => setLogin((l) => ({ ...l, open: false }))} />
      </Modal>

      <Modal
        open={link.open}
        onClose={() => setLink((l) => ({ ...l, open: false }))}
        title={`Send to ${link.payout?.holder_name ?? ""} to sign`}
        description={link.payout ? `${inr(link.payout.total)} · ${payoutKind(link.payout)} · ${date(link.payout.pay_date)}` : ""}
        size="sm"
      >
        {link.payout && link.data ? (
          <LinkPanel key={link.n} payout={link.payout} link={link.data} onClose={() => setLink((l) => ({ ...l, open: false }))} />
        ) : null}
      </Modal>
    </div>
  );
}
