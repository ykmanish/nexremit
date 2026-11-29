"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  ChartPie,
  ChevronDown,
  ChevronsUpDown,
  CircleCheck,
  Hourglass,
  Landmark,
  LogOut,
  Moon,
  Plus,
  Settings2,
} from "lucide-react";
import { logout } from "@/app/actions/auth";
import { eur, inr, inrCompact, initials, dateShort } from "@/lib/format";
import { buttonClass, cn } from "@/components/ui";
import { Menu, MenuItem, MenuLabel, MenuSeparator, Popover } from "@/components/popover";
import { setTheme, useTheme } from "@/components/theme-toggle";
import { RecordDialogs, useRecordDialogs } from "@/components/records";

export function Avatar({ name, size = "md", dot = false, className }) {
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center rounded-full bg-lime font-display text-lime-ink",
        size === "sm" ? "size-8 text-[12px]" : "size-10 text-[14px]",
        className,
      )}
    >
      {initials(name)}
      {dot ? (
        <span className="absolute -bottom-px -right-px size-3 rounded-full border-2 border-surface-2 bg-good" aria-hidden />
      ) : null}
    </span>
  );
}

/* ───────── Sidebar: financial-year / accounts switcher ───────── */

export function WorkspaceSwitcher({ accounts, fy }) {
  const free = accounts.reduce((s, a) => s + a.usage.remaining, 0);
  return (
    <Menu
      label="Remittance accounts"
      placement="bottom-start"
      matchWidth
      trigger={(props) => (
        <button
          {...props}
          className="group flex w-full items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2.5 text-left transition-colors hover:border-line-strong aria-expanded:border-line-strong"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-3 text-ink">
            <Landmark size={17} strokeWidth={1.8} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] leading-tight text-ink">FY {fy}</span>
            <span className="block truncate text-[12px] text-muted">
              {accounts.length
                ? `${accounts.length} account${accounts.length > 1 ? "s" : ""} · ${inrCompact(free)} free`
                : "No accounts yet"}
            </span>
          </span>
          <ChevronDown size={16} className="shrink-0 text-muted transition-transform duration-200 group-aria-expanded:rotate-180" />
        </button>
      )}
    >
      <MenuLabel>Free limit left · FY {fy}</MenuLabel>
      {accounts.map((a) => (
        <MenuItem key={a.id} href="/accounts" className="items-start py-2.5">
          <span className="flex items-center justify-between gap-3 text-[13px]">
            <span className="truncate text-ink">
              {a.holder_name} · {a.platform}
            </span>
            <span className={cn("shrink-0 text-[12px] tabular", a.usage.exhausted ? "text-bad" : "text-muted")}>
              {a.usage.exhausted ? "Exhausted" : `${inrCompact(a.usage.remaining)} left`}
            </span>
          </span>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-3">
            <span
              className="block h-full rounded-full"
              style={{
                width: `${a.usage.pct}%`,
                background: a.usage.exhausted ? "var(--bad)" : a.usage.pct >= 80 ? "var(--warn)" : "var(--series-profit)",
              }}
            />
          </span>
        </MenuItem>
      ))}
      {accounts.length ? <MenuSeparator /> : null}
      <MenuItem href="/accounts" icon={accounts.length ? Settings2 : Plus}>
        {accounts.length ? "Manage accounts" : "Add your first account"}
      </MenuItem>
    </Menu>
  );
}

/* ───────── User menu (sidebar footer + top bar) ───────── */

function ThemeSwitch() {
  const theme = useTheme();
  return (
    <span
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors",
        theme === "dark" ? "border-transparent bg-lime" : "border-line-strong bg-surface-3",
      )}
      aria-hidden
    >
      <span
        className={cn(
          "absolute left-0.5 size-3.5 rounded-full transition-transform duration-200",
          theme === "dark" ? "translate-x-4 bg-lime-ink" : "bg-surface",
        )}
      />
    </span>
  );
}

