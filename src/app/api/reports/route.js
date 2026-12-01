import { cookies } from "next/headers";
import { getWorkspace } from "@/lib/dal";
import { SESSION_COOKIE, decrypt } from "@/lib/session";
import { parseFilters } from "@/lib/report-filters";
import { buildReport } from "@/lib/report/html";
import { renderPdf } from "@/lib/report/pdf";
import { appOrigin } from "@/lib/origin";

/**
 * GET /api/reports?type=transactions&from=2026-04-01&to=2026-11-29&holder=Mayur&account=3&status=completed&q=wise
 * Returns the signed-in user's report as a PDF download.
 */
export async function GET(request) {
  const session = await decrypt((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session?.userId) return Response.json({ error: "Log in to export reports." }, { status: 401 });

  const filters = parseFilters(request.nextUrl.searchParams);
  // Payout statements have their own route (signatures, stamps, member access).
  if (filters.type === "payouts" || filters.type === "investors") {
    const url = new URL(filters.type === "payouts" ? "/api/payouts/pdf" : "/api/investors/pdf", appOrigin(request));
    for (const k of ["holder", "from", "to", "status"]) if (request.nextUrl.searchParams.get(k)) url.searchParams.set(k, request.nextUrl.searchParams.get(k));
    return Response.redirect(url, 307);
  }
  try {
    const workspace = await getWorkspace();
    const { html, footer, filename } = buildReport(workspace, filters);
    const pdf = await renderPdf(html, footer);
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[reports]", error);
    return Response.json({ error: "Couldn't build the PDF. Try again in a moment." }, { status: 500 });
  }
}
