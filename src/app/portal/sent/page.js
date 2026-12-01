import { Suspense } from "react";
import { getPortalData } from "@/lib/portal";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { EntriesModule } from "../entries-module";

export const metadata = { title: "Money sent" };

async function Content() {
  const { entries, ownerName, today } = await getPortalData("/portal/sent");
  const first = ownerName.split(" ")[0];
  return (
    <FadeIn>
      <div className="mb-4">
        <p className="text-[13px] text-muted">Shared with {ownerName}</p>
        <h1 className="font-display text-[30px] leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">Money sent to {first}</h1>
      </div>
      <EntriesModule
        kind="transfer"
        ownerFirst={first}
        entries={entries}
        today={today}
        title="Add money you sent"
        hint={`How much you sent ${first} this month. Add each transfer, or one total for the month.`}
        emptyTitle="Nothing sent yet"
        emptyBody={`Add the money you send ${first} each month.`}
      />
    </FadeIn>
  );
}

export default function PortalSentPage() {
  return (
    <Suspense fallback={<CardsSkeleton count={2} />}>
      <Content />
    </Suspense>
  );
}
