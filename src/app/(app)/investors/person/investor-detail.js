"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import toast from "react-hot-toast";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  CreditCard,
  FileDown,
  KeyRound,
  Link2,
  Loader2,
  Mail,
  Pencil,
  RefreshCw,
  Send,
  Signature,
  Trash2,
} from "lucide-react";
import { cancelMoveSignature, deleteMove, emailMoveSignLink, requestMoveSignature, saveMove } from "@/app/actions/volume";
import { deletePerson } from "@/app/actions/payouts";
import { date, inr, initials } from "@/lib/format";
import { ENTRY_KINDS, monthShortName, monthlyLedger } from "@/lib/ledger";
import { MOVE_KINDS, volumeTotals } from "@/lib/volume";
import { downloadPdf } from "@/lib/download";
import { LedgerTable, shortDate } from "@/components/ledger";
import { Badge, Button, Card, EmptyState, Field, Input, buttonClass, cn, inputClass } from "@/components/ui";
import { Modal, Segmented } from "@/components/motion";
import { DatePicker } from "@/components/date-picker";
import { MemberForm, PayoutStatusBadge, useCopy } from "../../payouts/payouts-view";

/* ───────── Record money in / a return ───────── */

function MoveForm({ name, move, kind: startKind, balance, today, onDone }) {
  const [kind, setKind] = useState(move?.kind ?? startKind);
  const [day, setDay] = useState(move?.date ?? today);
  const [amount, setAmount] = useState(move?.amount ? String(move.amount) : "");
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await saveMove(prev, fd);
    if (res?.ok) {
      toast.success(move?.id ? "Record updated" : kind === "in" ? "Money in recorded" : "Return recorded");
      onDone();
    } else if (res?.message) toast.error(res.message);
    return res;
  }, null);
  const errors = state?.errors ?? {};
  // Volume before this record (when editing, take the record back out first).
  const base = move ? balance - (move.kind === "in" ? move.amount : -move.amount) : balance;
  const n = Number(amount.replace(/[,\s]/g, "")) || 0;
  const after = kind === "in" ? base + n : base - n;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {move?.id ? <input type="hidden" name="id" value={move.id} /> : null}
      <input type="hidden" name="holder_name" value={name} />
      <Segmented
        name="kind"
        value={kind}
        onChange={setKind}
        options={[
          { value: "in", label: "Money in", icon: ArrowDownLeft },
          { value: "return", label: "Returned", icon: ArrowUpRight },
        ]}
      />
      <p className="-mt-1 text-[12px] text-muted">{MOVE_KINDS[kind].hint}.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount" htmlFor="move_amount" error={errors.amount}>
          <Input
            id="move_amount"
            name="amount"
            inputMode="decimal"
            prefix="₹"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
            aria-invalid={Boolean(errors.amount) || undefined}
          />
        </Field>
        <Field label="Date" htmlFor="move_date" error={errors.date}>
          <DatePicker id="move_date" name="date" value={day} onChange={setDay} today={today} />
        </Field>
      </div>
      <Field label="Note (optional)" htmlFor="move_note" hint="Shown to them on the record they sign.">
        <input id="move_note" name="note" defaultValue={move?.note ?? ""} className={inputClass} placeholder={kind === "in" ? "Came back after November return" : "Partial return, via NEFT"} />
      </Field>
      <div className="flex items-center justify-between rounded-2xl bg-surface-3 px-4 py-3 text-[13px]">
        <span className="text-muted">Volume</span>
        <span className="tabular text-ink">
          {inr(base)} <span className="text-muted">→</span> <span className={after < 0 ? "text-bad" : ""}>{inr(after)}</span>
        </span>
      </div>
      {state?.message ? <p className="text-[13px] text-bad">{state.message}</p> : null}
      <button type="submit" disabled={pending} className={buttonClass("ink", "lg", "w-full")}>
        {pending ? <Loader2 size={18} className="animate-spin" /> : null}
        {move?.id ? "Save changes" : kind === "in" ? "Record money in" : "Record return"}
      </button>
    </form>
  );
}

/* ───────── Signing link ───────── */

