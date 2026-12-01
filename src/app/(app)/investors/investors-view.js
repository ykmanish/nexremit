"use client";

import { useActionState, useState } from "react";
import { CreditCard, Loader2, Pencil, Send, UserRound } from "lucide-react";
import { setVolume } from "@/app/actions/payouts";
import { inr, inrCompact, initials } from "@/lib/format";
import { ENTRY_KINDS, ledgerTotals, monthShortName, monthlyLedger } from "@/lib/ledger";
import { LedgerTable, VolumeCard, shortDate } from "@/components/ledger";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, StatStrip, buttonClass, cn, inputClass } from "@/components/ui";
import { Modal } from "@/components/motion";
import { Select } from "@/components/select";

function VolumeForm({ person, onDone }) {
  const [state, action, pending] = useActionState(async (prev, fd) => {
    const res = await setVolume(prev, fd);
    if (res?.ok) onDone();
    return res;
  }, null);
  const errors = state?.errors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="holder_name" value={person.name} />
      <Field label="Investment volume" htmlFor="volume" error={errors.volume || errors.holder_name} hint="The total amount this person has invested with you.">
        <Input id="volume" name="volume" inputMode="decimal" prefix="₹" defaultValue={person.volume ?? ""} autoFocus aria-invalid={Boolean(errors.volume) || undefined} />
      </Field>
      <Field label="Note (optional)" htmlFor="volume_note" hint="E.g. “Added ₹2L in December”. Shown to them too.">
        <input id="volume_note" name="note" className={inputClass} placeholder="Why it changed" />
      </Field>
      {state?.message ? <p className="text-[13px] text-bad">{state.message}</p> : null}
      <button type="submit" disabled={pending} className={buttonClass("ink", "lg", "w-full")}>
        {pending ? <Loader2 size={18} className="animate-spin" /> : null}
        Save volume
      </button>
    </form>
  );
}

function summarize(p) {
  const rows = monthlyLedger({ payouts: p.payouts, entries: p.entries });
  return { rows, t: ledgerTotals(rows) };
}

