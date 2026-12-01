import { Suspense } from "react";
import { getMemberEntries, getMembers, getPayouts, getWorkspace } from "@/lib/dal";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { InvestorsView } from "./investors-view";

export const metadata = { title: "Investors" };

async function Content() {
  const [{ accounts, today }, payouts, members, entries] = await Promise.all([getWorkspace(), getPayouts(), getMembers(), getMemberEntries()]);
  const names = [...new Set([...accounts.map((a) => a.holder_name), ...members.map((m) => m.holder_name)])].sort((a, b) => a.localeCompare(b));
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();

  // One slim record per person: volume, their entries and the payouts made to them.
  const people = names.map((name) => {
    const m = members.find((x) => same(x.holder_name, name));
    return {
      name,
      email: m?.has_login ? m.email : null,
      hasLogin: Boolean(m?.has_login),
      volume: m?.volume ?? null,
      volumeNote: m?.volume_note ?? null,
      volumeUpdatedAt: m?.volume_updated_at ?? null,
      volumeHistory: m?.volume_history ?? [],
      entries: entries
        .filter((e) => same(e.holder_name, name))
        .map(({ id, kind, month, amount, note, created_at }) => ({ id, kind, month, amount, note, created_at })),
      payouts: payouts
        .filter((p) => same(p.holder_name, name))
        .map(({ id, pay_date, emi_amount, profit_amount }) => ({ id, pay_date, emi_amount, profit_amount })),
    };
  });

  return (
    <FadeIn>
      <InvestorsView people={people} today={today} />
    </FadeIn>
  );
}

export default function InvestorsPage() {
  return (
    <Suspense fallback={<CardsSkeleton count={3} />}>
      <Content />
    </Suspense>
  );
}
