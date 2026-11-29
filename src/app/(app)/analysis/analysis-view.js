"use client";

import { useState } from "react";
import { ArrowUpDown, Info, ReceiptText, TrendingUp } from "lucide-react";
import { date, inr, inrCompact, number, pct, signedInr } from "@/lib/format";
import { PERIODS, byAccount, filterByPeriod, monthly, rateSeries, tdsByFy, totals } from "@/lib/stats";
import { Card, CardHeader, EmptyState, StatStrip } from "@/components/ui";
import { AnimatedNumber, Item, Stagger } from "@/components/motion";
import { Select } from "@/components/select";
import { CompositionDonut, HBars, MonthlyBars, RateLines } from "@/components/charts";
import { ReportExport, presetFromPeriod } from "@/components/report-dialog";

/** Period filter and the four headline numbers, in one panel. */
function Summary({ t, period, setPeriod }) {
  const hasData = t.completedCount || t.tds;
  const periodLabel = PERIODS.find((p) => p.value === period)?.label;
  const n = t.completedCount;
  return (
    <Card className="p-0">
      <CardHeader
        className="mb-0 px-5 pb-4 pt-5 sm:px-6"
        title="Profit summary"
        hint={`${periodLabel} · ${n ? `${n} completed record${n === 1 ? "" : "s"}` : "nothing completed yet"}`}
        action={
          <Select
            size="sm"
            icon={ArrowUpDown}
            value={period}
            onChange={setPeriod}
            options={PERIODS}
            placement="bottom-end"
            aria-label="Period"
            className="w-auto bg-surface-2"
          />
        }
      />
      {hasData ? (
        <StatStrip
          stats={[
            {
              label: "Effective profit",
              value: <AnimatedNumber value={t.profit} format={signedInr} />,
              tone: t.profit < 0 ? "bad" : undefined,
              sub: `Final ${inrCompact(t.finalInr)} − principal ${inrCompact(t.principalDone)}`,
            },
            {
              label: "Return on principal",
              value: <AnimatedNumber value={t.roi} format={(x) => pct(x)} />,
              tone: t.roi < 0 ? "bad" : undefined,
              sub: "Profit ÷ principal, completed records",
            },
            {
              label: "Profit if TDS reclaimed",
              value: <AnimatedNumber value={t.profitExTds} format={signedInr} />,
              tone: t.profitExTds < 0 ? "bad" : undefined,
              sub: "TDS is credited against your income tax",
            },
            {
              label: "Best record",
              value: <AnimatedNumber value={t.best?.calc.profit ?? 0} format={signedInr} />,
              sub: t.best ? `${t.best.holder_name} · ${t.best.platform}, ${date(t.best.received_date)}` : "—",
            },
          ]}
        />
      ) : (
        <div className="border-t border-line">
          <EmptyState
            icon={TrendingUp}
            title="Nothing to analyse yet"
            body="Once you mark a record as received, its profit, ROI and spread show up here."
          />
        </div>
      )}
    </Card>
  );
}

