import "server-only";
import { headers } from "next/headers";

/** Public origin from request headers, e.g. https://remit.nexarrow.eu (APP_URL wins when set). */
function originFrom(h, fallbackHost, fallbackProto) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? fallbackHost;
  const proto = h.get("x-forwarded-proto") ?? fallbackProto ?? "https";
  return `${proto}://${host}`;
}

/** In a route handler. */
export function appOrigin(request) {
  return originFrom(request.headers, request.nextUrl.host, request.nextUrl.protocol.replace(":", ""));
}

/** In a Server Action or Server Component. */
export async function requestOrigin() {
  const h = await headers();
  return originFrom(h, "localhost:3000", h.get("host")?.startsWith("localhost") ? "http" : "https");
}
