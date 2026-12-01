// Investor ledger building blocks, shared by the owner's Investors page and the
// investor portal. No hooks, so Server and Client Components can both use them.
import { PiggyBank } from "lucide-react";
import { inr } from "@/lib/format";
import { ledgerTotals, monthShortName } from "@/lib/ledger";
import { EmptyState, cn } from "@/components/ui";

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
