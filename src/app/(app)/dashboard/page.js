import { Suspense } from "react";
import { getWorkspace } from "@/lib/dal";
import { DashboardSkeleton } from "@/components/skeletons";
import { DashboardView } from "./dashboard-view";

export const metadata = { title: "Dashboard" };

async function Content() {
  const { transactions, accounts, today, fy } = await getWorkspace();
  return <DashboardView rows={transactions} accounts={accounts} today={today} fy={fy} />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Content />
    </Suspense>
  );
}
