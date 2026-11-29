import { NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "nx_session";
const PROTECTED = ["/dashboard", "/records", "/transactions", "/analysis", "/accounts", "/reports"];
const AUTH_PAGES = ["/login", "/signup"];

async function hasValidSession(request) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token || !process.env.SESSION_SECRET) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}

// Optimistic redirects only. Every page and Server Action re-checks the session itself.
export async function proxy(request) {
  const { pathname } = request.nextUrl;
  const isProtected = pathname === "/" || PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const isAuthPage = AUTH_PAGES.includes(pathname);
  if (!isProtected && !isAuthPage) return NextResponse.next();

  const signedIn = await hasValidSession(request);
  if (isProtected && !signedIn) {
    return NextResponse.redirect(new URL("/login", request.nextUrl));
  }
  if ((isAuthPage || pathname === "/") && signedIn && request.method === "GET") {
    return NextResponse.redirect(new URL("/dashboard", request.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|brand|icon.svg|.*\\.(?:png|svg|ico|jpg|webp)$).*)"],
};
