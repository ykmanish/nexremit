import { Suspense } from "react";
import { PortalFrame } from "@/components/portal-frame";
import { MemberChip } from "@/components/member-chip";

export default function PortalLayout({ children }) {
  return (
    <PortalFrame
      right={
        <Suspense fallback={<span className="skeleton size-9 rounded-full" />}>
          <MemberChip />
        </Suspense>
      }
    >
      {children}
    </PortalFrame>
  );
}
