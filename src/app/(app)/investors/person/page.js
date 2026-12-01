import { Suspense } from "react";
import Link from "next/link";
import { UserRound } from "lucide-react";
import { getMemberEntries, getMembers, getPayouts, getVolumeMoves, getWorkspace } from "@/lib/dal";
import { publicMove, withRunningBalance } from "@/lib/volume";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { InvestorDetail } from "./investor-detail";
import { Card, EmptyState, buttonClass } from "@/components/ui";

export const metadata = { title: "Investor" };

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/** Shown when the investor was deleted (or never existed), instead of an error page. */
function Gone() {
  return (
    <Card>
      <EmptyState
        icon={UserRound}
        title="This investor isn't here any more"
        body="They may have just been deleted. Go back to see everyone else."
        action={
          <Link href="/investors" className={buttonClass("primary")}>
            All investors
          </Link>
        }
      />
    </Card>
  );
}

async function Content({ searchParams }) {
  const raw = String((await searchParams)?.name ?? "").trim();
  if (!raw) return <Gone />;
  const [{ accounts, today }, payouts, members, entries, moves] = await Promise.all([
    getWorkspace(),
    getPayouts(),
    getMembers(),
    getMemberEntries(),
    getVolumeMoves(),
  ]);
  const member = members.find((m) => same(m.holder_name, raw));
  const account = accounts.find((a) => same(a.holder_name, raw));
  if (!member && !account) return <Gone />;
  const name = member?.holder_name ?? account.holder_name;

  // Each movement with the volume right after it, newest first.
  const mine = withRunningBalance(moves.filter((m) => same(m.holder_name, name)))
    .map((m) => ({ ...publicMove(m, { withToken: true }), balance: m.balance }))
    .reverse();

  return (
    <FadeIn>
      <InvestorDetail
        name={name}
        today={today}
        hasAccounts={Boolean(account)}
        member={
          member
            ? { holder_name: member.holder_name, email: member.email ?? null, has_login: Boolean(member.has_login), must_change_password: Boolean(member.must_change_password) }
            : null
        }
        moves={mine}
        entries={entries
          .filter((e) => same(e.holder_name, name))
          .map(({ id, kind, month, amount, note, created_at }) => ({ id, kind, month, amount, note, created_at }))}
        payouts={payouts
          .filter((p) => same(p.holder_name, name))
          .map(({ id, pay_date, emi_amount, profit_amount }) => ({ id, pay_date, emi_amount, profit_amount }))}
      />
    </FadeIn>
  );
}

export default function InvestorPage({ searchParams }) {
  return (
    <Suspense fallback={<CardsSkeleton count={3} />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
