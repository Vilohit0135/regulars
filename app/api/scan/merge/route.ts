import { connection } from "next/server";
import * as z from "zod/v4";
import { mergeNames } from "@/lib/scan/ai";
import { resolveRules } from "@/lib/scan/resolve";

const SOURCES = ["venmo", "cashapp", "zelle", "paypal", "card", "square", "jobber", "housecall", "rover", "invoice", "other"] as const;

const Body = z.object({
  payments: z
    .array(
      z.object({
        emailId: z.string().max(80),
        date: z.string().max(40),
        amount: z.number(),
        payee: z.string().max(200),
        person: z.string().max(200).optional(),
        handle: z.string().max(200).optional(),
        source: z.enum(SOURCES),
        memo: z.string().max(300).optional(),
        workHint: z.string().max(40).optional(),
      }),
    )
    .max(2000),
});

/** Merge payee names into people. Always answers. */
export async function POST(req: Request) {
  await connection();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Send the payments to merge." }, { status: 400 });
  const payments = parsed.data.payments as Parameters<typeof resolveRules>[0];
  if (!payments.length) return Response.json({ value: [], by: "rules" });
  try {
    return Response.json(await mergeNames(payments));
  } catch (e) {
    const note = e instanceof Error ? e.message : "Merging failed.";
    return Response.json({ value: resolveRules(payments), by: "rules", note });
  }
}
