import { Suspense } from "react";
import { getMembers, getPayouts, getWorkspace } from "@/lib/dal";
import { publicPayout } from "@/lib/payouts";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { PayoutsView } from "./payouts-view";

export const metadata = { title: "Payouts" };

async function Content() {
  const [{ accounts, today }, payouts, members] = await Promise.all([getWorkspace(), getPayouts(), getMembers()]);
  // People with accounts, a login, or payout records (so leftovers can be cleaned up).
  const holders = [...new Set([...accounts.map((a) => a.holder_name), ...members.map((m) => m.holder_name), ...payouts.map((p) => p.holder_name)])].sort((a, b) =>
    a.localeCompare(b),
  );
  const people = members.map(({ holder_name, email, has_login, must_change_password, last_login_at }) => ({
    holder_name,
    email,
    has_login: Boolean(has_login),
    must_change_password: Boolean(must_change_password),
    last_login_at: last_login_at ?? null,
  }));
  return (
    <FadeIn>
      <PayoutsView
        payouts={payouts.map((p) => publicPayout(p, { withToken: true }))}
        members={people}
        holders={holders}
        accountHolders={[...new Set(accounts.map((a) => a.holder_name.toLowerCase()))]}
        today={today}
      />
    </FadeIn>
  );
}

export default function PayoutsPage() {
  return (
    <Suspense fallback={<CardsSkeleton count={3} />}>
      <Content />
    </Suspense>
  );
}
