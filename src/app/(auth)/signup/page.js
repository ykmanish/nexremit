import Link from "next/link";
import { Lock } from "lucide-react";
import { SIGNUPS_OPEN } from "@/lib/config";
import { buttonClass } from "@/components/ui";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Sign up" };

export default function SignupPage() {
  if (SIGNUPS_OPEN) return <AuthForm mode="signup" signupsOpen />;
  return (
    <div>
      <span className="grid size-12 place-items-center rounded-2xl bg-surface-3 text-ink">
        <Lock size={20} strokeWidth={1.8} />
      </span>
      <h1 className="mt-6 font-display text-[32px] leading-tight tracking-[-0.01em] text-ink">Sign-ups are closed</h1>
      <p className="mt-2 text-[15px] text-muted">
        Nexarrow Remit Desk is invite-only right now. If you already have an account, log in below.
      </p>
      <Link href="/login" className={buttonClass("ink", "lg", "mt-8 w-full")}>
        Go to log in
      </Link>
    </div>
  );
}
