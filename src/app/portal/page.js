import { Suspense } from "react";
import { getMemberPayouts, getOwnerName, requireMember } from "@/lib/portal";
import { publicPayout } from "@/lib/payouts";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { PortalView } from "./portal-view";

export const metadata = { title: "My payouts" };

async function Content() {
  const member = await requireMember("/portal");
  const [payouts, ownerName] = await Promise.all([getMemberPayouts(member), getOwnerName(member.owner_id)]);
  return (
    <FadeIn>
      <PortalView
        name={member.holder_name}
        email={member.email}
        ownerName={ownerName}
        payouts={payouts.map((p) => publicPayout(p, { withToken: !p.signature }))}
      />
    </FadeIn>
  );
}

export default function PortalPage() {
  return (
    <Suspense fallback={<CardsSkeleton count={3} />}>
      <Content />
    </Suspense>
  );
}