export function AnalysisView({ rows, accounts: accountList, today }) {
  const [period, setPeriod] = useState("all");
  const list = filterByPeriod(rows, period, today);
  const t = totals(list);
  const months = monthly(list);
  const rates = rateSeries(list);
  const accounts = byAccount(list.filter((r) => r.calc.completed)).sort((a, b) => b.profit - a.profit);
  const tdsAccounts = byAccount(list.filter((r) => r.calc.tds > 0)).sort((a, b) => b.tds - a.tds);
  const tdsFy = tdsByFy(list);
  const tdsRows = list.filter((r) => r.calc.tds > 0);

  return (
    <div className="flex flex-col gap-4">
      <Summary t={t} period={period} setPeriod={setPeriod} />

      {!t.completedCount && !t.tds ? null : (
        <Stagger key={period} className="flex flex-col gap-4">
          <div className="grid gap-4 xl:grid-cols-3">
            <Item className="xl:col-span-2">
              <Card className="h-full p-6">
                <CardHeader title="Monthly profit" hint="Grouped by the month the INR came back" />
                <MonthlyBars data={months} height={260} />
              </Card>
            </Item>
            <Item>
              <Card className="h-full p-6">
                <CardHeader title="Profit breakdown" hint="Final INR received, split three ways" />
                {t.completedCount ? (
                  <CompositionDonut netPrincipal={t.netPrincipalDone} tds={t.tdsDone} profit={t.profit} size={190} />
                ) : (
                  <p className="py-16 text-center text-[13px] text-muted">No completed records in this period.</p>
                )}
              </Card>
            </Item>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <Item className="xl:col-span-2">
              <Card className="h-full p-6">
                <CardHeader
                  title="USDT spread"
                  hint="What each USDT really cost you (principal ÷ USDT) against what you sold it for"
                />
                <RateLines data={rates} height={240} />
              </Card>
            </Item>
            <Item>
              <Card className="h-full p-6">
                <CardHeader title="Profit by account" hint="Completed records only" />
                {accounts.length ? (
                  <HBars items={accounts.map((a) => ({ key: a.key, label: a.label, sub: a.sub, value: a.profit }))} />
                ) : (
                  <p className="text-[13px] text-muted">No completed records.</p>
                )}
                <div className="mt-6 grid grid-cols-2 gap-2 border-t border-line pt-4">
                  <div className="rounded-xl bg-surface-2 px-3 py-2.5">
                    <p className="text-[12px] text-muted">Avg cost / USDT</p>
                    <p className="text-[15px] text-ink tabular">₹{number(t.avgCost)}</p>
                  </div>
                  <div className="rounded-xl bg-surface-2 px-3 py-2.5">
                    <p className="text-[12px] text-muted">Avg sell / USDT</p>
                    <p className="text-[15px] text-ink tabular">₹{number(t.avgSell)}</p>
                  </div>
                </div>
              </Card>
            </Item>
          </div>

          {/* TDS */}
          <Item>
            <Card className="p-6">
              <CardHeader
                title="TDS paid"
                hint="Tax collected on remittances above the ₹10 lakh free limit"
                action={
                  <span className="flex items-center gap-1.5 rounded-full bg-info-bg px-2.5 py-1 text-[12px] text-info">
                    <Info size={12} /> Claim it when you file your ITR
                  </span>
                }
              />
              <div className="grid gap-6 lg:grid-cols-[260px_1fr_1fr]">
                <div className="rounded-2xl bg-surface-2 p-5">
                  <div className="mb-2 grid size-9 place-items-center rounded-xl bg-tds/15 text-tds">
                    <ReceiptText size={17} />
                  </div>
                  <p className="text-[13px] text-muted">Total TDS</p>
                  <p className="font-display text-[30px] leading-tight text-ink tabular">{inr(t.tds)}</p>
                  <p className="mt-1 text-[12px] text-muted">
                    on {tdsRows.length} record{tdsRows.length === 1 ? "" : "s"} ·{" "}
                    {t.principal ? ((t.tds / t.principal) * 100).toFixed(2) : "0.00"}% of all principal
                  </p>
                  {tdsFy.length ? (
                    <ul className="mt-4 flex flex-col gap-1.5 border-t border-line pt-3 text-[13px]">
                      {tdsFy.map((f) => (
                        <li key={f.key} className="flex justify-between">
                          <span className="text-ink-soft">{f.label}</span>
                          <span className="text-ink tabular">{inr(f.value)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                <div>
                  <p className="mb-3 text-[13px] text-ink-soft">By account</p>
                  {tdsAccounts.length ? (
                    <HBars
                      color="var(--series-tds)"
                      items={tdsAccounts.map((a) => ({ key: a.key, label: a.label, sub: a.sub, value: a.tds }))}
                    />
                  ) : (
                    <p className="text-[13px] text-muted">No TDS in this period. Every remittance stayed inside the free limit.</p>
                  )}
                </div>
                <div>
                  <p className="mb-3 text-[13px] text-ink-soft">Records with TDS</p>
                  {tdsRows.length ? (
                    <ul className="flex flex-col divide-y divide-line text-[13px]">
                      {tdsRows.slice(0, 6).map((r) => (
                        <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                          <span className="min-w-0">
                            <span className="block truncate text-ink">
                              {r.holder_name} · {r.platform}
                            </span>
                            <span className="text-[12px] text-muted">
                              {date(r.remit_date)} · {inrCompact(r.calc.principal)} principal
                            </span>
                          </span>
                          <span className="text-right tabular">
                            <span className="block text-ink">{inr(r.calc.tds)}</span>
                            <span className="text-[11px] text-muted">
                              {((r.calc.tds / r.calc.principal) * 100).toFixed(1)}%
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[13px] text-muted">None.</p>
                  )}
                </div>
              </div>
            </Card>
          </Item>
        </Stagger>
      )}
      <ReportExport rows={rows} accounts={accountList} today={today} defaults={{ type: "analysis", preset: presetFromPeriod(period) }} />
    </div>
  );
}
