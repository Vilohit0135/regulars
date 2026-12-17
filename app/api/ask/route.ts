import { connection } from "next/server";
import * as z from "zod/v4";
import { parseAsk } from "@/lib/circle/ai";
import { parseAskRules } from "@/lib/circle/rank";

const Body = z.object({ text: z.string().trim().min(2).max(400) });

/** Turn an ask into filters. The page ranks with them in plain code. Always answers. */
export async function POST(req: Request) {
  await connection();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Type a question of a few words." }, { status: 400 });
  try {
    return Response.json(await parseAsk(parsed.data.text));
  } catch (e) {
    return Response.json({ value: parseAskRules(parsed.data.text), by: "rules", note: e instanceof Error ? e.message : "Reading the ask failed." });
  }
}
