import { Suspense } from "react";
import { getMembers, getPayouts, getWorkspace } from "@/lib/dal";
import { publicPayout } from "@/lib/payouts";
import { ChartSkeleton } from "@/components/skeletons";
import { ReportsView } from "./reports-view";

export const metadata = { title: "Reports" };

async function Content() {
  const [{ transactions, accounts, today }, payouts, members] = await Promise.all([getWorkspace(), getPayouts(), getMembers()]);
  return (
    <ReportsView
      rows={transactions}
      accounts={accounts}
      today={today}
      payouts={payouts.map((p) => publicPayout(p))}
      investors={members.map((m) => m.holder_name)}
    />
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <ChartSkeleton height={420} />
          <ChartSkeleton height={420} />
        </div>
      }
    >
      <Content />
    </Suspense>
  );
}
