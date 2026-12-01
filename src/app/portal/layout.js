import { Suspense } from "react";
import { PortalShell } from "@/components/portal-shell";
import { MemberChip } from "@/components/member-chip";

export default function PortalLayout({ children }) {
  return (
    <PortalShell
      user={
        <Suspense fallback={<span className="skeleton block size-9 rounded-full" />}>
          <MemberChip />
        </Suspense>
      }
    >
      {children}
    </PortalShell>
  );
}
