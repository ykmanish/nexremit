"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { changePassword } from "@/app/actions/portal";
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

export function PasswordForm({ firstLogin, email, next }) {
  const [state, action, pending] = useActionState(changePassword, null);
  const errors = state?.errors ?? {};

  return (
    <Card className="p-6 sm:p-7">
      <IconTile icon={firstLogin ? ShieldCheck : KeyRound} tone="lime" size="lg" />
      <h1 className="mt-5 font-display text-[28px] leading-tight tracking-[-0.01em] text-ink">
        {firstLogin ? "Create your password" : "Change password"}
      </h1>
      <p className="mt-2 text-[14px] text-muted">
        {firstLogin
          ? `You logged in with a one-time password. Choose your own to keep using ${email}.`
          : `For ${email}.`}
      </p>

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
    </Card>
  );
}
