import { Suspense } from "react";
import { connection } from "next/server";
import { CircleAlert, ShieldCheck, ShieldX } from "lucide-react";
import { collections } from "@/lib/mongo";
import { signatureIntact } from "@/lib/signing";
import { payoutKind, payoutTotal } from "@/lib/payouts";
import { date, inr } from "@/lib/format";
import { getOwnerName } from "@/lib/portal";
import { PortalFrame } from "@/components/portal-frame";
import { Card, IconTile, Skeleton } from "@/components/ui";

export const metadata = { title: "Verify a signature" };

/** m•••r@example.com */
const maskEmail = (e) => {
  const [user, domain] = String(e).split("@");
  return `${user.slice(0, 1)}•••${user.length > 1 ? user.slice(-1) : ""}@${domain}`;
};

async function Content({ params }) {
  await connection(); // always rendered per request (reads the database)
  const raw = decodeURIComponent((await params).code).toUpperCase().replace(/[^A-F0-9]/g, "");
  const code = raw.length === 12 ? raw.replace(/(.{4})(?=.)/g, "$1-") : null;
  const { payouts, volume_moves } = await collections();
  let type = "payout";
  let payout = code ? await payouts.findOne({ "signature.code": code }, { projection: { _id: 0 } }) : null;
  if (!payout && code) {
    type = "volume";
    payout = await volume_moves.findOne({ "signature.code": code }, { projection: { _id: 0 } });
  }

  if (!payout) {
    return (
      <Card className="mx-auto max-w-[520px] p-7 text-center">
        <IconTile icon={CircleAlert} tone="peach" size="lg" className="mx-auto" />
        <h1 className="mt-5 font-display text-[24px] text-ink">No signed record with this code</h1>
        <p className="mt-2 text-[14px] text-muted">Check the code on the receipt. It looks like A1B2-C3D4-E5F6.</p>
      </Card>
    );
  }

  const intact = signatureIntact(payout, type);
  const ownerName = await getOwnerName(payout.owner_id);
  const sig = payout.signature;
  const isReturn = payout.kind === "return";
  const head =
    type === "payout"
      ? [
          ["Paid by", ownerName],
          ["Paid to", payout.holder_name],
          ["Date paid", date(payout.pay_date)],
          ["Covers", payoutKind(payout)],
          ["Amount", inr(payoutTotal(payout), { decimals: true })],
        ]
      : [
          ["Investor", payout.holder_name],
          [isReturn ? "Returned by" : "Received by", ownerName],
          ["Type", isReturn ? "Volume returned" : "Money in"],
          ["Date", date(payout.date)],
          ["Amount", inr(payout.amount, { decimals: true })],
        ];
  const rows = [
    ...head,
    ["Signed by", sig.name],
    ["Login email", maskEmail(sig.email)],
    ["Signed at", new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "medium" }).format(new Date(sig.at)) + " IST"],
  ];

  return (
    <Card className="mx-auto max-w-[560px] p-7">
      <div className="text-center">
        <IconTile icon={intact ? ShieldCheck : ShieldX} tone={intact ? "mint" : "rose"} size="lg" className="mx-auto" />
        <h1 className="mt-5 font-display text-[26px] leading-tight text-ink">{intact ? (type === "payout" ? "Genuine signed payout" : "Genuine signed investment record") : "Changed after signing"}</h1>
        <p className="mt-2 text-[14px] text-muted">
          {intact
            ? "This receipt was signed by the person logged in with the email below, and nothing has changed since."
            : "The record no longer matches what was signed. Don't rely on this receipt."}
        </p>
        <p className="mt-4 inline-block rounded-xl bg-surface-3 px-3 py-2 font-display text-[16px] tracking-wider text-ink">{code}</p>
      </div>
      <dl className="mt-6 divide-y divide-line rounded-2xl border border-line text-[14px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right text-ink tabular">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export default function VerifyPage({ params }) {
  return (
    <PortalFrame home="/login">
      <Suspense fallback={<Skeleton className="mx-auto h-[520px] max-w-[560px] rounded-[24px]" />}>
        <Content params={params} />
      </Suspense>
    </PortalFrame>
  );
}
