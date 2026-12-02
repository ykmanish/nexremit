import { Suspense } from "react";
import { getSavedSignature, requireMember } from "@/lib/portal";
import { FadeIn } from "@/components/motion";
import { Skeleton } from "@/components/ui";
import { SignatureManager } from "./signature-manager";

export const metadata = { title: "My signature" };

async function Content() {
  const member = await requireMember("/portal/signature");
  const saved = await getSavedSignature(member.id);
  return (
    <FadeIn>
      <SignatureManager saved={saved} name={member.holder_name} />
    </FadeIn>
  );
}

export default function SignaturePage() {
  return (
    <div className="mx-auto max-w-[640px]">
      <Suspense fallback={<Skeleton className="mt-16 h-[420px] rounded-[24px]" />}>
        <Content />
      </Suspense>
    </div>
  );
}
