import Link from "next/link";
import { NexarrowMark, NexarrowWordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";

/** Page frame for the people the owner pays: portal, signing and verify pages. */
export function PortalFrame({ children, right, home = "/portal" }) {
  return (
    <div className="min-h-dvh bg-page">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href={home} className="flex items-center gap-2.5" aria-label="Nexarrow Remit">
            <NexarrowMark />
            <NexarrowWordmark className="w-[96px]" />
            <span className="hidden rounded-full bg-surface-3 px-2.5 py-1 text-[12px] text-ink-soft sm:inline">Payouts</span>
          </Link>
          <div className="flex items-center gap-2">
            {right}
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">{children}</main>
    </div>
  );
}
