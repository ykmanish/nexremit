import { Suspense } from "react";
import { getPortalData } from "@/lib/portal";
import { CardsSkeleton } from "@/components/skeletons";
import { FadeIn } from "@/components/motion";
import { EntriesModule } from "../entries-module";

export const metadata = { title: "Card charges" };

async function Content() {
  const { entries, ownerName, today } = await getPortalData("/portal/charges");
  return (
    <FadeIn>
      <div className="mb-4">
        <p className="text-[13px] text-muted">Shared with {ownerName}</p>
        <h1 className="font-display text-[30px] leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">Card charges</h1>
      </div>
      <EntriesModule
        kind="card_charge"
        entries={entries}
        today={today}
        title="Add this month's charges"
        hint="Credit card charges you paid. Add one line per charge, or one total for the month."
        emptyTitle="No card charges yet"
        emptyBody="Add the credit card charges you pay each month."
      />
    </FadeIn>
  );
}

export default function PortalChargesPage() {
  return (
    <Suspense fallback={<CardsSkeleton count={2} />}>
      <Content />
    </Suspense>
  );
}
