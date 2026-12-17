// Server-only. Claude's two jobs in a scan, each with the built-in rules as fallback:
//  1. Read candidate emails: is this a payment to a person, a company receipt, or neither? Pull out payee, amount, handle, memo.
//  2. Merge names: decide which payee strings are the same real person, name them, label the work, and say why.
// Claude never counts. Visits, totals and cadence are worked out in plain code (resolve.ts) from what it returns.
import * as z from "zod/v4";
import { askJson, withFallback } from "../ai/claude.ts";
import { forAi } from "../inbox/generate.ts";
import { WORK_TYPES, type Decision, type Email, type Payment, type Produced, type Source, type WorkType } from "../types.ts";
import { classifyRules } from "./rules.ts";
import { resolveRules, type Cluster } from "./resolve.ts";

const SOURCES = ["venmo", "cashapp", "zelle", "paypal", "card", "square", "jobber", "housecall", "rover", "invoice", "other"] as const satisfies readonly Source[];
const WORKS = WORK_TYPES as unknown as readonly [WorkType, ...WorkType[]];

export const ReadSchema = z.object({
  decisions: z.array(
    z.object({
      emailId: z.string(),
      verdict: z.enum(["payment", "business", "skip"]),
      reason: z.string().describe("Under 12 words, plain English, e.g. 'Venmo payment to Maria Gomez for sitting'"),
      payment: z
        .object({
          amount: z.number().describe("Dollars paid, as a number"),
          payee: z.string().describe("The payee exactly as the email writes it, e.g. 'SQ *MARIA G' or 'Sparkle by Rosa'"),
          person: z.string().nullable().describe("The individual's name when shown separately from the payee: a signature, 'Technician:', 'Served by', the clinician. Null if none."),
          handle: z.string().nullable().describe("The payee's payment handle, cashtag or email address, e.g. '@maria-g', '$KelseyBrown41', 'leah@gmail.com'. Null if none."),
          source: z.enum(SOURCES),
          memo: z.string().nullable().describe("The note or line item, e.g. 'Friday night sitting'. Null if none."),
          workHint: z.enum(WORKS).nullable().describe("The kind of help, from this email alone. Null if it can't be told."),
        })
        .nullable()
        .describe("Only when verdict is 'payment'. Null otherwise."),
    }),
  ),
});

const READ_SYSTEM = `You read a US parent's emails and find the payments they made to the people who help at home: babysitters, nannies, cleaners, tutors, dog walkers, handymen, lawn care, music teachers, and also health providers.

For each email, pick one verdict:
- payment: the user paid an individual person or a small independent provider. Includes payment-app notices (Venmo "You paid", completed requests, Cash App "You sent", Zelle sent alerts, PayPal sent), card alerts at small merchants (a "SQ *" prefix means a small Square seller), and receipts or invoices marked paid from a provider (Square, Jobber, Housecall Pro, Rover, SimplePractice, or the provider's own email).
- business: the user paid a company, chain or platform for goods, food, rides, subscriptions or a donation (DoorDash, Amazon, Uber, Target, Netflix, a PTA).
- skip: not a payment the user made: statements, promotions, newsletters, unpaid requests, money the user received, account notices.

For a payment:
- source: venmo, cashapp, zelle (bank Zelle alerts), paypal, card (card transaction alerts), square, jobber, housecall, rover, invoice (a provider's own receipt email, or a practice billing system like SimplePractice), other.
- workHint: "health" for anything medical, therapy, counseling, dental or occupational therapy, however it is paid. "personal" for paying back a friend or family member: meals, drinks, tickets, gifts, splitting costs. Otherwise the kind of help, or null if the email doesn't say.
- Copy names exactly as written. Never invent an amount, a name or a handle the email doesn't show.

Return exactly one decision for every email id you are given.`;

const BATCH = 25;

function emailText(e: Email): string {
  const s = forAi(e);
  return `<email id="${s.id}">\nFrom: ${s.from}\nDate: ${s.date.slice(0, 10)}\nSubject: ${s.subject}\n\n${s.body}\n</email>`;
}

async function readBatch(emails: Email[]): Promise<Decision[]> {
  const out = await askJson({ schema: ReadSchema, system: READ_SYSTEM, text: emails.map(emailText).join("\n\n"), effort: "low" });
  const byId = new Map(out.decisions.map((d) => [d.emailId, d]));
  return emails.map((e) => {
    const d = byId.get(e.id);
    // Anything Claude left out, or a payment without a readable amount, goes to the rules for that one email.
    if (!d || (d.verdict === "payment" && (!d.payment || !Number.isFinite(d.payment.amount)))) return classifyRules(e);
    const decision: Decision = { emailId: e.id, verdict: d.verdict, reason: d.reason };
    if (d.verdict === "payment" && d.payment) {
      const p = d.payment;
      decision.payment = {
        emailId: e.id,
        date: e.date,
        amount: p.amount,
        payee: p.payee,
        person: p.person ?? undefined,
        handle: p.handle ?? undefined,
        source: p.source,
        memo: p.memo ?? undefined,
        workHint: p.workHint ?? undefined,
      } satisfies Payment;
    }
    return decision;
  });
}

