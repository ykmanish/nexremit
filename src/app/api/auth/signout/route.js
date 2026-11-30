import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";
import { safeNext } from "@/lib/next-path";

// Clears a session whose user (or member login) no longer exists, then sends them to log in.
export async function GET(request) {
  const url = new URL("/login", request.url);
  const next = safeNext(request.nextUrl.searchParams.get("next"), null);
  if (next) url.searchParams.set("next", next);
  const res = NextResponse.redirect(url);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
