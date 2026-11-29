import { Suspense } from "react";
import { getWorkspace } from "@/lib/dal";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { AccountsView } from "./accounts-view";

export const metadata = { title: "Remittance accounts" };

async function Content() {
  const { accounts, fy, transactions, today } = await getWorkspace();
  return (
    <FadeIn>
      <AccountsView accounts={accounts} fy={fy} rows={transactions} today={today} />
    </FadeIn>
  );
}

export default function AccountsPage() {
  return (
    <Suspense
      fallback={<CardsSkeleton count={3} />}
    >
      <Content />
    </Suspense>
  );
}
