import { cookies } from "next/headers";
import { collections } from "@/lib/mongo";
import { SESSION_COOKIE, decrypt } from "@/lib/session";
import { rangeLabel } from "@/lib/report/html";
import { buildInvestorReport } from "@/lib/report/investors";
import { renderPdf } from "@/lib/report/pdf";
import { appOrigin } from "@/lib/origin";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

/**
 * GET /api/investors/pdf?holder=Kunal&from=2026-04-01&to=2026-12-01
 * The owner gets one investor or everyone; an investor only ever gets their own.
 */
export async function GET(request) {
  const session = await decrypt((await cookies()).get(SESSION_COOKIE)?.value);
  const { users, members, accounts, payouts, member_entries, volume_moves } = await collections();
  const sp = request.nextUrl.searchParams;

  let ownerId;
  let holder = String(sp.get("holder") ?? "").trim().slice(0, 80) || null;
  if (session?.userId) {
    ownerId = Number(session.userId);
  } else if (session?.memberId) {
    const m = await members.findOne({ id: Number(session.memberId), has_login: true });
    if (!m || m.must_change_password) return Response.json({ error: "Log in to download." }, { status: 401 });
    ownerId = m.owner_id;
    holder = m.holder_name;
  } else {
    return Response.json({ error: "Log in to download." }, { status: 401 });
  }

  const from = DATE_RE.test(sp.get("from") ?? "") ? sp.get("from") : null;
  const to = DATE_RE.test(sp.get("to") ?? "") ? sp.get("to") : null;
  const f = { from, to: from && to && to < from ? from : to };

  const [owner, memberList, accountList, payoutList, entryList, moveList] = await Promise.all([
    users.findOne({ id: ownerId }, { projection: { _id: 0, name: 1 } }),
    members.find({ owner_id: ownerId }, { projection: { _id: 0, holder_name: 1, email: 1, has_login: 1 } }).toArray(),
    accounts.find({ user_id: ownerId }, { projection: { _id: 0, holder_name: 1 } }).toArray(),
    payouts.find({ owner_id: ownerId }, { projection: { _id: 0, holder_name: 1, pay_date: 1, emi_amount: 1, profit_amount: 1 } }).toArray(),
    member_entries.find({ owner_id: ownerId }, { projection: { _id: 0 } }).toArray(),
    volume_moves.find({ owner_id: ownerId }, { projection: { _id: 0 } }).toArray(),
  ]);

  let names = [...new Set([...accountList.map((a) => a.holder_name), ...memberList.map((m) => m.holder_name)])].sort((a, b) => a.localeCompare(b));
  if (holder) names = names.filter((n) => same(n, holder));
  if (holder && !names.length) return Response.json({ error: "Investor not found." }, { status: 404 });

  const people = names.map((name) => {
    const m = memberList.find((x) => same(x.holder_name, name));
    return {
      name,
      email: m?.has_login ? m.email : null,
      moves: moveList.filter((x) => same(x.holder_name, name)),
      entries: entryList.filter((x) => same(x.holder_name, name)),
      payouts: payoutList.filter((x) => same(x.holder_name, name)),
    };
  });

  try {
    const day = today();
    const doc = buildInvestorReport({
      people,
      ownerName: owner?.name ?? "Nexarrow Remit",
      holder,
      f,
      rangeText: rangeLabel(f, day),
      verifyBase: appOrigin(request),
      today: day,
    });
    const pdf = await renderPdf(doc.html, doc.footer);
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${doc.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[investors pdf]", error);
    return Response.json({ error: "Couldn't build the PDF. Try again in a moment." }, { status: 500 });
  }
}
