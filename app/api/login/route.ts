import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  checkPasscode,
  createSessionToken,
  isConfigured,
  safeNextPath,
} from "@/lib/auth";

/** Slows down guessing a little; a wrong passcode always costs this long. */
const FAILURE_DELAY_MS = 750;

function backToLogin(request: NextRequest, next: string, error: "invalid" | "unconfigured") {
  const url = new URL("/login", request.url);
  url.searchParams.set("error", error);
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const next = safeNextPath(form.get("next"));

  if (!isConfigured()) return backToLogin(request, next, "unconfigured");

  const passcode = form.get("passcode");
  if (typeof passcode !== "string" || !(await checkPasscode(passcode))) {
    await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS));
    return backToLogin(request, next, "invalid");
  }

  const response = NextResponse.redirect(new URL(next, request.url), 303);
  response.cookies.set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
