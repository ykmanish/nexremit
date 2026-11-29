import { Suspense } from "react";
import { getWorkspace } from "@/lib/dal";
import { ChartSkeleton } from "@/components/skeletons";
import { RecordForm } from "./record-form";

export const metadata = { title: "Add record" };

async function Content() {
  const { accounts, today } = await getWorkspace();
  return <RecordForm accounts={accounts} today={today} />;
}

// The title and description live in the navbar (see NAV in app-shell.js).
export default function NewRecordPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <ChartSkeleton height={420} />
          <ChartSkeleton height={220} />
        </div>
      }
    >
      <Content />
    </Suspense>
  );
}