export function InvestorsView({ people, today }) {
  const [selected, setSelected] = useState(people[0]?.name ?? "");
  const [modal, setModal] = useState({ open: false, n: 0 });
  const person = people.find((p) => p.name === selected) ?? people[0];

  if (!people.length) {
    return (
      <Card>
        <EmptyState icon={UserRound} title="No people yet" body="Add a remittance account first. Each account holder shows up here as an investor." />
      </Card>
    );
  }

  const all = people.map((p) => ({ ...p, ...summarize(p) }));
  const sum = (k) => all.reduce((s, p) => s + p.t[k], 0);
  const totalVolume = all.reduce((s, p) => s + (p.volume ?? 0), 0);
  const { rows, t } = summarize(person);
  const thisMonth = today.slice(0, 7);
  const recent = [...person.entries].sort((a, b) => b.month.localeCompare(a.month) || b.id - a.id).slice(0, 12);

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-0">
        <CardHeader className="mb-0 px-5 pb-4 pt-5 sm:px-6" title="All investors" hint="Volume you set, plus what each person adds in their portal" />
        <StatStrip
          stats={[
            { label: "Total volume", value: inrCompact(totalVolume), sub: `${all.filter((p) => p.volume != null).length} of ${all.length} set` },
            { label: "Money sent to you", value: inrCompact(sum("sent")), sub: "Added by them" },
            { label: "Card charges", value: inrCompact(sum("charges")), sub: "Added by them" },
            { label: "EMI + profit paid", value: inrCompact(sum("emi") + sum("profit")), sub: "From Payouts" },
          ]}
        />
        <div className="overflow-x-auto px-3 pb-3 sm:px-4">
          <table className="w-full min-w-[640px] text-[14px]">
            <thead>
              <tr className="text-left text-[12px] text-muted">
                <th className="px-3 pb-2 pt-4 font-normal">Person</th>
                <th className="px-3 pb-2 pt-4 text-right font-normal">Volume</th>
                <th className="px-3 pb-2 pt-4 text-right font-normal">Sent to you</th>
                <th className="px-3 pb-2 pt-4 text-right font-normal">Card charges</th>
                <th className="px-3 pb-2 pt-4 text-right font-normal">This month sent</th>
              </tr>
            </thead>
            <tbody>
              {all.map((p) => {
                const on = p.name === person.name;
                const month = p.rows.find((r) => r.month === thisMonth);
                return (
                  <tr
                    key={p.name}
                    onClick={() => setSelected(p.name)}
                    className={cn("cursor-pointer border-t border-line transition-colors", on ? "bg-lime/25" : "hover:bg-surface-3/60")}
                  >
                    <td className="px-3 py-3">
                      <span className="flex items-center gap-2.5">
                        <span className="grid size-8 place-items-center rounded-full bg-ink font-display text-[11px] text-surface">{initials(p.name)}</span>
                        <span className="text-ink">{p.name}</span>
                        {!p.hasLogin ? <Badge>No login</Badge> : null}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right text-ink tabular">{p.volume != null ? inr(p.volume) : <span className="text-muted">Not set</span>}</td>
                    <td className="px-3 py-3 text-right text-info tabular">{inr(p.t.sent)}</td>
                    <td className="px-3 py-3 text-right text-bad tabular">{inr(p.t.charges)}</td>
                    <td className="px-3 py-3 text-right text-ink-soft tabular">{inr(month?.sent ?? 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-2">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-ink font-display text-[14px] text-surface">{initials(person.name)}</span>
          <div>
            <h2 className="font-display text-[24px] leading-tight text-ink">{person.name}</h2>
            <p className="text-[12px] text-muted">{person.hasLogin ? person.email : "No login yet. Set one up in Payouts so they can add charges and transfers."}</p>
          </div>
        </div>
        <Select
          value={person.name}
          onChange={setSelected}
          aria-label="Person"
          size="sm"
          className="w-48"
          options={people.map((p) => ({ value: p.name, label: p.name }))}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <VolumeCard
          volume={person.volume}
          updatedAt={person.volumeUpdatedAt}
          note={person.volumeNote}
          history={person.volumeHistory}
          action={
            <Button variant={person.volume != null ? "outline" : "primary"} size="sm" onClick={() => setModal((m) => ({ open: true, n: m.n + 1 }))}>
              <Pencil size={14} /> {person.volume != null ? "Update" : "Set volume"}
            </Button>
          }
        />
        <Card className="p-6">
          <p className="text-[13px] text-muted">From {person.name}&apos;s portal</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-tile-blue px-4 py-3.5 text-tile-blue-fg">
              <p className="flex items-center gap-1.5 text-[12px] opacity-80">
                <Send size={13} /> Sent to you
              </p>
              <p className="mt-1 font-display text-[22px] tabular">{inr(t.sent)}</p>
            </div>
            <div className="rounded-2xl bg-tile-rose px-4 py-3.5 text-tile-rose-fg">
              <p className="flex items-center gap-1.5 text-[12px] opacity-80">
                <CreditCard size={13} /> Card charges
              </p>
              <p className="mt-1 font-display text-[22px] tabular">{inr(t.charges)}</p>
            </div>
            <div className="rounded-2xl bg-surface-3 px-4 py-3.5">
              <p className="text-[12px] text-muted">EMI paid to them</p>
              <p className="mt-1 font-display text-[22px] text-ink tabular">{inr(t.emi)}</p>
            </div>
            <div className="rounded-2xl bg-tile-mint px-4 py-3.5 text-tile-mint-fg">
              <p className="text-[12px] opacity-80">Profit paid to them</p>
              <p className="mt-1 font-display text-[22px] tabular">{inr(t.profit)}</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="mb-3 px-1">
          <h2 className="font-display text-[20px] leading-tight text-ink">Month by month</h2>
          <p className="text-[13px] text-muted">What {person.name} sent and paid in card charges, next to what you paid them.</p>
        </div>
        <LedgerTable rows={rows} sentLabel="Sent to you" emptyBody={`Nothing from ${person.name} yet. Once they add money sent or card charges, it shows here.`} />
      </Card>

      {recent.length ? (
        <Card className="p-4 sm:p-5">
          <div className="mb-3 px-1">
            <h2 className="font-display text-[20px] leading-tight text-ink">Latest entries</h2>
            <p className="text-[13px] text-muted">Added by {person.name}</p>
          </div>
          <ul className="flex flex-col gap-2">
            {recent.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", e.kind === "transfer" ? "bg-tile-blue text-tile-blue-fg" : "bg-tile-rose text-tile-rose-fg")}>
                  {e.kind === "transfer" ? <Send size={16} /> : <CreditCard size={16} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-ink">
                    {ENTRY_KINDS[e.kind].label} · {monthShortName(e.month)}
                  </span>
                  <span className="block truncate text-[12px] text-muted">
                    {e.note || "No note"} · added {shortDate(`${e.created_at.replace(" ", "T")}Z`)}
                  </span>
                </span>
                <span className="font-display text-[17px] text-ink tabular">{inr(e.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Modal
        open={modal.open}
        onClose={() => setModal((m) => ({ ...m, open: false }))}
        title={`Investment volume for ${person.name}`}
        description="They see this amount and its history in their portal."
        size="sm"
      >
        <VolumeForm key={modal.n} person={person} onDone={() => setModal((m) => ({ ...m, open: false }))} />
      </Modal>
    </div>
  );
}
