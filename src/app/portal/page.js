import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, CreditCard, Hourglass, Send } from "lucide-react";
import { getPortalData } from "@/lib/portal";
import { payoutStatus } from "@/lib/payouts";
import { ledgerTotals, monthlyLedger } from "@/lib/ledger";
import { volumeTotals } from "@/lib/volume";
import { inr, inrCompact } from "@/lib/format";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { LedgerTable } from "@/components/ledger";
import { Card, StatPill, StatStrip, buttonClass } from "@/components/ui";

export const metadata = { title: "Overview" };

async function Content() {
  const { member, payouts, entries, moves, ownerName, today } = await getPortalData("/portal");
  const v = volumeTotals(moves);
  const rows = monthlyLedger({ payouts, entries });
  const t = ledgerTotals(rows);
  const pending = payouts.filter((p) => payoutStatus(p) === "awaiting");
  const thisMonth = today.slice(0, 7);
  const now = rows.find((r) => r.month === thisMonth) ?? { sent: 0, charges: 0 };

  return (
    <FadeIn>
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[13px] text-muted">Investor portal · {ownerName}</p>
          <h1 className="font-display text-[30px] leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">
            Hello, {member.holder_name.split(" ")[0]}
          </h1>
        </div>

        {v.awaiting ? (
          <Link
            href="/portal/investment"
            className="flex items-center gap-3 rounded-[20px] bg-warn-bg px-5 py-4 text-warn transition-opacity hover:opacity-90"
          >
            <Hourglass size={18} />
            <span className="flex-1 text-[14px]">
              {v.awaiting} investment record{v.awaiting === 1 ? " is" : "s are"} waiting for your signature.
            </span>
            <ArrowRight size={16} />
          </Link>
        ) : null}

        {pending.length ? (
          <Link
            href="/portal/payouts"
            className="flex items-center gap-3 rounded-[20px] bg-warn-bg px-5 py-4 text-warn transition-opacity hover:opacity-90"
          >
            <Hourglass size={18} />
            <span className="flex-1 text-[14px]">
              {pending.length} payout{pending.length === 1 ? " is" : "s are"} waiting for your signature.
            </span>
            <ArrowRight size={16} />
          </Link>
        ) : null}

        <Card className="p-0">
          <div className="px-5 pb-4 pt-5 sm:px-6">
            <h2 className="font-display text-[20px] leading-tight text-ink">Your account</h2>
            <p className="mt-0.5 text-[13px] text-muted">Signed in as {member.email}</p>
          </div>
          <StatStrip
            stats={[
              {
                label: "Investment volume",
                value: v.count ? inrCompact(v.balance) : "—",
                sub: v.count ? (v.returned ? `${inrCompact(v.invested)} in · ${inrCompact(v.returned)} returned` : `${inrCompact(v.invested)} invested`) : "Nothing recorded yet",
              },
              { label: "EMI + profit received", value: inrCompact(t.emi + t.profit), sub: `${inrCompact(t.emi)} EMI · ${inrCompact(t.profit)} profit` },
              { label: "Money sent", value: inrCompact(t.sent), pill: <StatPill>{inrCompact(now.sent)} this month</StatPill> },
              { label: "Card charges", value: inrCompact(t.charges), pill: <StatPill>{inrCompact(now.charges)} this month</StatPill> },
            ]}
          />
        </Card>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/portal/sent" className="group flex items-center gap-4 rounded-[20px] border border-line bg-surface p-5 transition-colors hover:border-line-strong">
            <span className="grid size-11 place-items-center rounded-[14px] bg-tile-blue text-tile-blue-fg">
              <Send size={20} strokeWidth={1.7} />
            </span>
            <span className="flex-1">
              <span className="block text-[15px] text-ink">Add money sent</span>
              <span className="block text-[12px] text-muted">What you sent {ownerName} this month</span>
            </span>
            <ArrowRight size={16} className="text-muted transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link href="/portal/charges" className="group flex items-center gap-4 rounded-[20px] border border-line bg-surface p-5 transition-colors hover:border-line-strong">
            <span className="grid size-11 place-items-center rounded-[14px] bg-tile-rose text-tile-rose-fg">
              <CreditCard size={20} strokeWidth={1.7} />
            </span>
            <span className="flex-1">
              <span className="block text-[15px] text-ink">Add card charges</span>
              <span className="block text-[12px] text-muted">Credit card charges you paid this month</span>
            </span>
            <ArrowRight size={16} className="text-muted transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-end justify-between gap-3 px-1">
            <div>
              <h2 className="font-display text-[20px] leading-tight text-ink">Month by month</h2>
              <p className="text-[13px] text-muted">Latest 6 months. {ownerName} sees the same numbers.</p>
            </div>
            <Link href="/portal/investment" className={buttonClass("ghost", "sm")}>
              All months <ArrowRight size={14} />
            </Link>
          </div>
          <LedgerTable rows={rows.slice(0, 6)} sentLabel={`Sent to ${ownerName.split(" ")[0]}`} />
        </Card>
        <p className="text-center text-[12px] text-muted">Totals so far: {inr(t.sent)} sent · {inr(t.charges)} card charges</p>
      </div>
    </FadeIn>
  );
}

export default function PortalHome() {
  return (
    <Suspense fallback={<CardsSkeleton count={3} />}>
      <Content />
    </Suspense>
  );
}
