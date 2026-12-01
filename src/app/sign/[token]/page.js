import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { CircleAlert, ShieldCheck } from "lucide-react";
import { collections } from "@/lib/mongo";
import { getOwnerName, isOwnerSession, requireMember } from "@/lib/portal";
import { publicPayout } from "@/lib/payouts";
import { date } from "@/lib/format";
import { PortalFrame } from "@/components/portal-frame";
import { MemberChip } from "@/components/member-chip";
import { Card, IconTile, Skeleton, buttonClass } from "@/components/ui";
import { SignForm } from "./sign-form";

export const metadata = { title: "Sign payout" };

function Notice({ icon = CircleAlert, tone = "peach", title, body, action }) {
  return (
    <Card className="mx-auto max-w-[520px] p-7 text-center">
      <IconTile icon={icon} tone={tone} size="lg" className="mx-auto" />
      <h1 className="mt-5 font-display text-[24px] leading-tight text-ink">{title}</h1>
      <p className="mt-2 text-[14px] text-muted">{body}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </Card>
  );
}

async function Content({ params }) {
  await connection(); // always rendered per request (reads the database)
  const { token } = await params;
  const here = `/sign/${token}`;
  const switchHref = `/login?switch=1&next=${encodeURIComponent(here)}`;
  const { payouts } = await collections();
  const payout = /^[A-Za-z0-9_-]{20,64}$/.test(token)
    ? await payouts.findOne({ sign_token: token }, { projection: { _id: 0, "signature.image": 0 } })
    : null;

  if (!payout) {
    return <Notice title="This link isn't valid" body="It may have been replaced with a newer link. Ask for a new one, or open your payouts." action={<Link href="/portal" className={buttonClass("ink")}>My payouts</Link>} />;
  }

  if (await isOwnerSession()) {
    return (
      <Notice
        title="Log in as the recipient"
        body={`You're logged in as the owner. Only ${payout.recipient_email} can sign this payout.`}
        action={<Link href={switchHref} className={buttonClass("ink")}>Log in as recipient</Link>}
      />
    );
  }

  const member = await requireMember(here);
  if (member.id !== payout.member_id || member.owner_id !== payout.owner_id || member.email !== payout.recipient_email) {
    return (
      <Notice
        title="This payout is for someone else"
        body={`You're logged in as ${member.email}. It can only be signed by the person it was sent to.`}
        action={<Link href={switchHref} className={buttonClass("ink")}>Switch account</Link>}
      />
    );
  }

  const ownerName = await getOwnerName(payout.owner_id);
  const p = publicPayout(payout);
  if (p.signature) {
    return (
      <Notice
        icon={ShieldCheck}
        tone="mint"
        title="Signed"
        body={`You signed this payout of ${date(p.pay_date)} as ${p.signature.email}. Verification code ${p.signature.code}.`}
        action={<Link href="/portal/payouts" className={buttonClass("ink")}>Go to my payouts</Link>}
      />
    );
  }
  return <SignForm token={token} payout={p} ownerName={ownerName} email={member.email} defaultName={member.holder_name} />;
}

export default function SignPage({ params }) {
  return (
    <PortalFrame
      right={
        <Suspense fallback={null}>
          <MemberChip />
        </Suspense>
      }
    >
      <Suspense fallback={<Skeleton className="mx-auto h-[560px] max-w-[640px] rounded-[24px]" />}>
        <Content params={params} />
      </Suspense>
    </PortalFrame>
  );
}
