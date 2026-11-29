"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeftRight,
  ChartPie,
  FileDown,
  CornerDownLeft,
  FilePlus2,
  Hourglass,
  Landmark,
  LayoutDashboard,
  Menu as MenuIcon,
  Moon,
  Plus,
  Search,
  Sun,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand";
import { ThemeToggle, setTheme, useTheme } from "@/components/theme-toggle";
import { useMounted } from "@/components/popover";
import { cn } from "@/components/ui";

/**
 * Every page in the app. `title`/`subtitle` head the navbar, `short` is the
 * title on phones, `cta` is the primary action shown at the navbar's right, and
 * `report` is the PDF report the page's Export button opens with.
 */
export const NAV = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    subtitle: "Your remittances at a glance",
    tagline: "here's your remit desk",
    report: "overview",
    cta: { label: "New record", href: "/records/new" },
  },
  {
    href: "/records/new",
    label: "Add Record",
    title: "Add record",
    icon: FilePlus2,
    short: "Add record",
    subtitle: "Log a remittance. It stays in progress until the INR is back.",
    tagline: "in progress until INR is back",
  },
  {
    href: "/transactions",
    label: "Transactions",
    icon: ArrowLeftRight,
    subtitle: "Every remittance, from INR out to INR back",
    tagline: "from INR out to INR back",
    report: "transactions",
    cta: { label: "New record", href: "/records/new" },
  },
  {
    href: "/analysis",
    label: "Profit Analysis",
    title: "Profit analysis",
    short: "Analysis",
    icon: ChartPie,
    subtitle: "What you made, where the spread came from, and the TDS paid",
    tagline: "spread, profit and TDS",
    report: "analysis",
    cta: { label: "New record", href: "/records/new" },
  },
  {
    href: "/accounts",
    label: "Remittance Accounts",
    title: "Remittance accounts",
    short: "Accounts",
    icon: Landmark,
    subtitle: "People, platforms and their ₹10 lakh free limits",
    tagline: "and their ₹10 lakh free limits",
    report: "accounts",
    cta: { label: "Add account", action: "add-account" },
  },
];

const isActive = (pathname, href) => pathname === href || pathname.startsWith(`${href}/`);

const ease = [0.22, 1, 0.36, 1];

/* ───────── Page actions: a page registers a handler, the navbar button calls it ───────── */

const ShellActions = createContext(null);

/** Lets the current page handle its navbar button, e.g. opening its own dialog. */
export function useShellAction(name, handler) {
  const registry = useContext(ShellActions);
  useEffect(() => {
    const map = registry?.current;
    if (!map) return;
    map.set(name, handler);
    return () => {
      if (map.get(name) === handler) map.delete(name);
    };
  }, [registry, name, handler]);
}

function NavList({ pathname, onNavigate, layoutKey }) {
  return (
    <nav className="flex flex-col gap-1 px-3" aria-label="Main">
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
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
                layoutId={`nav-pill-${layoutKey}`}
                className="absolute inset-0 rounded-xl bg-ink"
                transition={{ type: "spring", stiffness: 480, damping: 38 }}
              />
            ) : null}
            <Icon
              size={19}
              strokeWidth={1.7}
              className="relative z-10 transition-transform duration-200 group-hover:scale-110"
            />
            <span className="relative z-10">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarPanel({ pathname, workspace, sidebarUser, onNavigate, layoutKey }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Link href="/dashboard" onClick={onNavigate} aria-label="Nexarrow Remit home">
          <Logo />
        </Link>
      </div>
      <div className="px-3 pt-1">{workspace}</div>
      <div className="mt-5 min-h-0 flex-1 overflow-y-auto">
        <NavList pathname={pathname} onNavigate={onNavigate} layoutKey={layoutKey} />
      </div>
      <div className="shrink-0 p-3">
        <div className="border-t border-line pt-3">{sidebarUser}</div>
      </div>
    </div>
  );
}

/* ───────── ⌘K hint (Ctrl on Windows/Linux) ───────── */

const noopSubscribe = () => () => {};
function useModKey() {
  return useSyncExternalStore(
    noopSubscribe,
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"),
    () => "Ctrl",
  );
}

function Kbd({ children }) {
  return (
    <kbd className="grid h-5 min-w-5 place-items-center rounded-md border border-line bg-surface-2 px-1 font-sans text-[11px] text-muted">
      {children}
    </kbd>
  );
}

/* ───────── Command palette ───────── */

function CommandPalette({ open, onClose }) {
  const mounted = useMounted();
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>{open ? <PaletteBody onClose={onClose} /> : null}</AnimatePresence>,
    document.body,
  );
}

