"use client";

import toast from "react-hot-toast";
import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Eraser, Loader2, Mail, PenLine, ShieldCheck } from "lucide-react";
import { signPayout } from "@/app/actions/portal";
import { Card, Field, IconTile, buttonClass, cn, inputClass } from "@/components/ui";

/**
 * Draw-to-sign pad. The canvas is always paper white with dark ink so the
 * signature prints the same in the PDF whatever the theme.
 */
function SignaturePad({ onChange, invalid }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const strokes = useRef(0);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ratio = Math.max(window.devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2.2;
  }, []);

  const point = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const down = (e) => {
    e.preventDefault();
    canvasRef.current.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.arc(last.current.x, last.current.y, 1.1, 0, Math.PI * 2);
    ctx.fillStyle = "#111";
    ctx.fill();
  };
  const move = (e) => {
    if (!drawing.current) return;
    const p = point(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    strokes.current += 1;
    setEmpty(false);
    onChange(canvasRef.current.toDataURL("image/png"));
  };
  const clear = () => {
    const c = canvasRef.current;
    c.getContext("2d").clearRect(0, 0, c.width, c.height);
    strokes.current = 0;
    setEmpty(true);
    onChange("");
  };

  return (
    <div className={cn("relative overflow-hidden rounded-2xl border bg-white", invalid ? "border-bad/60" : "border-line")}>
      <canvas
        ref={canvasRef}
        aria-label="Signature pad. Draw your signature with a finger, pen or mouse."
        className="block h-[180px] w-full cursor-crosshair touch-none"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={up}
        onPointerCancel={up}
      />
      {empty ? (
        <span className="pointer-events-none absolute inset-0 grid place-items-center text-[14px] text-neutral-400">
          <span className="flex items-center gap-2">
            <PenLine size={16} /> Sign here
          </span>
        </span>
      ) : null}
      <div className="pointer-events-none absolute inset-x-6 bottom-9 border-t border-dashed border-neutral-300" />
      <button
        type="button"
        onClick={clear}
        className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-[12px] text-neutral-600 hover:bg-neutral-200"
      >
        <Eraser size={12} /> Clear
      </button>
    </div>
  );
}

/**
 * The signing form for any document. `doc` describes it:
 * { kicker, title, rows: [[label, value]], extra, confirm, done, back: { href, label }, button }
 */
export function SignForm({ token, doc, email, defaultName }) {
  const [signature, setSignature] = useState("");
  const [agree, setAgree] = useState(false);
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await signPayout(prev, fd);
    if (res?.ok) toast.success("Signed. A stamped copy is on its way to your email");
    else if (res?.message) toast.error(res.message);
    return res;
  }, null);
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
        <input type="hidden" name="signature" value={signature} />
        <input type="hidden" name="agree" value={agree ? "yes" : "no"} />

        <Field label="Your full name" htmlFor="name" error={errors.name}>
          <input id="name" name="name" defaultValue={defaultName} autoComplete="name" className={inputClass} aria-invalid={Boolean(errors.name) || undefined} />
        </Field>

        <Field label="Your signature" error={errors.signature}>
          <SignaturePad onChange={setSignature} invalid={Boolean(errors.signature)} />
        </Field>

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
