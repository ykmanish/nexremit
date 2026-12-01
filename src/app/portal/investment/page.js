import { Suspense } from "react";
import { getPortalData } from "@/lib/portal";
import { monthlyLedger } from "@/lib/ledger";
import { publicMove, withRunningBalance } from "@/lib/volume";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { LedgerTable } from "@/components/ledger";
import { Card } from "@/components/ui";
import { MovesList } from "./moves-list";

export const metadata = { title: "Investment" };

async function Content() {
  const { payouts, entries, moves, ownerName } = await getPortalData("/portal/investment");
  const rows = monthlyLedger({ payouts, entries });
  // Newest first, each with the volume right after it. Tokens only for ones waiting to be signed.
  const list = withRunningBalance(moves)
    .map((m) => ({ ...publicMove(m, { withToken: !m.signature }), balance: m.balance }))
    .reverse();
  return (
    <FadeIn>
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[13px] text-muted">Your money with {ownerName}</p>
          <h1 className="font-display text-[30px] leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">Investment</h1>
        </div>
        <MovesList moves={list} ownerName={ownerName} />
        <Card className="p-4 sm:p-5">
          <div className="mb-3 px-1">
            <h2 className="font-display text-[20px] leading-tight text-ink">Month by month</h2>
            <p className="text-[13px] text-muted">Money you sent and card charges you added, next to the EMI and profit paid to you.</p>
          </div>
          <LedgerTable rows={rows} sentLabel={`Sent to ${ownerName.split(" ")[0]}`} />
        </Card>
      </div>
    </FadeIn>
  );
}

export default function PortalInvestmentPage() {
  return (
    <Suspense fallback={<CardsSkeleton count={2} />}>
      <Content />
    </Suspense>
  );
}
