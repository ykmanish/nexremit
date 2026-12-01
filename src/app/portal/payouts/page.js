import { Suspense } from "react";
import { getPortalData } from "@/lib/portal";
import { publicPayout } from "@/lib/payouts";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { PortalView } from "./portal-view";

export const metadata = { title: "Payouts" };

async function Content() {
  const { member, payouts, ownerName } = await getPortalData("/portal/payouts");
  return (
    <FadeIn>
      <PortalView email={member.email} ownerName={ownerName} payouts={payouts.map((p) => publicPayout(p, { withToken: !p.signature }))} />
    </FadeIn>
  );
}

export default function PortalPayoutsPage() {
  return (
    <Suspense fallback={<CardsSkeleton count={3} />}>
      <Content />
    </Suspense>
  );
}
