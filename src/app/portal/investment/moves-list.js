"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, FileDown, Loader2 } from "lucide-react";
import { date, inr } from "@/lib/format";
import { volumeTotals } from "@/lib/volume";
import { downloadPdf } from "@/lib/download";
import { Badge, Button, Card, EmptyState, buttonClass, cn } from "@/components/ui";
import { PayoutStatusBadge } from "@/app/(app)/payouts/payouts-view";

function Pdf({ id }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col items-end">
      <Button
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await downloadPdf(`/api/volume/pdf?id=${id}`);
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />} Certificate
      </Button>
      {error ? <span className="mt-1 text-[11px] text-bad">{error}</span> : null}
    </span>
  );
}

function Statement() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await downloadPdf("/api/investors/pdf");
        } catch {
          // shown as a toast
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />} Statement
    </Button>
  );
}

/** The investor's volume: now, in, returned, and every movement with its signature. */
export function MovesList({ moves, ownerName }) {
  const v = volumeTotals(moves);
  return (
    <>
      <Card className="p-6">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[13px] text-muted">Your volume with {ownerName}</p>
          <Statement />
        </div>
        <p className="mt-1 font-display text-[44px] leading-none tracking-[-0.03em] text-ink tabular">{inr(v.balance)}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
          <span className="rounded-full bg-tile-blue px-3 py-1 text-tile-blue-fg tabular">{inr(v.invested)} invested</span>
          <span className="rounded-full bg-tile-peach px-3 py-1 text-tile-peach-fg tabular">{inr(v.returned)} returned to you</span>
          {v.awaiting ? <Badge tone="warn">{v.awaiting} waiting for your signature</Badge> : null}
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="mb-4 px-1">
          <h2 className="font-display text-[20px] leading-tight text-ink">Volume record</h2>
          <p className="text-[13px] text-muted">Each time money came in or was returned to you. Sign each one to confirm it.</p>
        </div>
        {moves.length ? (
          <ul className="flex flex-col gap-2">
            {moves.map((m) => {
              const isIn = m.kind === "in";
              return (
                <li key={m.id} className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 sm:flex-row sm:items-center sm:p-5">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", isIn ? "bg-tile-blue text-tile-blue-fg" : "bg-tile-peach text-tile-peach-fg")}>
                      {isIn ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[15px] text-ink">
                        {isIn ? "You invested" : "Returned to you"} <span className="text-muted">· {date(m.date)}</span>
                      </p>
                      <p className="truncate text-[12px] text-muted">
                        Volume after {inr(m.balance)}
                        {m.note ? ` · ${m.note}` : ""}
                        {m.signature ? ` · code ${m.signature.code}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className={cn("font-display text-[19px] tabular", isIn ? "text-info" : "text-bad")}>
                    {isIn ? "+" : "−"}
                    {inr(m.amount)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {m.status === "awaiting" ? (
                      <Link href={`/sign/${m.sign_token}`} className={buttonClass("primary", "sm")}>
                        Review &amp; sign <ArrowRight size={14} />
                      </Link>
                    ) : (
                      <PayoutStatusBadge status={m.status} />
                    )}
                    {m.status === "signed" ? <Pdf id={m.id} /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={ArrowDownLeft} title="No volume recorded yet" body={`${ownerName} records the money you invest and any returned to you here.`} />
        )}
      </Card>
    </>
  );
}
