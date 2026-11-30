"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, FileDown, HandCoins, Hourglass, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { date, inr, inrCompact } from "@/lib/format";
import { payoutKind, payoutTotals } from "@/lib/payouts";
import { downloadPdf } from "@/lib/download";
import { Badge, Button, Card, EmptyState, StatPill, StatStrip, buttonClass } from "@/components/ui";

const signedAt = (iso) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

function PdfButton({ url, label, variant = "ghost" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col items-end">
      <Button
        variant={variant}
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await downloadPdf(url);
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />} {label}
      </Button>
      {error ? <span className="mt-1 text-[11px] text-bad">{error}</span> : null}
    </span>
  );
}

function Amounts({ p }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] tabular">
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
  );
}

export function PortalView({ name, email, ownerName, payouts }) {
  const t = payoutTotals(payouts);
  const pending = payouts.filter((p) => p.status === "awaiting");
  const signed = payouts.filter((p) => p.status === "signed");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] text-muted">Payouts from {ownerName}</p>
          <h1 className="font-display text-[30px] leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">Hello, {name.split(" ")[0]}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/portal/password" className={buttonClass("ghost", "sm")}>
            <KeyRound size={14} /> Change password
          </Link>
          {payouts.length ? <PdfButton url="/api/payouts/pdf" label="Full statement" variant="outline" /> : null}
        </div>
      </div>

      <Card className="p-0">
        <div className="px-5 pb-4 pt-5 sm:px-6">
          <h2 className="font-display text-[20px] leading-tight text-ink">What you&apos;ve received</h2>
          <p className="mt-0.5 text-[13px] text-muted">Signed in as {email}</p>
        </div>
        <StatStrip
          stats={[
            { label: "Total received", value: inrCompact(t.total), sub: `${t.count} payout${t.count === 1 ? "" : "s"}` },
            { label: "EMI", value: inrCompact(t.emi), sub: "Loan instalments" },
            { label: "Profit", value: inrCompact(t.profit), sub: "Profit shares" },
            {
              label: "Signed",
              value: `${t.signed}/${t.count}`,
              pill: pending.length ? <StatPill tone="warn">{pending.length} to sign</StatPill> : t.count ? <StatPill tone="good">All signed</StatPill> : null,
            },
          ]}
        />
      </Card>

      {pending.length ? (
        <Card className="p-4 sm:p-5">
          <div className="mb-4 px-1">
            <h2 className="flex items-center gap-2 font-display text-[20px] leading-tight text-ink">
              <Hourglass size={18} strokeWidth={1.8} /> Waiting for your signature
            </h2>
            <p className="text-[13px] text-muted">Check the amount, then sign to confirm you received it.</p>
          </div>
          <ul className="flex flex-col gap-2">
            {pending.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 sm:flex-row sm:items-center sm:p-5">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] text-ink">
                    {payoutKind(p)} <span className="text-muted">· {date(p.pay_date)}</span>
                  </p>
                  <p className="truncate text-[12px] text-muted">
                    #{p.id}
                    {p.reference ? ` · ${p.reference}` : ""}
                    {p.notes ? ` · ${p.notes}` : ""}
                  </p>
                </div>
                <Amounts p={p} />
                <Link href={`/sign/${p.sign_token}`} className={buttonClass("primary", "md")}>
                  Review &amp; sign <ArrowRight size={16} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card className="p-4 sm:p-5">
        <div className="mb-4 px-1">
          <h2 className="flex items-center gap-2 font-display text-[20px] leading-tight text-ink">
            <ShieldCheck size={18} strokeWidth={1.8} /> Signed records
          </h2>
          <p className="text-[13px] text-muted">Everything you&apos;ve signed, date-wise. Download a stamped receipt any time.</p>
        </div>
        {signed.length ? (
          <ul className="flex flex-col gap-2">
            {signed.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 lg:flex-row lg:items-center lg:p-5">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] text-ink">
                    {payoutKind(p)} <span className="text-muted">· {date(p.pay_date)}</span>
                  </p>
                  <p className="truncate text-[12px] text-muted">
                    Signed {signedAt(p.signature.at)} as {p.signature.email} · code {p.signature.code}
                  </p>
                </div>
                <Amounts p={p} />
                <div className="flex items-center gap-1.5">
                  <Badge tone="good" icon={ShieldCheck}>
                    Signed
                  </Badge>
                  <PdfButton url={`/api/payouts/pdf?id=${p.id}`} label="Receipt" />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={HandCoins} title="Nothing signed yet" body="Payouts you sign show up here with a stamped receipt." />
        )}
      </Card>
    </div>
  );
}
