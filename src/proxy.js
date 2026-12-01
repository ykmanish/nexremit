import { NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "nx_session";
// Owner pages.
const PROTECTED = ["/dashboard", "/records", "/transactions", "/analysis", "/accounts", "/reports", "/payouts", "/investors"];
// Pages for the people the owner pays.
const PORTAL = ["/portal"];
const AUTH_PAGES = ["/login", "/signup"];

/** "owner", "member" or null. */
async function sessionRole(request) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token || !process.env.SESSION_SECRET) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), { algorithms: ["HS256"] });
    if (payload.userId) return "owner";
    if (payload.memberId) return "member";
    return null;
  } catch {
    return null;
  }
}

const under = (pathname, list) => list.some((p) => pathname === p || pathname.startsWith(`${p}/`));
const home = (role) => (role === "member" ? "/portal" : "/dashboard");

// Optimistic redirects only. Every page and Server Action re-checks the session itself.
export async function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const isOwnerPage = pathname === "/" || under(pathname, PROTECTED);
  const isPortal = under(pathname, PORTAL);
  const isAuthPage = AUTH_PAGES.includes(pathname);
  if (!isOwnerPage && !isPortal && !isAuthPage) return NextResponse.next();

  const role = await sessionRole(request);
  if ((isOwnerPage || isPortal) && !role) {
    const url = new URL("/login", request.nextUrl);
    if (pathname !== "/") url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }
  if (isOwnerPage && role === "member") return NextResponse.redirect(new URL("/portal", request.nextUrl));
  if (isPortal && role === "owner") return NextResponse.redirect(new URL("/dashboard", request.nextUrl));
  if ((isAuthPage || pathname === "/") && role && request.method === "GET") {
    // A signing link opened while logged in as someone else: let them switch accounts.
    if (isAuthPage && request.nextUrl.searchParams.get("switch") === "1") return NextResponse.next();
    return NextResponse.redirect(new URL(home(role), request.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|brand|icon.svg|.*\\.(?:png|svg|ico|jpg|webp)$).*)"],
};
