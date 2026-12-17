import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { exchangeCode, seal, STATE_COOKIE, TOKEN_COOKIE } from "@/lib/gmail";

/** Google sends the tester back here. Swap the code for tokens and keep them only in an encrypted cookie. */
export async function GET(req: NextRequest) {
  const jar = await cookies();
  const back = (status: string) => NextResponse.redirect(new URL(`/join?gmail=${status}`, req.url));
  const state = req.nextUrl.searchParams.get("state");
  const code = req.nextUrl.searchParams.get("code");
  const expected = jar.get(STATE_COOKIE)?.value;
  jar.delete(STATE_COOKIE);
  if (req.nextUrl.searchParams.get("error")) return back("declined");
  if (!code || !state || state !== expected) return back("failed");
  try {
    const tokens = await exchangeCode(code, req.nextUrl.origin);
    jar.set(TOKEN_COOKIE, seal(tokens), { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", maxAge: 60 * 60 * 24 * 7, path: "/" });
    return back("connected");
  } catch (e) {
    console.warn("[regulars] Gmail sign-in failed:", e instanceof Error ? e.message : e);
    return back("failed");
  }
}
