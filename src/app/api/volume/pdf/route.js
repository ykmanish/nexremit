import { cookies } from "next/headers";
import { collections } from "@/lib/mongo";
import { SESSION_COOKIE, decrypt } from "@/lib/session";
import { moveReceiptPdf } from "@/lib/notify";
import { appOrigin } from "@/lib/origin";

const CI = { locale: "en", strength: 2 };

/** GET /api/volume/pdf?id=3 — a volume movement's stamped certificate, for the owner or that investor. */
export async function GET(request) {
  const session = await decrypt((await cookies()).get(SESSION_COOKIE)?.value);
  const id = Number(request.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id)) return Response.json({ error: "Record not found." }, { status: 404 });
  const { volume_moves, members } = await collections();

  let filter;
  if (session?.userId) {
    filter = { id, owner_id: Number(session.userId) };
  } else if (session?.memberId) {
    const member = await members.findOne({ id: Number(session.memberId), has_login: true });
    if (!member || member.must_change_password) return Response.json({ error: "Log in to download." }, { status: 401 });
    filter = { id, owner_id: member.owner_id, holder_name: member.holder_name };
  } else {
    return Response.json({ error: "Log in to download." }, { status: 401 });
  }

  const move = await volume_moves.findOne(filter, { collation: CI, projection: { _id: 0 } });
  if (!move) return Response.json({ error: "Record not found." }, { status: 404 });
  try {
    const { pdf, filename } = await moveReceiptPdf(move, appOrigin(request));
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[volume pdf]", error);
    return Response.json({ error: "Couldn't build the PDF. Try again in a moment." }, { status: 500 });
  }
}
