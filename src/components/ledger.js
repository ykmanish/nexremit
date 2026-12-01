// Investor ledger building blocks, shared by the owner's Investors page and the
// investor portal. No hooks, so Server and Client Components can both use them.
import { PiggyBank } from "lucide-react";
import { inr } from "@/lib/format";
import { ledgerTotals, monthShortName } from "@/lib/ledger";
import { Card, EmptyState, cn } from "@/components/ui";

const dateTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
export const shortDate = (iso) => (iso ? dateTime.format(new Date(iso)) : "—");

const money = (v, tone) =>
  v ? <span className={cn("tabular", tone)}>{inr(v)}</span> : <span className="text-muted">—</span>;

/** Month | Sent | Card charges | EMI | Profit, with a totals row. */
export function LedgerTable({ rows, sentLabel = "Money sent", emptyBody }) {
  if (!rows.length) {
    return <EmptyState icon={PiggyBank} title="Nothing yet" body={emptyBody ?? "Monthly money sent, card charges and payouts show up here."} className="py-10" />;
  }
  const t = ledgerTotals(rows);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-[14px]">
        <thead>
          <tr className="text-left text-[12px] text-muted">
            <th className="px-3 pb-2 font-normal">Month</th>
            <th className="px-3 pb-2 text-right font-normal">{sentLabel}</th>
            <th className="px-3 pb-2 text-right font-normal">Card charges</th>
            <th className="px-3 pb-2 text-right font-normal">EMI paid</th>
            <th className="px-3 pb-2 text-right font-normal">Profit paid</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.month} className="border-t border-line">
              <td className="px-3 py-3 text-ink">{monthShortName(r.month)}</td>
              <td className="px-3 py-3 text-right">{money(r.sent, "text-info")}</td>
              <td className="px-3 py-3 text-right">{money(r.charges, "text-bad")}</td>
              <td className="px-3 py-3 text-right">{money(r.emi, "text-ink")}</td>
              <td className="px-3 py-3 text-right">{money(r.profit, "text-good")}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-line-strong bg-surface-3/60">
            <td className="rounded-l-xl px-3 py-3 text-ink">Total</td>
            <td className="px-3 py-3 text-right text-ink tabular">{inr(t.sent)}</td>
            <td className="px-3 py-3 text-right text-ink tabular">{inr(t.charges)}</td>
            <td className="px-3 py-3 text-right text-ink tabular">{inr(t.emi)}</td>
            <td className="rounded-r-xl px-3 py-3 text-right text-ink tabular">{inr(t.profit)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** Investment volume with when it last changed and its history. */
export function VolumeCard({ volume, updatedAt, note, history = [], action, by }) {
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted">Investment volume</p>
          <p className="mt-1 font-display text-[36px] leading-none tracking-[-0.02em] text-ink tabular">
            {volume != null ? inr(volume) : "Not set"}
          </p>
          <p className="mt-2 text-[12px] text-muted">
            {volume != null ? `Set ${by ? `by ${by} ` : ""}on ${shortDate(updatedAt)}${note ? ` · ${note}` : ""}` : by ? `${by} hasn't set it yet.` : "Set how much this person has invested."}
          </p>
        </div>
        {action}
      </div>
      {history.length > 1 ? (
        <div className="mt-5 border-t border-line pt-4">
          <p className="mb-2 text-[12px] text-muted">History</p>
          <ul className="flex flex-col gap-1.5">
            {history.slice(0, 6).map((h, i) => (
              <li key={`${h.at}-${i}`} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="text-ink-soft">
                  {shortDate(h.at)}
                  {h.note ? <span className="text-muted"> · {h.note}</span> : null}
                </span>
                <span className="text-ink tabular">{inr(h.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
