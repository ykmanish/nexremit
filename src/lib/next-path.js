/** A same-site path to go to after login, or the fallback. Blocks open redirects. */
export function safeNext(value, fallback) {
  const s = String(value ?? "");
  if (!s.startsWith("/") || s.startsWith("//") || s.startsWith("/\\") || s.length > 300) return fallback;
  return s;
}
