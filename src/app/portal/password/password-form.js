"use client";

import toast from "react-hot-toast";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Check, Eye, EyeOff, KeyRound, Loader2, Mail, RefreshCw, ShieldCheck } from "lucide-react";
import { changePassword, sendCode, verifyCode } from "@/app/actions/portal";
import { Card, Field, IconTile, buttonClass, cn, inputClass } from "@/components/ui";

function PasswordInput({ invalid, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input type={show ? "text" : "password"} aria-invalid={invalid || undefined} className={cn(inputClass, "h-12 pr-11")} {...props} />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-surface-3 hover:text-ink"
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

/** "1 Verify email — 2 New password" progress at the top of the first login. */
function Steps({ step }) {
  const item = (n, label, state) => (
    <span className="flex items-center gap-2">
      <span
        className={cn(
          "grid size-6 place-items-center rounded-full text-[12px]",
          state === "done" ? "bg-good text-white" : state === "on" ? "bg-ink text-surface" : "bg-surface-3 text-muted",
        )}
      >
        {state === "done" ? <Check size={13} strokeWidth={3} /> : n}
      </span>
      <span className={cn("text-[13px]", state === "off" ? "text-muted" : "text-ink")}>{label}</span>
    </span>
  );
  return (
    <div className="mt-5 flex items-center gap-3">
      {item(1, "Verify email", step === "code" ? "on" : "done")}
      <span className="h-px flex-1 bg-line" />
      {item(2, "New password", step === "password" ? "on" : "off")}
    </div>
  );
}

/** Step 1: the code we email (sent on open, with resend). Only a right code moves on. */
function CodeStep({ email, onVerified }) {
  const [mail, setMail] = useState({ sent: false, error: "" });
  const [sending, startSending] = useTransition();
  const started = useRef(false);
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await verifyCode(prev, fd);
    if (res?.ok) {
      toast.success("Email confirmed");
      onVerified();
    }
    return res;
  }, null);

  const send = () =>
    startSending(async () => {
      const res = await sendCode();
      setMail(res.ok ? { sent: true, error: "" } : { sent: false, error: res.error });
      if (res.ok) toast.success(`Code sent to ${email}`);
    });

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    send();
  });

  return (
    <form action={action} className="mt-6 flex flex-col gap-4" noValidate>
      <p className="flex items-start gap-2 rounded-2xl bg-surface-3 px-4 py-3 text-[13px] text-ink-soft">
        <Mail size={15} className="mt-0.5 shrink-0" />
        <span>
          {sending ? "Sending a 6-digit code to " : mail.sent ? "We emailed a 6-digit code to " : "We'll email a code to "}
          <span className="text-ink">{email}</span>.
        </span>
      </p>
      <Field label="Code from your email" htmlFor="code" error={state?.error || mail.error}>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="••••••"
          autoFocus
          aria-invalid={Boolean(state?.error) || undefined}
          className={cn(inputClass, "h-14 text-center font-display text-[26px] tracking-[0.5em]")}
        />
      </Field>
      <button type="submit" disabled={pending} className={buttonClass("ink", "lg", "w-full")}>
        {pending ? <Loader2 size={18} className="animate-spin" /> : null}
        Verify code {!pending ? <ArrowRight size={17} /> : null}
      </button>
      <button
        type="button"
        onClick={send}
        disabled={sending}
        className="mx-auto inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink disabled:opacity-60"
      >
        {sending ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Send a new code
      </button>
    </form>
  );
}

/** Step 2 (or a normal password change): the new password. */
function PasswordStep({ firstLogin, next, onRelock }) {
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await changePassword(prev, fd);
    if (res?.relock) onRelock();
    return res;
  }, null);
  const errors = state?.errors ?? {};
  return (
    <form action={action} className="mt-6 flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {!firstLogin ? (
        <Field label="Current password" htmlFor="current" error={errors.current}>
          <PasswordInput id="current" name="current" autoComplete="current-password" invalid={Boolean(errors.current)} />
        </Field>
      ) : null}
      <Field label="New password" htmlFor="password" error={errors.password} hint="At least 8 characters, with letters and numbers.">
        <PasswordInput id="password" name="password" autoComplete="new-password" invalid={Boolean(errors.password)} autoFocus />
      </Field>
      <Field label="Repeat new password" htmlFor="confirm" error={errors.confirm}>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" invalid={Boolean(errors.confirm)} />
      </Field>
      {state?.message ? <p className="rounded-xl bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad">{state.message}</p> : null}
      <button type="submit" disabled={pending} className={buttonClass("ink", "lg", "mt-1 w-full")}>
        {pending ? <Loader2 size={18} className="animate-spin" /> : null}
        {firstLogin ? "Save and continue" : "Save password"}
      </button>
      {!firstLogin ? (
        <Link href="/portal" className={buttonClass("ghost", "md", "w-full")}>
          Cancel
        </Link>
      ) : null}
    </form>
  );
}

/**
 * First login: log in with the one-time password → enter the code emailed to
 * you → set your own password. Later visits: a normal password change.
 */
export function PasswordForm({ firstLogin, startStep, email, next }) {
  const [step, setStep] = useState(startStep);
  const twoStep = firstLogin && startStep === "code";
  const showSteps = firstLogin && (twoStep || step === "password");
  const onCode = step === "code";

  return (
    <Card className="p-6 sm:p-7">
      <IconTile icon={onCode ? Mail : firstLogin ? ShieldCheck : KeyRound} tone="lime" size="lg" />
      <h1 className="mt-5 font-display text-[28px] leading-tight tracking-[-0.01em] text-ink">
        {onCode ? "Verify your email" : firstLogin ? "Create your password" : "Change password"}
      </h1>
      <p className="mt-2 text-[14px] text-muted">
        {onCode
          ? "Enter the code we sent to confirm this email is yours. Then you can choose your own password."
          : firstLogin
            ? `Email confirmed. Choose your own password for ${email}.`
            : `For ${email}.`}
      </p>
      {showSteps && twoStep ? <Steps step={step} /> : null}
      {onCode ? (
        <CodeStep email={email} onVerified={() => setStep("password")} />
      ) : (
        <PasswordStep firstLogin={firstLogin} next={next} onRelock={() => setStep("code")} />
      )}
    </Card>
  );
}