/** Read up to a few dozen candidate emails. Batches run side by side. */
export async function readEmails(emails: Email[]): Promise<Produced<Decision[]>> {
  return withFallback(
    async () => {
      const batches: Email[][] = [];
      for (let i = 0; i < emails.length; i += BATCH) batches.push(emails.slice(i, i + BATCH));
      return (await Promise.all(batches.map(readBatch))).flat();
    },
    () => emails.map(classifyRules),
  );
}

export const MergeSchema = z.object({
  providers: z.array(
    z.object({
      identityIds: z.array(z.string()).describe("Every identity id that is this one real person or provider"),
      name: z.string().describe("Their real name as best known: full name if any identity shows it, else first name and initial, else the business name"),
      workType: z.enum(WORKS),
      evidence: z.array(z.string()).describe("Why these identities are one person: 0 to 3 short sentences that quote the names, e.g. '“SQ *MARIA G” is a card cut-off of Maria Gomez'. Empty for a single identity. No counts or amounts."),
      confidence: z.enum(["high", "medium", "low"]).describe("high: a shared handle, email or full name. medium: first name plus initial, a business named after them, a 'Served by'. low: a guess."),
    }),
  ),
});

const MERGE_SYSTEM = `You merge the names a parent paid people under into real people.
The same person often shows up several ways: a card alert cuts "Maria Gomez" to "SQ *MARIA G"; Rover shows "Jess T."; a Square receipt is from "Sparkle by Rosa" and says "Served by Rosa"; a Housecall Pro receipt is from "Okafor Handyman Services" with "Technician: David Okafor"; Zelle shouts "ROSA MARTINEZ".

Rules:
- Merge identities that are clearly one person: same handle or email, same full name, a card cut-off that fits only one person, a business named after them, "Served by" a first name only one payee has.
- Never merge two different people who only share a first name (Maria Gomez the sitter and Maria Chen the piano teacher are two people). Never merge on a shared surname alone when the first names differ.
- Friends and family being paid back (workType "personal") stay as their own entries.
- Health providers keep workType "health".
- Every identity id appears in exactly one provider.`;

interface Identity {
  id: string;
  payee: string;
  person?: string;
  handle?: string;
  payments: Payment[];
}

function identitiesOf(payments: Payment[]): Identity[] {
  const map = new Map<string, Identity>();
  for (const p of payments) {
    const sig = `${p.payee}|${p.person ?? ""}|${p.handle ?? ""}`.toLowerCase();
    let id = map.get(sig);
    if (!id) map.set(sig, (id = { id: `i${map.size + 1}`, payee: p.payee, person: p.person, handle: p.handle, payments: [] }));
    id.payments.push(p);
  }
  return [...map.values()];
}

function describe(i: Identity): string {
  const amounts = i.payments.map((p) => p.amount);
  const dates = i.payments.map((p) => p.date.slice(0, 10)).sort();
  return JSON.stringify({
    id: i.id,
    payee: i.payee,
    person: i.person ?? null,
    handle: i.handle ?? null,
    sources: [...new Set(i.payments.map((p) => p.source))],
    payments: i.payments.length,
    amounts: [Math.min(...amounts), Math.max(...amounts)],
    dates: [dates[0], dates[dates.length - 1]],
    memos: [...new Set(i.payments.map((p) => p.memo).filter(Boolean))].slice(0, 4),
    workHints: [...new Set(i.payments.map((p) => p.workHint).filter(Boolean))],
  });
}

/** Merge payee names into people. */
export async function mergeNames(payments: Payment[]): Promise<Produced<Cluster[]>> {
  return withFallback(
    async () => {
      const ids = identitiesOf(payments);
      const out = await askJson({ schema: MergeSchema, system: MERGE_SYSTEM, text: `Identities:\n${ids.map(describe).join("\n")}`, effort: "medium" });
      const byId = new Map(ids.map((i) => [i.id, i]));
      const used = new Set<string>();
      const clusters: Cluster[] = [];
      for (const p of out.providers) {
        const mine = p.identityIds.filter((x) => byId.has(x) && !used.has(x));
        if (!mine.length) continue;
        mine.forEach((x) => used.add(x));
        clusters.push({
          paymentIds: mine.flatMap((x) => byId.get(x)!.payments.map((pay) => pay.emailId)),
          name: p.name,
          workType: p.workType,
          evidence: mine.length > 1 ? p.evidence.slice(0, 3) : [],
          confidence: mine.length > 1 ? p.confidence : "high",
        });
      }
      // Any identity Claude left out is resolved by the rules on its own.
      const left = ids.filter((i) => !used.has(i.id)).flatMap((i) => i.payments);
      return left.length ? [...clusters, ...resolveRules(left)] : clusters;
    },
    () => resolveRules(payments),
  );
}