function PaletteBody({ onClose }) {
  const router = useRouter();
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const q = query.trim();

  const all = [
    ...NAV.map((n) => ({ id: n.href, group: "Go to", label: n.label, icon: n.icon, run: () => router.push(n.href) })),
    {
      id: "pending",
      group: "Actions",
      label: "Show records in progress",
      icon: Hourglass,
      run: () => router.push("/transactions?status=in_progress"),
    },
    {
      id: "theme",
      group: "Actions",
      label: theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
      icon: theme === "dark" ? Sun : Moon,
      run: () => setTheme(theme === "dark" ? "light" : "dark"),
    },
  ];
  const items = [
    ...(q
      ? [
          {
            id: "search",
            group: "Search",
            label: `Search records for “${q}”`,
            icon: Search,
            run: () => router.push(`/transactions?q=${encodeURIComponent(q)}`),
          },
        ]
      : []),
    ...all.filter((i) => !q || i.label.toLowerCase().includes(q.toLowerCase())),
  ];
  const current = Math.min(active, items.length - 1);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${current}"]`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const run = (item) => {
    onClose();
    item?.run();
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (Math.min(a, items.length - 1) + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (Math.min(a, items.length - 1) - 1 + items.length) % items.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(items[current]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  const rows = items.map((item, i) => ({ ...item, header: i === 0 || items[i - 1].group !== item.group ? item.group : null }));
  return (
    <div className="fixed inset-0 z-[60] flex justify-center px-4 pt-[12vh]">
      <motion.div
        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Command menu"
        className="relative h-fit w-full max-w-[560px] overflow-hidden rounded-[22px] border border-line bg-surface"
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: 0.2, ease }}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search records or jump to a page…"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[current] ? `palette-${items[current].id}` : undefined}
            className="h-14 min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-muted/80"
          />
          <Kbd>Esc</Kbd>
        </div>
        <ul ref={listRef} id="palette-list" role="listbox" className="max-h-[340px] overflow-y-auto p-2">
          {rows.map((item, i) => {
            const Icon = item.icon;
            const header = item.header;
            return (
              <li key={item.id} role="presentation">
                {header ? (
                  <p className="px-2.5 pb-1 pt-2 text-[11px] uppercase tracking-[0.1em] text-muted">{header}</p>
                ) : null}
                <div
                  id={`palette-${item.id}`}
                  role="option"
                  aria-selected={i === current}
                  data-index={i}
                  onMouseMove={() => active !== i && setActive(i)}
                  onClick={() => run(item)}
                  className="relative flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2"
                >
                  {i === current ? (
                    <motion.span
                      layoutId="palette-hl"
                      className="absolute inset-0 rounded-xl bg-surface-3"
                      transition={{ type: "spring", stiffness: 650, damping: 42 }}
                    />
                  ) : null}
                  <span className="relative grid size-8 place-items-center rounded-lg border border-line bg-surface text-ink-soft">
                    <Icon size={16} strokeWidth={1.8} />
                  </span>
                  <span className="relative flex-1 truncate text-[14px] text-ink">{item.label}</span>
                  {i === current ? <CornerDownLeft size={14} className="relative text-muted" /> : null}
                </div>
              </li>
            );
          })}
          {!items.length ? <li className="px-3 py-8 text-center text-[13px] text-muted">Nothing matches “{q}”.</li> : null}
        </ul>
        <div className="flex items-center gap-4 border-t border-line bg-surface-2 px-4 py-2.5 text-[12px] text-muted">
          <span className="flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> to move
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>↵</Kbd> to open
          </span>
        </div>
      </motion.div>
    </div>
  );
}

/* ───────── Shell ───────── */

const iconButton =
  "grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-soft transition-colors hover:bg-line-strong hover:text-ink";

/** Page heading in the PDF style: eyebrow chip, ink title, grey second line. */
function PageHero({ page, greeting }) {
  if (!page) return null;
  const Icon = page.icon;
  const isDashboard = page.href === "/dashboard";
  return (
    <motion.div
      key={page.href}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease }}
      className="mb-6 pt-2 sm:mb-8"
    >
      <span className="inline-flex items-center gap-1.5 rounded-full bg-tile-lime px-2.5 py-1 text-[12px] leading-none text-tile-lime-fg">
        <Icon size={13} strokeWidth={1.8} aria-hidden />
        {page.eyebrow ?? page.label}
      </span>
      <h1 className="mt-4 font-display text-[34px] leading-[1.04] tracking-[-0.025em] text-ink sm:text-[46px]">
        {isDashboard && greeting ? greeting : (page.title ?? page.label)}
        <span className="block text-muted">{page.tagline}</span>
      </h1>
    </motion.div>
  );
}