function SignLink({ move, link, onClose }) {
  const [copied, copy] = useCopy();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState(link);
  const [mail, setMail] = useState({ sending: false, error: "" });
  const url = `${window.location.origin}/sign/${current.token}`;
  const what = move.kind === "return" ? `${inr(move.amount)} returned to you` : `${inr(move.amount)} invested`;
  const message = `Hi ${move.holder_name}, please sign the record of ${what} on ${date(move.date)}:\n${url}\nLog in with ${current.email}.`;

  const resend = async () => {
    setMail({ sending: true, error: "" });
    const res = await emailMoveSignLink(move.id);
    if (res.ok) {
      setCurrent((c) => ({ ...c, emailedAt: res.emailedAt }));
      toast.success(`Emailed to ${current.email}`);
    } else toast.error(res.message);
    setMail({ sending: false, error: res.ok ? "" : res.message });
  };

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
          <span className={current.emailedAt ? "text-good" : "text-ink-soft"}>{current.emailedAt ? `Emailed to ${current.email}` : "Not emailed yet"}</span>
          <Button variant="outline" size="sm" disabled={mail.sending} onClick={resend}>
            {mail.sending ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
            {current.emailedAt ? "Email again" : "Email link"}
          </Button>
          {mail.error ? <p className="basis-full text-[12px] text-bad">{mail.error}</p> : null}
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
              const res = await requestMoveSignature(move.id, { renew: true });
              if (res.ok) {
                setCurrent(res);
                toast.success("New link made; the old one stopped working");
              } else toast.error(res.message);
            })
          }
        >
          {pending ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} New link
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-bad hover:bg-bad-bg"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await cancelMoveSignature(move.id);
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

/* ───────── One movement ───────── */

