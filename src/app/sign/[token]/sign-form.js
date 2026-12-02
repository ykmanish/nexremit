"use client";

import toast from "react-hot-toast";
import { useActionState, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Loader2, Mail, PenLine, ShieldCheck } from "lucide-react";
import { signPayout } from "@/app/actions/portal";
import { Segmented } from "@/components/motion";
import { SignaturePad, SignaturePreview } from "@/components/signature-pad";
import { Card, Field, IconTile, buttonClass, cn, inputClass } from "@/components/ui";

const savedOn = (iso) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

/**
 * The signing form for any document. `doc` describes it:
 * { kicker, title, rows: [[label, value]], extra, confirm, done, back: { href, label }, button }
 * `saved` is the person's saved signature ({ image, saved_at }) or null; they can
 * sign with it in one tap, or draw a new one (and keep that for next time).
 */
export function SignForm({ token, doc, email, defaultName, saved: savedInitial = null }) {
  const [saved, setSaved] = useState(savedInitial);
  const [mode, setMode] = useState(savedInitial ? "saved" : "draw");
  const [signature, setSignature] = useState("");
  const [remember, setRemember] = useState(false);
  const [agree, setAgree] = useState(false);
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await signPayout(prev, fd);
    if (res?.ok) toast.success(res.savedSignature ? "Signed, and your signature is saved for next time" : "Signed. A stamped copy is on its way to your email");
    else if (res?.message) toast.error(res.message);
    // The saved signature was removed in another tab: fall back to drawing.
    if (res?.noSaved) {
      setSaved(null);
      setMode("draw");
    }
    return res;
  }, null);
  const useSaved = mode === "saved" && Boolean(saved);
  const errors = state?.errors ?? {};

  if (state?.ok) {
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="mx-auto max-w-[520px] p-7 text-center">
          <IconTile icon={ShieldCheck} tone="mint" size="lg" className="mx-auto" />
          <h1 className="mt-5 font-display text-[26px] leading-tight text-ink">Signed. Thank you!</h1>
          <p className="mt-2 text-[14px] text-muted">{doc.done}</p>
          <p className="mt-4 inline-block rounded-xl bg-surface-3 px-3 py-2 font-display text-[16px] tracking-wider text-ink">{state.code}</p>
          <p className="mt-1 text-[12px] text-muted">Verification code · a stamped copy is on its way to your email</p>
          <div className="mt-6 flex justify-center">
            <Link href={doc.back.href} className={buttonClass("ink")}>
              {doc.back.label}
            </Link>
          </div>
        </Card>
      </motion.div>
    );
  }

  return (
    <Card className="mx-auto max-w-[640px] p-6 sm:p-8">
      <p className="text-[13px] text-muted">{doc.kicker}</p>
      <h1 className="mt-1 font-display text-[28px] leading-tight tracking-[-0.02em] text-ink sm:text-[32px]">{doc.title}</h1>

      <dl className={cn("mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line text-[13px]", doc.rows.length >= 4 && "sm:grid-cols-4")}>
        {doc.rows.map(([k, v]) => (
          <div key={k} className="bg-surface px-4 py-3">
            <dt className="text-muted">{k}</dt>
            <dd className="mt-0.5 text-[15px] text-ink tabular">{v}</dd>
          </div>
        ))}
      </dl>
      {doc.extra ? <p className="mt-3 text-[13px] text-muted">{doc.extra}</p> : null}

      <form action={action} className="mt-7 flex flex-col gap-5" noValidate>
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="signature_source" value={useSaved ? "saved" : "drawn"} />
        <input type="hidden" name="signature" value={useSaved ? "" : signature} />
        <input type="hidden" name="save_signature" value={!useSaved && remember ? "yes" : "no"} />
        <input type="hidden" name="agree" value={agree ? "yes" : "no"} />

        <Field label="Your full name" htmlFor="name" error={errors.name}>
          <input id="name" name="name" defaultValue={defaultName} autoComplete="name" className={inputClass} aria-invalid={Boolean(errors.name) || undefined} />
        </Field>

        <Field
          label="Your signature"
          error={errors.signature}
          hint={
            useSaved ? (
              <>
                Saved {savedOn(saved.saved_at)}.{" "}
                <Link href="/portal/signature" className="text-ink underline underline-offset-2">
                  Manage my signature
                </Link>
              </>
            ) : null
          }
          aside={
            saved ? (
              <Segmented
                size="sm"
                value={mode}
                onChange={(m) => {
                  // The pad starts blank again, so drop the earlier drawing.
                  setMode(m);
                  setSignature("");
                }}
                options={[
                  { value: "saved", label: "Saved" },
                  { value: "draw", label: "Draw new" },
                ]}
              />
            ) : null
          }
        >
          {useSaved ? <SignaturePreview image={saved.image} /> : <SignaturePad onChange={setSignature} invalid={Boolean(errors.signature)} />}
        </Field>
        {useSaved ? null : (
          <label className="-mt-2 flex cursor-pointer items-center gap-2.5 text-[13px] text-ink-soft">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-[var(--ink)]" />
            {saved ? "Replace my saved signature with this one" : "Save this signature for my next documents"}
          </label>
        )}

        <label className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-4", errors.agree ? "border-bad/60" : "border-line", "bg-surface-2")}>
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 accent-[var(--ink)]" />
          <span className="text-[13px] text-ink-soft">{doc.confirm}</span>
        </label>
        {errors.agree ? <p className="-mt-3 text-[12px] text-bad">{errors.agree}</p> : null}

        <p className="flex items-center gap-2 text-[12px] text-muted">
          <Mail size={13} /> Signing as <span className="text-ink">{email}</span>. The time, your login and this signature are sealed together.
        </p>

        {state?.message ? (
          <p className="rounded-xl bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad" role="alert">
            {state.message}
          </p>
        ) : null}

        <button type="submit" disabled={pending} className={buttonClass("ink", "lg", "w-full")}>
          {pending ? <Loader2 size={18} className="animate-spin" /> : <PenLine size={18} />}
          {doc.button ?? "Sign"}
        </button>
      </form>
    </Card>
  );
}
