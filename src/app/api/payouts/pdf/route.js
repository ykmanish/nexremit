import { cookies } from "next/headers";
import { collections } from "@/lib/mongo";
import { SESSION_COOKIE, decrypt } from "@/lib/session";
import { signatureIntact } from "@/lib/signing";
import { PAYOUT_STATUSES, filterPayouts } from "@/lib/payouts";
import { rangeLabel } from "@/lib/report/html";
import { buildPayoutReceipt, buildPayoutStatement } from "@/lib/report/payouts";
import { renderPdf } from "@/lib/report/pdf";
import { appOrigin } from "@/lib/origin";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

/**
 * GET /api/payouts/pdf?id=12                         one payout's receipt
 * GET /api/payouts/pdf?holder=Mayur&from=…&to=…&status=signed   a statement
 * Works for the owner and for the person paid (only their own payouts).
 */
export async function GET(request) {
  const session = await decrypt((await cookies()).get(SESSION_COOKIE)?.value);
  const { payouts, members, users } = await collections();

  let scope;
  let ownerId;
  let lockedHolder = null;
  if (session?.userId) {
    ownerId = Number(session.userId);
    scope = { owner_id: ownerId };
  } else if (session?.memberId) {
    const member = await members.findOne({ id: Number(session.memberId), has_login: true });
    if (!member || member.must_change_password) return Response.json({ error: "Log in to download." }, { status: 401 });
    ownerId = member.owner_id;
    lockedHolder = member.holder_name;
    scope = {
      owner_id: ownerId,
      member_id: member.id,
      $or: [{ sign_token: { $type: "string" } }, { signature: { $type: "object" } }],
    };
  } else {
    return Response.json({ error: "Log in to download." }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const owner = await users.findOne({ id: ownerId }, { projection: { _id: 0, name: 1 } });
  const ownerName = owner?.name ?? "Nexarrow Remit";
  const verifyBase = appOrigin(request);
  const day = today();

  try {
    let doc;
    if (/^\d+$/.test(sp.get("id") ?? "")) {
      const payout = await payouts.findOne({ ...scope, id: Number(sp.get("id")) }, { projection: { _id: 0 } });
      if (!payout) return Response.json({ error: "Payout not found." }, { status: 404 });
      if (payout.member_id) {
        const m = await members.findOne({ id: payout.member_id }, { projection: { _id: 0, email_verified_at: 1 } });
        payout.email_verified_at = m?.email_verified_at ?? null;
      }
      doc = buildPayoutReceipt({ payout, ownerName, intact: payout.signature ? signatureIntact(payout) : null, verifyBase, today: day });
    } else {
      const from = DATE_RE.test(sp.get("from") ?? "") ? sp.get("from") : null;
      const to = DATE_RE.test(sp.get("to") ?? "") ? sp.get("to") : null;
      const status = PAYOUT_STATUSES.some((s) => s.value === sp.get("status")) ? sp.get("status") : "all";
      const holder = lockedHolder ?? (String(sp.get("holder") ?? "").trim().slice(0, 80) || null);
      const all = await payouts.find(scope, { projection: { _id: 0 } }).sort({ pay_date: -1, id: -1 }).toArray();
      const list = filterPayouts(all, { from, to, holder, payoutStatus: status }).map((p) =>
        p.signature ? { ...p, intact: signatureIntact(p) } : p,
      );
      doc = buildPayoutStatement({
        payouts: list,
        ownerName,
        holder: holder ? (list[0]?.holder_name ?? holder) : null,
        rangeText: rangeLabel({ from, to }, day),
        statusLabel: status !== "all" ? PAYOUT_STATUSES.find((s) => s.value === status).label : null,
        verifyBase,
        today: day,
      });
    }
    const pdf = await renderPdf(doc.html, doc.footer);
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${doc.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[payouts pdf]", error);
    return Response.json({ error: "Couldn't build the PDF. Try again in a moment." }, { status: 500 });
  }
}
