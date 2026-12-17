import { cookies } from "next/headers";
import { connection } from "next/server";
import * as z from "zod/v4";
import { fetchCandidates, fresh, seal, TOKEN_COOKIE, unseal } from "@/lib/gmail";
import { gmailQuery } from "@/lib/scan/prefilter";

const Body = z.object({
  /** Only mail newer than this many days. The first scan reads a year; "check for new receipts" reads since the last scan. */
  sinceDays: z.number().int().min(1).max(730).default(365),
});

/** Fetch the tester's payment emails from Gmail. Nothing is stored on the server: the emails go straight back to their browser. */
export async function POST(req: Request) {
  await connection();
  const jar = await cookies();
  const saved = unseal(jar.get(TOKEN_COOKIE)?.value);
  if (!saved) return Response.json({ error: "Gmail isn't connected." }, { status: 401 });
  const { sinceDays } = Body.parse((await req.json().catch(() => ({}))) ?? {});
  try {
    const { tokens, changed } = await fresh(saved);
    if (changed) jar.set(TOKEN_COOKIE, seal(tokens), { httpOnly: true, sameSite: "lax", secure: new URL(req.url).protocol === "https:", maxAge: 60 * 60 * 24 * 7, path: "/" });
    const query = gmailQuery(sinceDays);
    const { total, emails, capped } = await fetchCandidates(tokens, query);
    return Response.json({ total, emails, capped, query });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Couldn't read Gmail." }, { status: 502 });
  }
}
