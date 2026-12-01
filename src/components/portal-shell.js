"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { CreditCard, HandCoins, KeyRound, LayoutDashboard, PiggyBank, Send } from "lucide-react";
import { Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/components/ui";

/** Modules for the people the owner pays (investors). */
export const PORTAL_NAV = [
  { href: "/portal", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/portal/payouts", label: "Payouts", icon: HandCoins },
  { href: "/portal/investment", label: "Investment", icon: PiggyBank },
  { href: "/portal/charges", label: "Card charges", icon: CreditCard },
  { href: "/portal/sent", label: "Money sent", icon: Send },
  { href: "/portal/password", label: "Password", icon: KeyRound },
];

const isActive = (pathname, item) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

function NavLinks({ pathname, layoutKey, row = false }) {
  return (
    <nav className={cn(row ? "flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none]" : "flex flex-col gap-1 px-3")} aria-label="Portal">
      {PORTAL_NAV.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex shrink-0 items-center gap-3 transition-colors",
              row ? "h-9 rounded-full px-3.5 text-[13px]" : "h-11 rounded-xl px-3 text-[15px]",
              active ? "text-surface" : row ? "bg-surface-3 text-ink-soft" : "text-ink-soft hover:bg-surface-3 hover:text-ink",
            )}
          >
            {active ? (
              <motion.span
                layoutId={`portal-pill-${layoutKey}`}
                className={cn("absolute inset-0 bg-ink", row ? "rounded-full" : "rounded-xl")}
                transition={{ type: "spring", stiffness: 480, damping: 38 }}
              />
            ) : null}
            <Icon size={row ? 15 : 19} strokeWidth={1.7} className="relative z-10" />
            <span className="relative z-10 whitespace-nowrap">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function PortalShell({ children, user }) {
  const pathname = usePathname();
  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <div className="hidden shrink-0 lg:sticky lg:top-0 lg:block lg:h-dvh lg:py-3 lg:pl-3">
        <aside className="card flex h-full w-[256px] flex-col rounded-[24px] bg-card">
          <div className="flex h-16 shrink-0 items-center px-5">
            <Link href="/portal" aria-label="Nexarrow Remit home">
              <Logo subtitle="Investor portal" />
            </Link>
          </div>
          <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
            <NavLinks pathname={pathname} layoutKey="desktop" />
          </div>
          <div className="shrink-0 p-3">
            <div className="border-t border-line pt-3">{user}</div>
          </div>
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phones and tablets: top bar plus a scrolling row of modules */}
        <header className="sticky top-0 z-30 bg-page/90 backdrop-blur-md lg:hidden">
          <div className="flex h-16 items-center justify-between gap-2 px-4">
            <Link href="/portal" aria-label="Nexarrow Remit home">
              <Logo subtitle="Investor portal" />
            </Link>
            <div className="flex items-center gap-1">
              {user}
              <ThemeToggle />
            </div>
          </div>
          <NavLinks pathname={pathname} layoutKey="mobile" row />
        </header>
        <div className="hidden justify-end px-8 pt-5 lg:flex">
          <ThemeToggle />
        </div>
        <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pb-12 pt-4 sm:px-6 lg:px-8 lg:pt-0">{children}</main>
      </div>
    </div>
  );
}
