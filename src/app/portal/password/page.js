import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/portal";
import { safeNext } from "@/lib/next-path";
import { otpRequired, passwordUnlocked } from "@/lib/notify";
import { Skeleton } from "@/components/ui";
import { PasswordForm } from "./password-form";

export const metadata = { title: "Set your password" };

async function Content({ searchParams }) {
  const member = await currentMember();
  if (!member) redirect("/api/auth/signout?next=/portal");
  const next = safeNext((await searchParams)?.next, "/portal");
  const firstLogin = Boolean(member.must_change_password);
  const needsCode = firstLogin && otpRequired();
  return (
    <PasswordForm
      firstLogin={firstLogin}
      startStep={needsCode && !passwordUnlocked(member) ? "code" : "password"}
      email={member.email}
      next={next}
    />
  );
}

export default function PasswordPage({ searchParams }) {
  return (
    <div className="mx-auto max-w-[420px] pt-4 sm:pt-10">
      <Suspense fallback={<Skeleton className="h-[420px] rounded-[24px]" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
