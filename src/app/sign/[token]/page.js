import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { CircleAlert, ShieldCheck } from "lucide-react";
import { collections } from "@/lib/mongo";
import { getOwnerName, getSavedSignature, isOwnerSession, requireMember } from "@/lib/portal";
import { payoutKind, publicPayout } from "@/lib/payouts";
import { MOVE_KINDS } from "@/lib/volume";
import { balanceAfterMove } from "@/lib/notify";
import { date, inr } from "@/lib/format";
import { PortalFrame } from "@/components/portal-frame";
import { MemberChip } from "@/components/member-chip";
import { Card, IconTile, Skeleton, buttonClass } from "@/components/ui";
import { SignForm } from "./sign-form";

export const metadata = { title: "Sign" };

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

/** What the form shows and the person confirms, for a payout or a volume movement. */
function describe(type, d, ownerName) {
  if (type === "payout") {
    const p = publicPayout(d);
    return {
      kicker: `Payment receipt #${p.id} from ${ownerName}`,
      title: `Confirm you received ${inr(p.total)}`,
      rows: [
        ["Date paid", date(p.pay_date)],
        ["Covers", payoutKind(p)],
        ["EMI", p.emi_amount > 0 ? inr(p.emi_amount, { decimals: true }) : "—"],
        ["Profit", p.profit_amount > 0 ? inr(p.profit_amount, { decimals: true }) : "—"],
      ],
      extra: [p.reference ? `Reference ${p.reference}` : null, p.notes].filter(Boolean).join(" · ") || null,
      confirm: `I confirm I received ${inr(p.total, { decimals: true })} (${payoutKind(p)}) from ${ownerName} on ${date(p.pay_date)}, and that I'm signing this myself.`,
      done: `You confirmed receiving ${inr(p.total)} on ${date(p.pay_date)}. It's now in your signed records.`,
      back: { href: "/portal/payouts", label: "Go to my payouts" },
      button: "Sign receipt",
      signedText: `You signed this payout of ${date(p.pay_date)}`,
    };
  }
  const k = MOVE_KINDS[d.kind];
  const amount = inr(d.amount, { decimals: true });
  return {
    kicker: `Investment record #${d.id} with ${ownerName}`,
    title: k.title(inr(d.amount)),
    rows: [
      ["Date", date(d.date)],
      ["Type", d.kind === "return" ? "Volume returned" : "Money in"],
      ["Amount", amount],
      ["Volume after", d.balanceAfter != null ? inr(d.balanceAfter) : "—"],
    ],
    extra: d.note || null,
    confirm: k.confirm(amount, ownerName, date(d.date)),
    done: d.kind === "return" ? `You confirmed getting ${inr(d.amount)} back on ${date(d.date)}.` : `You confirmed investing ${inr(d.amount)} on ${date(d.date)}.`,
    back: { href: "/portal/investment", label: "Go to my investment" },
    button: "Sign record",
    signedText: `You signed this record of ${date(d.date)}`,
  };
}

async function Content({ params }) {
  await connection(); // always rendered per request (reads the database)
  const { token } = await params;
  const here = `/sign/${token}`;
  const switchHref = `/login?switch=1&next=${encodeURIComponent(here)}`;
  const { payouts, volume_moves } = await collections();
  const valid = /^[A-Za-z0-9_-]{20,64}$/.test(token);
  const projection = { projection: { _id: 0, "signature.image": 0 } };
  let type = "payout";
  let d = valid ? await payouts.findOne({ sign_token: token }, projection) : null;
  if (!d && valid) {
    type = "volume";
    d = await volume_moves.findOne({ sign_token: token }, projection);
  }

  if (!d) {
    return <Notice title="This link isn't valid" body="It may have been replaced with a newer link. Ask for a new one, or open your portal." action={<Link href="/portal" className={buttonClass("ink")}>My portal</Link>} />;
  }

  if (await isOwnerSession()) {
    return (
      <Notice
        title="Log in as the investor"
        body={`You're logged in as the owner. Only ${d.recipient_email} can sign this.`}
        action={<Link href={switchHref} className={buttonClass("ink")}>Log in as investor</Link>}
      />
    );
  }

  const member = await requireMember(here);
  if (member.id !== d.member_id || member.owner_id !== d.owner_id || member.email !== d.recipient_email) {
    return (
      <Notice
        title="This is for someone else"
        body={`You're logged in as ${member.email}. It can only be signed by the person it was sent to.`}
        action={<Link href={switchHref} className={buttonClass("ink")}>Switch account</Link>}
      />
    );
  }

  const ownerName = await getOwnerName(d.owner_id);
  if (type === "volume") d.balanceAfter = await balanceAfterMove(d);
  const doc = describe(type, d, ownerName);
  if (d.signature) {
    return (
      <Notice
        icon={ShieldCheck}
        tone="mint"
        title="Signed"
        body={`${doc.signedText} as ${d.signature.email}. Verification code ${d.signature.code}.`}
        action={<Link href={doc.back.href} className={buttonClass("ink")}>{doc.back.label}</Link>}
      />
    );
  }
  const saved = await getSavedSignature(member.id);
  return <SignForm token={token} doc={doc} email={member.email} defaultName={member.holder_name} saved={saved} />;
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
