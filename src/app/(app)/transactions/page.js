import { Suspense } from "react";
import { getWorkspace } from "@/lib/dal";
import { FadeIn } from "@/components/motion";
import { TableSkeleton } from "@/components/skeletons";
import { TransactionsView } from "./transactions-view";

export const metadata = { title: "Transactions" };

async function Content() {
  const { transactions, accounts, today } = await getWorkspace();
  return (
    <FadeIn>
      <TransactionsView rows={transactions} accounts={accounts} today={today} />
    </FadeIn>
  );
}

// The title and "New record" button live in the navbar (see NAV in app-shell.js).
export default function TransactionsPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Content />
    </Suspense>
  );
}
