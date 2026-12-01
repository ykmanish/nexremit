// Investment volume as a record of movements: money coming in (invested, or
// coming back after a return) and money returned. Each one is signed by the
// investor, like a payout. Shared by the server and the browser.

export const MOVE_KINDS = {
  in: {
    label: "Money in",
    short: "In",
    verb: "invested",
    hint: "They invested, or money came back after a return",
    confirm: (amount, owner, date) => `I confirm I gave ${amount} to ${owner} on ${date} as my investment, and that I'm signing this myself.`,
    title: (amount) => `Confirm you invested ${amount}`,
  },
  return: {
    label: "Returned",
    short: "Returned",
    verb: "returned",
    hint: "You gave their volume back to them",
    confirm: (amount, owner, date) => `I confirm I received ${amount} back from ${owner} on ${date} out of my investment, and that I'm signing this myself.`,
    title: (amount) => `Confirm you got ${amount} back`,
  },
};

export const isMoveKind = (k) => Object.hasOwn(MOVE_KINDS, k);

/** draft (no link yet) → awaiting (link shared) → signed. */
export function moveStatus(m) {
  if (m.signature) return "signed";
  if (m.sign_token) return "awaiting";
  return "draft";
}

/** Movement as the browser sees it: no signature image, token only when asked. */
export function publicMove(m, { withToken = false } = {}) {
  const { sign_token, signature, ...rest } = m;
  return {
    ...rest,
    sign_token: withToken ? (sign_token ?? null) : undefined,
    status: moveStatus(m),
    signature: signature ? { at: signature.at, email: signature.email, name: signature.name, code: signature.code } : null,
  };
}

/** Invested, returned, current volume and signatures across movements. */
export function volumeTotals(moves) {
  return moves.reduce(
    (t, m) => {
      const a = Number(m.amount) || 0;
      if (m.kind === "in") t.invested += a;
      else if (m.kind === "return") t.returned += a;
      t.balance = t.invested - t.returned;
      t.count += 1;
      if (moveStatus(m) === "signed") t.signed += 1;
      if (moveStatus(m) === "awaiting") t.awaiting += 1;
      return t;
    },
    { invested: 0, returned: 0, balance: 0, count: 0, signed: 0, awaiting: 0 },
  );
}

/** Movements oldest first with the volume after each one. */
export function withRunningBalance(moves) {
  const sorted = [...moves].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  let balance = 0;
  return sorted.map((m) => {
    balance += m.kind === "in" ? Number(m.amount) || 0 : -(Number(m.amount) || 0);
    return { ...m, balance };
  });
}