/** The page's main action: a link, or a handler the page registered with useShellAction. */
function PageAction({ cta, registry }) {
  if (!cta) return null;
  const cls =
    "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-ink text-[14px] text-surface transition-opacity hover:opacity-90 active:scale-[0.98] max-xl:w-10 xl:px-4.5";
  const inner = (
    <>
      <Plus size={17} />
      <span className="max-xl:sr-only">{cta.label}</span>
    </>
  );
  return cta.href ? (
    <Link href={cta.href} className={cls} title={cta.label}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={() => registry.current.get(cta.action)?.()} className={cls} title={cta.label}>
      {inner}
    </button>
  );
}

/** Opens the page's PDF export dialog (the page registers "export-report"). */
function ExportAction({ page, registry }) {
  if (!page?.report) return null;
  return (
    <button
      type="button"
      onClick={() => registry.current.get("export-report")?.()}
      title="Export PDF report"
      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-surface-3 text-[14px] text-ink transition-colors hover:bg-line-strong max-xl:w-10 xl:px-4"
    >
      <FileDown size={17} strokeWidth={1.8} />
      <span className="max-xl:sr-only">Export PDF</span>
    </button>
  );
}

export function AppShell({ children, workspace, sidebarUser, bell, user, greeting }) {
  const pathname = usePathname();
  const mod = useModKey();
  const registry = useRef(new Map());
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const page = NAV.find((n) => isActive(pathname, n.href));

  // Close the drawer and palette after navigating.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setDrawer(false);
    setPalette(false);
  }

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      } else if (e.key === "Escape" && !e.defaultPrevented) {
        setDrawer(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <ShellActions.Provider value={registry}>
      <div className="min-h-dvh lg:flex">
        {/* Desktop sidebar */}
        <div className="hidden shrink-0 lg:sticky lg:top-0 lg:block lg:h-dvh lg:py-3 lg:pl-3">
          <aside className="card h-full w-[256px] rounded-[24px] bg-card">
            <SidebarPanel pathname={pathname} workspace={workspace} sidebarUser={sidebarUser} layoutKey="desktop" />
          </aside>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 bg-page/90 backdrop-blur-md">
            <div className="mx-auto flex h-[72px] w-full max-w-[1320px] items-center gap-2 px-4 sm:px-6 lg:px-8">
              <button
                type="button"
                onClick={() => setDrawer(true)}
                aria-label="Open menu"
                className={cn(iconButton, "lg:hidden")}
              >
                <MenuIcon size={18} />
              </button>
              <Link href="/dashboard" aria-label="Nexarrow Remit home" className="ml-1 shrink-0 lg:hidden">
                <Logo />
              </Link>

              <button
                type="button"
                onClick={() => setPalette(true)}
                className="hidden h-10 w-[300px] shrink-0 items-center gap-2.5 rounded-full bg-surface-3 pl-3.5 pr-2 text-left text-[14px] text-muted transition-colors hover:text-ink lg:flex"
              >
                <Search size={16} strokeWidth={1.8} />
                <span className="flex-1">Search records or pages</span>
                <span className="flex items-center gap-1">
                  <Kbd>{mod}</Kbd>
                  <Kbd>K</Kbd>
                </span>
              </button>

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPalette(true)}
                  aria-label="Search"
                  className={cn(iconButton, "max-sm:hidden lg:hidden")}
                >
                  <Search size={17} strokeWidth={1.8} />
                </button>
                <ThemeToggle className={cn(iconButton, "hidden rounded-full border-0 lg:grid")} />
                {bell}
                <ExportAction page={page} registry={registry} />
                <PageAction cta={page?.cta} registry={registry} />
                {user}
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pb-12 pt-4 sm:px-6 lg:px-8">
            <PageHero page={page} greeting={greeting} />
            {children}
          </main>
        </div>

        {/* Mobile drawer */}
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
                <SidebarPanel
                  pathname={pathname}
                  workspace={workspace}
                  sidebarUser={sidebarUser}
                  onNavigate={() => setDrawer(false)}
                  layoutKey="mobile"
                />
              </motion.aside>
            </div>
          ) : null}
        </AnimatePresence>

        <CommandPalette open={palette} onClose={() => setPalette(false)} />
      </div>
    </ShellActions.Provider>
  );
}
