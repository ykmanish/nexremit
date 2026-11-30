import "server-only";

/** Public origin of the app, e.g. https://remit.nexarrow.eu (APP_URL wins when set). */
export function appOrigin(request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = request.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? request.nextUrl.host;
  const proto = h.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}
