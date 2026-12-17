import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { consentUrl, gmailConfigured, STATE_COOKIE } from "@/lib/gmail";

/** Send the tester to Google's consent screen for read-only Gmail access. */
export async function GET(req: NextRequest) {
  if (!gmailConfigured()) return NextResponse.redirect(new URL("/join?gmail=not-configured", req.url));
  const state = randomBytes(16).toString("hex");
  (await cookies()).set(STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", maxAge: 600, path: "/" });
  return NextResponse.redirect(consentUrl(req.nextUrl.origin, state));
}