export function UserMenu({ user, variant = "top" }) {
  const theme = useTheme();
  const sidebar = variant === "sidebar";
  return (
    <Menu
      label="Account menu"
      placement={sidebar ? "top-start" : "bottom-end"}
      matchWidth={sidebar}
      className={sidebar ? undefined : "min-w-[250px]"}
      trigger={(props) =>
        sidebar ? (
          <button
            {...props}
            className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-surface-3 aria-expanded:bg-surface-3"
          >
            <Avatar name={user.name} dot />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] leading-tight text-ink">{user.name}</span>
              <span className="block truncate text-[12px] text-muted">{user.email}</span>
            </span>
            <ChevronsUpDown size={16} className="shrink-0 text-muted" />
          </button>
        ) : (
          <button
            {...props}
            aria-label={`Account menu for ${user.name}`}
            className="group flex shrink-0 items-center gap-2.5 rounded-full transition-colors hover:bg-surface-3 aria-expanded:bg-surface-3 lg:pr-2 2xl:pr-3"
          >
            <Avatar name={user.name} />
            <span className="hidden max-w-[170px] text-left 2xl:block">
              <span className="block truncate text-[14px] leading-tight text-ink">{user.name}</span>
              <span className="block truncate text-[12px] leading-tight text-muted">{user.email}</span>
            </span>
            <ChevronDown
              size={16}
              className="hidden text-muted transition-transform duration-200 group-aria-expanded:rotate-180 lg:block"
            />
          </button>
        )
      }
    >
      <div className="flex items-center gap-3 px-2.5 pb-2 pt-1.5">
        <Avatar name={user.name} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-[14px] text-ink">{user.name}</p>
          <p className="truncate text-[12px] text-muted">{user.email}</p>
        </div>
      </div>
      <MenuSeparator />
      <MenuItem icon={Moon} hint={<ThemeSwitch />} onSelect={() => setTheme(theme === "dark" ? "light" : "dark")}>
        Dark mode
      </MenuItem>
      <MenuItem href="/accounts" icon={Landmark}>
        Remittance accounts
      </MenuItem>
      <MenuItem href="/analysis" icon={ChartPie}>
        Profit analysis
      </MenuItem>
      <MenuSeparator />
      <form action={logout}>
        <MenuItem type="submit" icon={LogOut} tone="bad">
          Log out
        </MenuItem>
      </form>
    </Menu>
  );
}

/* ───────── Top bar: records waiting to be received ───────── */

function daysAgo(from, to) {
  const ms = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const d = Math.round((ms(to) - ms(from)) / 86_400_000);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
}

export function NotificationsBell({ pending, today }) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef(null);
  const dialogs = useRecordDialogs();
  const n = pending.length;

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={n ? `${n} record${n > 1 ? "s" : ""} waiting to be received` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-soft transition-colors hover:bg-line-strong hover:text-ink aria-expanded:bg-line-strong"
      >
        <Bell size={17} strokeWidth={1.8} />
        {n ? (
          <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-page bg-lime px-1 text-[10px] leading-none text-lime-ink tabular">
            {n}
          </span>
        ) : null}
      </button>

      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchorRef}
        placement="bottom-end"
        className="w-[380px] max-w-[calc(100vw-16px)] overflow-hidden"
        role="dialog"
        aria-label="Records in transit"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <p className="font-display text-[16px] text-ink">In transit</p>
            <p className="text-[12px] text-muted">
              {n ? `${n} waiting to be marked received · ${inr(pending.reduce((s, p) => s + p.calc.principal, 0))}` : "Nothing waiting"}
            </p>
          </div>
          <span className="grid size-9 place-items-center rounded-xl bg-tint-yellow text-ink">
            <Hourglass size={16} />
          </span>
        </div>
        {n ? (
          <ul className="max-h-[340px] overflow-y-auto p-1.5">
            {pending.map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-surface-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] text-ink tabular">
                    {inr(t.calc.principal)} <span className="text-muted">→</span> {eur(t.calc.eur)}
                  </p>
                  <p className="truncate text-[12px] text-muted">
                    {t.holder_name} · {t.platform} · sent {dateShort(t.remit_date)} ({daysAgo(t.remit_date, today)})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    dialogs.openReceive(t);
                  }}
                  className={buttonClass("primary", "sm")}
                >
                  <CalendarCheck size={14} /> Received
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center px-6 py-8 text-center">
            <span className="mb-3 grid size-10 place-items-center rounded-full bg-tint-lime text-ink">
              <CircleCheck size={18} />
            </span>
            <p className="text-[14px] text-ink">You&apos;re all caught up</p>
            <p className="mt-0.5 text-[12px] text-muted">New remittances show here until the INR is back.</p>
          </div>
        )}
        <Link
          href={n ? "/transactions?status=in_progress" : "/records/new"}
          onClick={() => setOpen(false)}
          className="flex items-center justify-between border-t border-line bg-surface-2 px-4 py-3 text-[13px] text-ink-soft transition-colors hover:text-ink"
        >
          {n ? "View all in transactions" : "Log a remittance"}
          <ArrowRight size={14} />
        </Link>
      </Popover>

      <RecordDialogs dialogs={dialogs} rows={pending} today={today} />
    </>
  );
}
