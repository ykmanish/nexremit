// Payouts: EMI and/or profit the owner pays to an account holder. Shared by the
// server (actions, PDFs) and the browser (lists, filters). No secrets here.

export const PAYOUT_STATUSES = [
  { value: "all", label: "All payouts" },
  { value: "signed", label: "Signed" },
  { value: "awaiting", label: "Awaiting signature" },
  { value: "draft", label: "Not sent to sign" },
];

/** draft (no link yet) → awaiting (link shared) → signed. */
export function payoutStatus(p) {
  if (p.signature) return "signed";
  if (p.sign_token) return "awaiting";
  return "draft";
}

export const payoutTotal = (p) => (Number(p.emi_amount) || 0) + (Number(p.profit_amount) || 0);

/** What the payout covers, e.g. "EMI + Profit". */
export function payoutKind(p) {
  const parts = [];
  if (p.emi_amount > 0) parts.push("EMI");
  if (p.profit_amount > 0) parts.push("Profit");
  return parts.join(" + ") || "—";
}

/** Payout as the browser sees it: no signing secrets or signature image bytes. */
export function publicPayout(p, { withToken = false } = {}) {
  const { sign_token, signature, ...rest } = p;
  return {
    ...rest,
    sign_token: withToken ? (sign_token ?? null) : undefined,
    status: payoutStatus(p),
    total: payoutTotal(p),
    signature: signature
      ? {
          at: signature.at,
          email: signature.email,
          name: signature.name,
          code: signature.code,
          hash: signature.hash,
        }
      : null,
  };
}

export function payoutTotals(list) {
  return list.reduce(
    (t, p) => {
      t.emi += Number(p.emi_amount) || 0;
      t.profit += Number(p.profit_amount) || 0;
      t.total += payoutTotal(p);
      t.count += 1;
      if (payoutStatus(p) === "signed") t.signed += 1;
      return t;
    },
    { emi: 0, profit: 0, total: 0, count: 0, signed: 0 },
  );
}

/** Payouts in a date range / person / status (date range on the pay date). */
export function filterPayouts(list, f) {
  const holder = f.holder?.toLowerCase();
  const status = f.payoutStatus ?? "all";
  return list.filter(
    (p) =>
      (!f.from || p.pay_date >= f.from) &&
      (!f.to || p.pay_date <= f.to) &&
      (!holder || p.holder_name.toLowerCase() === holder) &&
      (status === "all" || payoutStatus(p) === status),
  );
}

/** "A1B2-C3D4-E5F6" style code from a hex hash. */
export function verificationCode(hash) {
  return hash.slice(0, 12).toUpperCase().replace(/(.{4})(?=.)/g, "$1-");
}
