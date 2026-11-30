import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";
import { safeNext } from "@/lib/next-path";
import { appOrigin } from "@/lib/origin";

// Clears a session whose user (or member login) no longer exists, then sends them to log in.
export async function GET(request) {
  // Behind nginx, request.url is the internal address (localhost:3400); use the public one.
  const url = new URL("/login", appOrigin(request));
  const next = safeNext(request.nextUrl.searchParams.get("next"), null);
  if (next) url.searchParams.set("next", next);
  const res = NextResponse.redirect(url);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
