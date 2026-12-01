import { Suspense } from "react";
import { getMemberEntries, getMembers, getPayouts, getVolumeMoves, getWorkspace } from "@/lib/dal";
import { ledgerTotals, monthlyLedger } from "@/lib/ledger";
import { volumeTotals } from "@/lib/volume";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { InvestorsView } from "./investors-view";

export const metadata = { title: "Investors" };

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

async function Content() {
  const [{ accounts, today }, payouts, members, entries, moves] = await Promise.all([
    getWorkspace(),
    getPayouts(),
    getMembers(),
    getMemberEntries(),
    getVolumeMoves(),
  ]);
  const names = [...new Set([...accounts.map((a) => a.holder_name), ...members.map((m) => m.holder_name)])].sort((a, b) => a.localeCompare(b));
  const thisMonth = today.slice(0, 7);

  // One small summary per investor for the cards.
  const people = names.map((name) => {
    const m = members.find((x) => same(x.holder_name, name));
    const mine = moves.filter((x) => same(x.holder_name, name));
    const v = volumeTotals(mine);
    const rows = monthlyLedger({ payouts: payouts.filter((p) => same(p.holder_name, name)), entries: entries.filter((e) => same(e.holder_name, name)) });
    const t = ledgerTotals(rows);
    const month = rows.find((r) => r.month === thisMonth);
    const last = mine[0];
    return {
      name,
      email: m?.has_login ? m.email : null,
      hasLogin: Boolean(m?.has_login),
      hasAccounts: accounts.some((a) => same(a.holder_name, name)),
      volume: v.balance,
      invested: v.invested,
      returned: v.returned,
      moves: v.count,
      awaiting: v.awaiting,
      unsigned: v.count - v.signed,
      sent: t.sent,
      charges: t.charges,
      paid: t.emi + t.profit,
      sentThisMonth: month?.sent ?? 0,
      lastMove: last ? { kind: last.kind, amount: last.amount, date: last.date } : null,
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
