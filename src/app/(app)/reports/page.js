import { Suspense } from "react";
import { getWorkspace } from "@/lib/dal";
import { ChartSkeleton } from "@/components/skeletons";
import { ReportsView } from "./reports-view";

export const metadata = { title: "Reports" };

async function Content() {
  const { transactions, accounts, today } = await getWorkspace();
  return <ReportsView rows={transactions} accounts={accounts} today={today} />;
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
