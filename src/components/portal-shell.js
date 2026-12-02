"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CreditCard, HandCoins, KeyRound, LayoutDashboard, Menu as MenuIcon, PiggyBank, Send, Signature, X } from "lucide-react";
import { Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { LiveUpdates } from "@/components/live-updates";
import { cn } from "@/components/ui";

/** Modules for the people the owner pays (investors). */
export const PORTAL_NAV = [
  { href: "/portal", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/portal/payouts", label: "Payouts", icon: HandCoins },
  { href: "/portal/investment", label: "Investment", icon: PiggyBank },
  { href: "/portal/charges", label: "Card charges", icon: CreditCard },
  { href: "/portal/sent", label: "Money sent", icon: Send },
  { href: "/portal/signature", label: "My signature", icon: Signature },
  { href: "/portal/password", label: "Password", icon: KeyRound },
];

const isActive = (pathname, item) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

const iconButton =
  "grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-ink transition-colors hover:bg-line-strong";

function NavLinks({ pathname, layoutKey, onNavigate }) {
  return (
    <nav className="flex flex-col gap-1 px-3" aria-label="Portal">
      {PORTAL_NAV.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors",
              active ? "text-surface" : "text-ink-soft hover:bg-surface-3 hover:text-ink",
            )}
          >
            {active ? (
              <motion.span
                layoutId={`portal-pill-${layoutKey}`}
                className="absolute inset-0 rounded-xl bg-ink"
                transition={{ type: "spring", stiffness: 480, damping: 38 }}
              />
            ) : null}
            <Icon size={19} strokeWidth={1.7} className="relative z-10 transition-transform duration-200 group-hover:scale-110" />
            <span className="relative z-10">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** The sidebar: logo, modules, and the signed-in person at the bottom. */
function SidebarPanel({ pathname, user, layoutKey, onNavigate }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Link href="/portal" onClick={onNavigate} aria-label="Nexarrow Remit home">
          <Logo subtitle="Investor portal" />
        </Link>
      </div>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
        <NavLinks pathname={pathname} layoutKey={layoutKey} onNavigate={onNavigate} />
      </div>
      <div className="shrink-0 p-3">
        <div className="border-t border-line pt-3">{user}</div>
      </div>
    </div>
  );
}

export function PortalShell({ children, user }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const page = PORTAL_NAV.find((n) => isActive(pathname, n));

  // Close the drawer after navigating.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setDrawer(false);
  }

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e) => e.key === "Escape" && setDrawer(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawer]);

  return (
    <div className="min-h-dvh lg:flex">
      <LiveUpdates />

      {/* Desktop sidebar */}
      <div className="hidden shrink-0 lg:sticky lg:top-0 lg:block lg:h-dvh lg:py-3 lg:pl-3">
        <aside className="card h-full w-[256px] rounded-[24px] bg-card">
          <SidebarPanel pathname={pathname} user={user} layoutKey="desktop" />
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 bg-page/90 backdrop-blur-md">
          <div className="mx-auto flex h-[68px] w-full max-w-[1180px] items-center gap-2 px-4 sm:px-6 lg:px-8">
            <button type="button" onClick={() => setDrawer(true)} aria-label="Open menu" className={cn(iconButton, "lg:hidden")}>
              <MenuIcon size={18} />
            </button>
            <Link href="/portal" aria-label="Nexarrow Remit home" className="ml-1 shrink-0 lg:hidden">
              <Logo subtitle={page?.label ?? "Investor portal"} />
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <ThemeToggle className={cn(iconButton, "rounded-full border-0")} />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pb-12 pt-2 sm:px-6 lg:px-8">{children}</main>
      </div>

      {/* Phones and tablets: the same sidebar, sliding in */}
      <AnimatePresence>
        {drawer ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-black/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              className="card absolute inset-y-2 left-2 w-[284px] max-w-[85vw] rounded-[24px] bg-card"
              initial={{ x: "-110%" }}
              animate={{ x: 0 }}
              exit={{ x: "-110%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
            >
              <button
                type="button"
                onClick={() => setDrawer(false)}
                aria-label="Close menu"
                className="absolute right-3 top-3.5 z-10 grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-3"
              >
                <X size={18} />
              </button>
              <SidebarPanel pathname={pathname} user={user} layoutKey="mobile" onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
