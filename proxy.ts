import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

/** Paths anyone may reach: the door itself, and the way out. */
const PUBLIC_PATHS = new Set(["/login", "/api/login", "/api/logout"]);

/**
 * Every request passes through here before any note is rendered or served
 * from cache. No valid session cookie means no notes.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (PUBLIC_PATHS.has(pathname)) {
    // Someone already inside who opens /login goes straight to the notes.
    if (signedIn && pathname === "/login") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  if (signedIn) return NextResponse.next();

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything except the framework's own static bundles and the site icons (app/favicon.ico, icon.svg, apple-icon.png).
  matcher: ["/((?!_next/static|favicon.ico|icon.svg|apple-icon.png|robots.txt).*)"],
};
