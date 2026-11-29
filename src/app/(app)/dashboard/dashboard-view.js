"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowUpDown,
  CalendarDays,
  ChartPie,
  FilePlus2,
  Hourglass,
  IndianRupee,
  ListFilter,
  Plus,
  ReceiptText,
  TrendingUp,
} from "lucide-react";
import { dateLong, inr, inrCompact, initials, pct, signedInr } from "@/lib/format";
import { PERIODS, filterByPeriod, totals } from "@/lib/stats";
import { Badge, ButtonLink, Card, Delta, SectionTitle, StatPill, buttonClass, cn } from "@/components/ui";
import { AnimatedNumber, Item, Stagger } from "@/components/motion";
import { MenuItem } from "@/components/popover";
import { Select } from "@/components/select";
import { CompositionDonut, LimitMeter } from "@/components/charts";
import { RecordDialogs, useRecordDialogs } from "@/components/records";
import { KebabMenu, ProfitColumns } from "./profit-columns";
import { WeeklyAnalysis } from "./weekly-analysis";
import { ReportExport, presetFromPeriod } from "@/components/report-dialog";

/* ───────── Performance over time: four stats in one strip ───────── */

function Performance({ t, today, period, setPeriod, account, setAccount, accountOptions }) {
  const tdsShare = t.principal ? (t.tds / t.principal) * 100 : 0;
  const stats = [
    {
      label: "Net profit",
      value: <AnimatedNumber value={t.profit} format={(n) => signedInr(n)} />,
      tone: t.profit < 0 ? "bad" : undefined,
      pill: t.completedCount ? (
        <Delta value={t.roi} variant="triangle">
          {pct(t.roi)}
        </Delta>
      ) : (
        <StatPill>No completed yet</StatPill>
      ),
    },
    {
      label: "Principal remitted",
      value: <AnimatedNumber value={t.principal} format={(n) => inr(n)} />,
      pill: <StatPill>{t.count} record{t.count === 1 ? "" : "s"}</StatPill>,
    },
    {
      label: "TDS paid",
      value: <AnimatedNumber value={t.tds} format={(n) => inr(n)} />,
      pill: <StatPill tone="tds">{tdsShare.toFixed(2)}% of principal</StatPill>,
    },
    {
      label: "In transit",
      value: <AnimatedNumber value={t.inTransit} format={(n) => inr(n)} />,
      pill: t.pendingCount ? (
        <StatPill tone="warn">{t.pendingCount} pending</StatPill>
      ) : (
        <StatPill tone="good">All settled</StatPill>
      ),
    },
  ];

  const tones = [
    { bg: "bg-tile-mint", fg: "text-tile-mint-fg", icon: TrendingUp },
    { bg: "bg-tile-lavender", fg: "text-tile-lavender-fg", icon: IndianRupee },
    { bg: "bg-tile-rose", fg: "text-tile-rose-fg", icon: ReceiptText },
    { bg: "bg-tile-peach", fg: "text-tile-peach-fg", icon: Hourglass },
  ];

  return (
    <section>
      <SectionTitle
        eyebrow={dateLong(today)}
        eyebrowIcon={CalendarDays}
        title="Performance"
        muted="over time"
        action={
          <>
            <Select
              size="sm"
              icon={ArrowUpDown}
              value={period}
              onChange={setPeriod}
              options={PERIODS}
              placement="bottom-end"
              aria-label="Period"
              className="w-auto"
            />
            <Select
              size="sm"
              icon={ListFilter}
              value={account}
              onChange={setAccount}
              options={accountOptions}
              placement="bottom-end"
              aria-label="Account"
              className="w-auto min-w-0 max-w-[220px]"
            />
            <KebabMenu>
              <MenuItem href="/records/new" icon={FilePlus2}>
                New record
              </MenuItem>
              <MenuItem href="/transactions" icon={ArrowLeftRight}>
                All transactions
              </MenuItem>
              <MenuItem href="/analysis" icon={ChartPie}>
                Profit analysis
              </MenuItem>
            </KebabMenu>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((st, i) => {
          const tone = tones[i];
          const Icon = tone.icon;
          return (
            <div key={st.label} className={cn("flex min-w-0 flex-col rounded-[24px] p-5", tone.bg)}>
              <Icon size={20} strokeWidth={1.7} className={tone.fg} aria-hidden />
              <span
                className={cn(
                  "mt-8 font-display text-[24px] leading-none tracking-[-0.02em] tabular sm:text-[30px]",
                  st.tone === "bad" ? "text-bad" : "text-ink",
                )}
              >
                {st.value}
              </span>
              <span className="mt-2 text-[13px] text-ink-soft">{st.label}</span>
              <span className="mt-3">{st.pill}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ───────── Dashboard ───────── */

export function DashboardView({ rows, accounts, today, fy }) {
  const [period, setPeriod] = useState("all");
  const [account, setAccount] = useState("all");
  const dialogs = useRecordDialogs();

  const scoped = account === "all" ? rows : rows.filter((r) => String(r.account_id) === account);
  const list = filterByPeriod(scoped, period, today);
  const t = totals(list);
  const accountOptions = [
    { value: "all", label: "All accounts" },
    ...accounts.map((a) => ({ value: String(a.id), label: `${a.holder_name} · ${a.platform}` })),
  ];
  const filterLabel = [
    PERIODS.find((p) => p.value === period)?.label,
    accountOptions.find((o) => o.value === account)?.label,
  ].join(" · ");

  return (
    <>
      <Stagger className="flex flex-col gap-4">
        <Item>
          <Performance
            t={t}
            today={today}
            period={period}
            setPeriod={setPeriod}
            account={account}
            setAccount={setAccount}
            accountOptions={accountOptions}
          />
        </Item>

        <Item className="min-w-0">
          <WeeklyAnalysis key={account} rows={scoped} today={today} />
        </Item>


        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <Item className="min-w-0">
            <ProfitColumns key={account} rows={scoped} today={today} />
          </Item>

          <Item className="min-w-0">
            <Card className="h-full p-6">
              <div className="mb-5">
                <h2 className="font-display text-[20px] leading-tight text-ink">Where the money went</h2>
                <p className="mt-0.5 text-[13px] text-muted">{filterLabel}</p>
              </div>
              {t.completedCount ? (
                <CompositionDonut netPrincipal={t.netPrincipalDone} tds={t.tdsDone} profit={t.profit} size={190} />
              ) : (
                <div className="grid h-[190px] place-items-center rounded-2xl border border-dashed border-line-strong px-6 text-center text-[13px] text-muted">
                  Complete a record to see principal, TDS and profit split out.
                </div>
              )}
            </Card>
          </Item>
        </div>

        <Item className="min-w-0">
            <Card className="h-full p-6">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[20px] leading-tight text-ink">Free limit usage</h2>
                  <p className="mt-0.5 text-[13px] text-muted">₹10L LRS limit per account, FY {fy}</p>
                </div>
                <Link href="/accounts" className={buttonClass("outline", "sm", "bg-surface-2")}>
                  Manage
                </Link>
              </div>
              {accounts.length ? (
                <ul className="grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
                  {accounts.slice(0, 6).map((a) => (
                    <li key={a.id} className="min-w-0">
                      <div className="mb-2 flex items-center gap-3">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-3 font-display text-[12px] text-ink">
                          {initials(a.holder_name)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] text-ink">{a.holder_name}</span>
                          <span className="block truncate text-[12px] text-muted">{a.platform}</span>
                        </span>
                        {a.usage.exhausted ? (
                          <Badge tone="bad">Exhausted</Badge>
                        ) : (
                          <span className="text-[13px] text-ink-soft tabular">{inrCompact(a.usage.remaining)} left</span>
                        )}
                      </div>
                      <LimitMeter usage={a.usage} compact />
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-strong p-5">
                  <p className="text-[14px] text-ink-soft">
                    No accounts yet. Add each person and platform to track their ₹10 lakh limit.
                  </p>
                  <ButtonLink href="/accounts" size="sm">
                    <Plus size={14} /> Add account
                  </ButtonLink>
                </div>
              )}
            </Card>
          </Item>

      </Stagger>

      <RecordDialogs dialogs={dialogs} rows={rows} today={today} />
      <ReportExport
        rows={rows}
        accounts={accounts}
        today={today}
        defaults={{
          type: "overview",
          preset: presetFromPeriod(period),
          account: account === "all" ? null : Number(account),
          holder: accounts.find((a) => String(a.id) === account)?.holder_name,
        }}
      />
    </>
  );
}
