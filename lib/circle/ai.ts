// Server-only. Claude's one job in an ask: turn a parent's plain-English question into filters.
// Ranking stays in plain code (rank.ts), so who comes first never depends on the AI.
import * as z from "zod/v4";
import { askJson, withFallback } from "../ai/claude.ts";
import type { Produced, WorkType } from "../types.ts";
import { DAYS } from "./data.ts";
import { parseAskRules, type AskFilters } from "./rank.ts";

const WORKS = ["sitter", "nanny", "cleaner", "tutor", "dog walker", "handyman", "lawn care", "music teacher"] as const satisfies readonly WorkType[];

export const AskSchema = z.object({
  work: z.array(z.enum(WORKS)).describe("Kinds of help asked for. Empty if the question doesn't say."),
  radiusMiles: z.number().nullable().describe("Distance limit in miles if stated. 2 for 'nearby' or 'close'. Null if not stated."),
  days: z.array(z.enum(DAYS as unknown as readonly ["Mon", ...string[]])).describe("Days asked for. 'Weekends' = Sat, Sun. 'Weeknights' or 'after school' = Mon to Fri."),
  times: z.array(z.enum(["morning", "afternoon", "evening"])).describe("Times of day asked for. 'Nights' and 'date night' = evening; 'after school' = afternoon."),
  ages: z.array(z.enum(["baby", "toddler", "school-age", "teen"])).describe("Kids' ages mentioned: baby under 18 months, toddler to age 4, school-age 5 to 12, teen 13+."),
  what: z.string().nullable().describe("One speciality word to match against receipts, e.g. 'piano', 'spanish', 'math', 'plumbing'. Null if none."),
  unmet: z.array(z.string()).describe("Things asked for that payment receipts can't show, in a few words each: 'CPR training', 'a background check', 'speaks French'. Empty if none."),
});

const SYSTEM = `A US parent asks their school circle for home help in plain English. Turn the question into search filters.
The search can only check what families' payment receipts show: the kind of help, where the provider works, which days and times families book them, the ages of the kids in families who rehire them, and words in receipt memos (a speciality like piano or Spanish).
Anything else the parent wants (certifications, background checks, languages spoken, personality, having a car) goes in "unmet", so the app can say plainly that receipts can't show it.`;

export async function parseAsk(text: string): Promise<Produced<AskFilters>> {
  return withFallback(
    async () => {
      const a = await askJson({ schema: AskSchema, system: SYSTEM, text, effort: "low" });
      return {
        work: a.work,
        radius: a.radiusMiles ? Math.min(25, Math.max(1, a.radiusMiles)) : 5,
        days: DAYS.filter((d) => (a.days as string[]).includes(d)),
        times: a.times,
        ages: a.ages,
        what: a.what ?? undefined,
        unmet: a.unmet,
      } satisfies AskFilters;
    },
    () => parseAskRules(text),
  );
}
