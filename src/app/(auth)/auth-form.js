"use client";

import { Suspense, useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Eye, EyeOff, Loader2, LockKeyhole, Mail, UserRound } from "lucide-react";
import { login, signup } from "@/app/actions/auth";
import { Field, buttonClass, cn, inputClass } from "@/components/ui";
import { FadeIn } from "@/components/motion";

function IconInput({ icon: Icon, invalid, className, ...props }) {
  return (
    <div className="relative">
      <Icon size={17} strokeWidth={1.8} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
      <input aria-invalid={invalid || undefined} className={cn(inputClass, "h-12 pl-10", className)} {...props} />
    </div>
  );
}

function PasswordInput({ invalid, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <LockKeyhole size={17} strokeWidth={1.8} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
      <input
        type={show ? "text" : "password"}
        aria-invalid={invalid || undefined}
        className={cn(inputClass, "h-12 pl-10 pr-11")}
        {...props}
      />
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

/** Carries ?next= (e.g. a signing link) through the login. */
function NextField() {
  const next = useSearchParams().get("next");
  return next ? <input type="hidden" name="next" value={next} /> : null;
}

function SigningNotice() {
  const next = useSearchParams().get("next") ?? "";
  if (!next.startsWith("/sign/")) return null;
  return (
    <p className="mt-4 rounded-xl bg-lime/40 px-3.5 py-2.5 text-[13px] text-ink">
      Log in with the email the payout was sent to. Only that login can sign it.
    </p>
  );
}

export function AuthForm({ mode, signupsOpen = false }) {
  const isSignup = mode === "signup";
  const [state, action, pending] = useActionState(isSignup ? signup : login, null);
  const errors = state?.errors ?? {};

  return (
    <FadeIn>
      <h1 className="font-display text-[32px] leading-tight tracking-[-0.01em] text-ink">
        {isSignup ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-2 text-[15px] text-muted">
        {isSignup ? "Start tracking your remittance arbitrage in minutes." : "Log in to your Nexarrow Remit Desk."}
      </p>

      {!isSignup ? (
        <Suspense fallback={null}>
          <SigningNotice />
        </Suspense>
      ) : null}

      <form action={action} className="mt-8 flex flex-col gap-4" noValidate>
        <Suspense fallback={null}>
          <NextField />
        </Suspense>
        {isSignup ? (
          <Field label="Full name" htmlFor="name" error={errors.name}>
            <IconInput
              icon={UserRound}
              id="name"
              name="name"
              autoComplete="name"
              placeholder="Mayur Shah"
              defaultValue={state?.values?.name}
              invalid={Boolean(errors.name)}
              required
            />
          </Field>
        ) : null}

        <Field label="Email" htmlFor="email" error={errors.email}>
          <IconInput
            icon={Mail}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            defaultValue={state?.values?.email}
            invalid={Boolean(errors.email)}
            required
          />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          error={errors.password}
          hint={isSignup ? "At least 8 characters, with letters and numbers." : undefined}
        >
          <PasswordInput
            id="password"
            name="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            placeholder="••••••••"
            invalid={Boolean(errors.password)}
            required
          />
        </Field>

        {state?.message ? (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad"
            role="alert"
          >
            {state.message}
          </motion.p>
        ) : null}

        <button type="submit" disabled={pending} className={buttonClass("ink", "lg", "mt-2 w-full")}>
          {pending ? <Loader2 size={18} className="animate-spin" /> : null}
          {isSignup ? "Create account" : "Log in"}
          {!pending ? <ArrowRight size={17} /> : null}
        </button>
      </form>

      {isSignup || signupsOpen ? (
        <p className="mt-6 text-center text-[14px] text-muted">
          {isSignup ? "Already have an account? " : "New to Remit Desk? "}
          <Link href={isSignup ? "/login" : "/signup"} className="text-ink underline decoration-lime-deep decoration-2 underline-offset-4 hover:decoration-ink">
            {isSignup ? "Log in" : "Create an account"}
          </Link>
        </p>
      ) : null}
    </FadeIn>
  );
}
