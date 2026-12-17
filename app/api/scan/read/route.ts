import { connection } from "next/server";
import * as z from "zod/v4";
import { readEmails } from "@/lib/scan/ai";
import { classifyRules } from "@/lib/scan/rules";

const Body = z.object({
  emails: z
    .array(z.object({ id: z.string().max(80), from: z.string().max(300), subject: z.string().max(500), date: z.string().max(40), body: z.string().max(4000) }))
    .min(1)
    .max(60),
});

/** Read a batch of candidate emails. Always answers: Claude when it can, the built-in rules when it can't. */
export async function POST(req: Request) {
  await connection();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Send 1 to 60 emails to read." }, { status: 400 });
  // Only these five fields go further. Anything else the browser sent (like the sample's truth) is dropped here.
  const emails = parsed.data.emails.map(({ id, from, subject, date, body }) => ({ id, from, subject, date, body }));
  try {
    return Response.json(await readEmails(emails));
  } catch (e) {
    const note = e instanceof Error ? e.message : "Reading failed.";
    return Response.json({ value: emails.map(classifyRules), by: "rules", note });
  }
}
