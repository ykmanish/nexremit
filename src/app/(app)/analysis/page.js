import { Suspense } from "react";
import { getWorkspace } from "@/lib/dal";
import { ChartSkeleton, SummarySkeleton } from "@/components/skeletons";
import { AnalysisView } from "./analysis-view";

export const metadata = { title: "Profit analysis" };

async function Content() {
  const { transactions, accounts, today } = await getWorkspace();
  return <AnalysisView rows={transactions} accounts={accounts} today={today} />;
}

export default function AnalysisPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4">
          <SummarySkeleton />
          <div className="grid gap-4 xl:grid-cols-3">
            <ChartSkeleton className="xl:col-span-2" />
            <ChartSkeleton />
          </div>
        </div>
      }
    >
      <Content />
    </Suspense>
  );
}
