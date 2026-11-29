import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

// Clears a session whose user no longer exists, then sends them to log in.
export async function GET(request) {
  const res = NextResponse.redirect(new URL("/login", request.url));
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