function MoveRow({ move: m, onEdit, onLink, onNeedLogin, index }) {
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const isIn = m.kind === "in";

  const getLink = () =>
    startTransition(async () => {
      setError("");
      const res = await requestMoveSignature(m.id);
      if (res.ok) {
        if (m.status === "draft") toast.success(res.emailedAt ? `Sent to ${res.email} to sign` : "Signing link ready");
        onLink(m, res);
      } else if (res.needsLogin) onNeedLogin(res.message);
      else {
        setError(res.message);
        toast.error(res.message);
      }
    });

  const pdf = async () => {
    setBusy(true);
    setError("");
    try {
      await downloadPdf(`/api/volume/pdf?id=${m.id}`);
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
      className="relative flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 sm:p-5 xl:flex-row xl:items-center"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", isIn ? "bg-tile-blue text-tile-blue-fg" : "bg-tile-peach text-tile-peach-fg")}>
          {isIn ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[15px] text-ink">
            {isIn ? "Money in" : "Returned"} <span className="text-muted">· {date(m.date)}</span>
          </p>
          <p className="truncate text-[12px] text-muted">
            #{m.id} · volume after {inr(m.balance)}
            {m.note ? ` · ${m.note}` : ""}
          </p>
        </div>
      </div>
      <span className={cn("font-display text-[20px] tabular xl:w-36 xl:text-right", isIn ? "text-info" : "text-bad")}>
        {isIn ? "+" : "−"}
        {inr(m.amount)}
      </span>
      <div className="flex flex-wrap items-center gap-1.5 xl:shrink-0 xl:justify-end">
        <PayoutStatusBadge status={m.status} />
        {m.status === "signed" ? (
          <span className="text-[11.5px] text-muted" title={`Signed by ${m.signature.email}`}>
            {m.signature.code}
          </span>
        ) : (
          <Button variant={m.status === "awaiting" ? "outline" : "primary"} size="sm" disabled={pending} onClick={getLink}>
            {pending ? <Loader2 size={14} className="animate-spin" /> : <Signature size={14} />}
            {m.status === "awaiting" ? "Sign link" : "Send to sign"}
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={busy} onClick={pdf} aria-label={`Certificate PDF for record ${m.id}`}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />} PDF
        </Button>
        {m.status !== "signed" ? (
          confirm ? (
            <span className="flex items-center gap-1">
              <Button
                variant="danger"
                size="sm"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await deleteMove(m.id);
                    if (!res.ok) {
                      setError(res.message);
                      toast.error(res.message);
                    } else toast.success("Record deleted");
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
              <Button variant="ghost" size="sm" onClick={() => onEdit(m)} aria-label={`Edit record ${m.id}`}>
                <Pencil size={14} />
              </Button>
              <Button variant="ghost" size="sm" className="text-muted hover:bg-bad-bg hover:text-bad" onClick={() => setConfirm(true)} aria-label={`Delete record ${m.id}`}>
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

/* ───────── Page ───────── */

export function InvestorDetail({ name, today, hasAccounts, member, moves, entries, payouts }) {
  const router = useRouter();
  const [form, setForm] = useState({ open: false, move: null, kind: "in", n: 0 });
  const [link, setLink] = useState({ open: false, move: null, data: null, n: 0 });
  const [login, setLogin] = useState({ open: false, note: "", n: 0 });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState("");

  const v = volumeTotals(moves);
  const rows = monthlyLedger({ payouts, entries });
  const recent = [...entries].sort((a, b) => b.month.localeCompare(a.month) || b.id - a.id).slice(0, 8);
  const openForm = (kind, move = null) => setForm((f) => ({ open: true, move, kind, n: f.n + 1 }));
  const openLogin = (note = "") => setLogin((l) => ({ open: true, note, n: l.n + 1 }));

  const remove = async () => {
    const res = await deletePerson(name);
    if (res.ok) {
      toast.success(`${name} deleted`);
      router.replace("/investors");
    } else {
      setError(res.message);
      toast.error(res.message);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Link href="/investors" className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft size={14} /> All investors
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-full bg-ink font-display text-[15px] text-surface">{initials(name)}</span>
          <div>
            <h2 className="font-display text-[28px] leading-tight tracking-[-0.01em] text-ink">{name}</h2>
            <p className="flex items-center gap-2 text-[13px] text-muted">
              {member?.has_login ? member.email : "No login yet"}
              {member?.has_login ? member.must_change_password ? <Badge tone="warn">Invited</Badge> : <Badge tone="good">Active</Badge> : null}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            disabled={reporting}
            onClick={async () => {
              setReporting(true);
              try {
                await downloadPdf(`/api/investors/pdf?holder=${encodeURIComponent(name)}`);
              } catch {
                // shown as a toast
              } finally {
                setReporting(false);
              }
            }}
          >
            {reporting ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />} Report
          </Button>
          <Button variant={member?.has_login ? "outline" : "primary"} onClick={() => openLogin()}>
            <KeyRound size={15} /> {member?.has_login ? "Login" : "Set up login"}
          </Button>
          {!hasAccounts ? (
            <Button variant="ghost" className="text-muted hover:bg-bad-bg hover:text-bad" onClick={() => setConfirmDelete(true)} aria-label={`Delete ${name}`}>
              <Trash2 size={15} /> Delete
            </Button>
          ) : null}
        </div>
      </div>
      {error ? <p className="text-[13px] text-bad">{error}</p> : null}

      {/* Volume */}
      <Card className="p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[13px] text-muted">Volume now</p>
            <p className="mt-1 font-display text-[44px] leading-none tracking-[-0.03em] text-ink tabular">{inr(v.balance)}</p>
            <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
              <span className="rounded-full bg-tile-blue px-3 py-1 text-tile-blue-fg tabular">{inr(v.invested)} came in</span>
              <span className="rounded-full bg-tile-peach px-3 py-1 text-tile-peach-fg tabular">{inr(v.returned)} returned</span>
              <span className="rounded-full bg-surface-3 px-3 py-1 text-ink-soft">
                {v.signed} of {v.count} signed
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="lg" onClick={() => openForm("in")}>
              <ArrowDownLeft size={17} /> Money in
            </Button>
            <Button variant="outline" size="lg" onClick={() => openForm("return")} disabled={v.balance <= 0}>
              <ArrowUpRight size={17} /> Return volume
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="mb-4 px-1">
          <h2 className="font-display text-[20px] leading-tight text-ink">Volume record</h2>
          <p className="text-[13px] text-muted">Every time money came in or went back, newest first. Each one is signed by {name}; signed records are locked.</p>
        </div>
        {moves.length ? (
          <ul className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {moves.map((m, i) => (
                <MoveRow
                  key={m.id}
                  move={m}
                  index={i}
                  onEdit={(mv) => openForm(mv.kind, mv)}
                  onLink={(move, data) => setLink((l) => ({ open: true, move, data, n: l.n + 1 }))}
                  onNeedLogin={openLogin}
                />
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <EmptyState
            icon={ArrowDownLeft}
            title="No volume recorded"
            body={`Record the money ${name} invests and any you return. Each record can be signed.`}
            action={
              <button type="button" onClick={() => openForm("in")} className={buttonClass("primary")}>
                <ArrowDownLeft size={16} /> Record money in
              </button>
            }
          />
        )}
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="mb-3 px-1">
          <h2 className="font-display text-[20px] leading-tight text-ink">Month by month</h2>
          <p className="text-[13px] text-muted">What {name} sent and paid in card charges, next to what you paid them.</p>
        </div>
        <LedgerTable rows={rows} sentLabel="Sent to you" emptyBody={`Nothing from ${name} yet. Once they add money sent or card charges in their portal, it shows here.`} />
      </Card>

      {recent.length ? (
        <Card className="p-4 sm:p-5">
          <div className="mb-3 px-1">
            <h2 className="font-display text-[20px] leading-tight text-ink">Latest entries</h2>
            <p className="text-[13px] text-muted">Added by {name}</p>
          </div>
          <ul className="flex flex-col gap-2">
            {recent.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", e.kind === "transfer" ? "bg-tile-blue text-tile-blue-fg" : "bg-tile-rose text-tile-rose-fg")}>
                  {e.kind === "transfer" ? <Send size={16} /> : <CreditCard size={16} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-ink">
                    {ENTRY_KINDS[e.kind].label} · {monthShortName(e.month)}
                  </span>
                  <span className="block truncate text-[12px] text-muted">
                    {e.note || "No note"} · added {shortDate(`${e.created_at.replace(" ", "T")}Z`)}
                  </span>
                </span>
                <span className="font-display text-[17px] text-ink tabular">{inr(e.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${name}?`}
        body="This permanently removes them and everything recorded for them. It can't be undone."
        items={[
          member?.has_login ? `Their login (${member.email})` : "Their investor record",
          `${moves.length} volume record${moves.length === 1 ? "" : "s"}${v.signed ? `, ${v.signed} signed` : ""}`,
          `${entries.length} monthly entr${entries.length === 1 ? "y" : "ies"} (money sent, card charges)`,
          `${payouts.length} payout record${payouts.length === 1 ? "" : "s"}`,
        ]}
        confirmLabel={`Delete ${name}`}
        onConfirm={remove}
      />

      <Modal
        open={form.open}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
        title={form.move?.id ? "Edit volume record" : form.kind === "in" ? `Money in from ${name}` : `Return volume to ${name}`}
        description="Saved to their volume record. Then send it to them to sign."
      >
        <MoveForm
          key={form.n}
          name={name}
          move={form.move}
          kind={form.kind}
          balance={v.balance}
          today={today}
          onDone={() => setForm((f) => ({ ...f, open: false }))}
        />
      </Modal>

      <Modal
        open={link.open}
        onClose={() => setLink((l) => ({ ...l, open: false }))}
        title={`Send to ${name} to sign`}
        description={link.move ? `${link.move.kind === "in" ? "Money in" : "Returned"} · ${inr(link.move.amount)} · ${date(link.move.date)}` : ""}
        size="sm"
      >
        {link.move && link.data ? <SignLink key={link.n} move={link.move} link={link.data} onClose={() => setLink((l) => ({ ...l, open: false }))} /> : null}
      </Modal>

      <Modal
        open={login.open}
        onClose={() => setLogin((l) => ({ ...l, open: false }))}
        title={`${member?.has_login ? "Login for" : "Set up login for"} ${name}`}
        description={login.note || "They'll sign their records and add monthly figures in their own portal."}
        size="sm"
      >
        <MemberForm key={login.n} holder={name} member={member} onDone={() => setLogin((l) => ({ ...l, open: false }))} />
      </Modal>
    </div>
  );
}
