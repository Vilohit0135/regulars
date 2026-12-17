// The scan's test cases, each a small inbox with a known right answer, run against the real engine.
// The pitch page runs them when it builds; `npm test` runs them in the terminal.
import type { Email, Provider } from "./types.ts";
import { scanRules } from "./scan/engine.ts";
import { classifyRules } from "./scan/rules.ts";
import { summarize } from "./scan/resolve.ts";

export interface TestResult {
  n: number;
  name: string;
  expected: string;
  got: string;
  pass: boolean;
}

let seq = 0;
const mk = (from: string, subject: string, body: string, date: string): Email => ({ id: `t${++seq}`, from, subject, body, date: `${date}T18:00:00.000Z` });
const venmo = (name: string, amt: number, note: string, handle: string, date: string) =>
  mk("Venmo <venmo@venmo.com>", `You paid ${name} $${amt.toFixed(2)}`, `You paid ${name}\n$${amt.toFixed(2)}\nNote: ${note}\n${handle}`, date);

const names = (ps: Provider[]) => ps.map((p) => `${p.name} (${p.visits})`).join(", ") || "none";

const CASES: { name: string; expected: string; run: () => { got: string; pass: boolean } }[] = [
  {
    name: "Three names, one sitter",
    expected: "“SQ *MARIA G”, “Maria Gomez” and @maria-g become one regular with 3 visits",
    run: () => {
      const r = scanRules([
        mk("Chase <no.reply.alerts@chase.com>", "Your $120.00 transaction with SQ *MARIA G", "A charge of $120.00 at SQ *MARIA G was authorized.", "2026-03-06"),
        venmo("Maria Gomez", 110, "Friday sitting", "@maria-g", "2026-03-20"),
        mk("Venmo <venmo@venmo.com>", "You completed Maria Gomez's request", 'Maria Gomez requested $125.00\n"date night"\nYou paid @maria-g $125.00.', "2026-04-03"),
      ]);
      const reg = r.summary.regulars;
      return { got: names(reg), pass: reg.length === 1 && reg[0].visits === 3 && reg[0].name === "Maria Gomez" };
    },
  },
  {
    name: "Two Marias stay two people",
    expected: "Maria Gomez the sitter and Maria Chen the piano teacher are not merged",
    run: () => {
      const r = scanRules([
        venmo("Maria Gomez", 120, "sitting", "@maria-g", "2026-03-06"),
        venmo("Maria Gomez", 120, "sitting", "@maria-g", "2026-03-13"),
        venmo("Maria Chen", 180, "Piano lessons 🎹", "@mariachen-piano", "2026-03-02"),
        venmo("Maria Chen", 180, "Piano lessons 🎹", "@mariachen-piano", "2026-04-02"),
        mk("Chase <no.reply.alerts@chase.com>", "Your $115.00 transaction with SQ *MARIA G", "A charge of $115.00 at SQ *MARIA G.", "2026-03-27"),
      ]);
      const reg = r.summary.regulars;
      const gomez = reg.find((p) => p.name === "Maria Gomez");
      return { got: names(reg), pass: reg.length === 2 && gomez?.visits === 3 };
    },
  },
  {
    name: "A trading name and a first name",
    expected: "“Sparkle by Rosa” (Served by Rosa) and Zelle's “ROSA MARTINEZ” become Rosa Martinez",
    run: () => {
      const r = scanRules([
        mk("Sparkle by Rosa <receipts@messaging.squareup.com>", "Receipt from Sparkle by Rosa", "Sparkle by Rosa\nHome cleaning  $160.00\nTotal $160.00\nServed by Rosa", "2026-02-03"),
        mk("Bank of America <alerts@bankofamerica.com>", "You sent $160.00 to ROSA MARTINEZ", "Zelle® payment sent\nTo: ROSA MARTINEZ\nAmount: $160.00\nMemo: cleaning", "2026-02-17"),
      ]);
      const reg = r.summary.regulars;
      return { got: names(reg), pass: reg.length === 1 && reg[0].name === "Rosa Martinez" && reg[0].visits === 2 };
    },
  },
  {
    name: "A business named after its owner",
    expected: "Okafor Handyman Services (Technician: David Okafor) and “SQ *OKAFOR HANDYMAN” become David Okafor",
    run: () => {
      const r = scanRules([
        mk("Okafor Handyman Services via Housecall Pro <no-reply@housecallpro.com>", "Your receipt from Okafor Handyman Services", "Job: Fix garbage disposal\nTechnician: David Okafor\nTotal: $185.00", "2026-04-10"),
        mk("Chase <no.reply.alerts@chase.com>", "Your $240.00 transaction with SQ *OKAFOR HANDYMAN", "A charge of $240.00 at SQ *OKAFOR HANDYMAN.", "2026-07-02"),
      ]);
      const reg = r.summary.regulars;
      return { got: names(reg), pass: reg.length === 1 && reg[0].name === "David Okafor" };
    },
  },
  {
    name: "Same surname, different people",
    expected: "Hugo Lindqvist and Lindqvist Lawn & Garden (signed Zeke Lindqvist) stay apart",
    run: () => {
      const r = scanRules([
        venmo("Hugo Lindqvist", 90, "sitting", "@hugo-l", "2026-05-01"),
        venmo("Hugo Lindqvist", 90, "sitting", "@hugo-l", "2026-05-15"),
        mk("Lindqvist Lawn & Garden <notifications@getjobber.com>", "Invoice #1201 from Lindqvist Lawn & Garden (paid)", "Hi,\nThanks for your payment.\nMowing\nTotal: $70.00\nStatus: Paid\n— Zeke Lindqvist, Lindqvist Lawn & Garden", "2026-05-20"),
        mk("Lindqvist Lawn & Garden <notifications@getjobber.com>", "Invoice #1240 from Lindqvist Lawn & Garden (paid)", "Hi,\nThanks for your payment.\nMowing\nTotal: $70.00\nStatus: Paid\n— Zeke Lindqvist, Lindqvist Lawn & Garden", "2026-06-20"),
      ]);
      return { got: names(r.summary.regulars), pass: r.summary.regulars.length === 2 };
    },
  },
  {
    name: "Paying a friend back isn't help",
    expected: "Two Venmos to Priya for pizza and concert tickets don't make her a regular",
    run: () => {
      const r = scanRules([venmo("Priya Shah", 24, "🍕", "@priya-shah", "2026-02-01"), venmo("Priya Shah", 85, "concert tix", "@priya-shah", "2026-06-01")]);
      return { got: `regulars: ${names(r.summary.regulars)}; friends: ${names(r.summary.personal)}`, pass: r.summary.regulars.length === 0 && r.summary.personal.length === 1 };
    },
  },
  {
    name: "Health receipts are held back",
    expected: "Therapy sessions are found but kept out of the regulars list",
    run: () => {
      const s = (d: string) => mk("Bright Path Therapy <billing@simplepractice.com>", "Your receipt from Bright Path Therapy", "Payment received: $150.00\nSession with Dr. Elaine Moss", d);
      const r = scanRules([s("2026-03-01"), s("2026-03-15"), s("2026-03-29")]);
      return { got: `regulars: ${names(r.summary.regulars)}; held back: ${names(r.summary.heldBack)}`, pass: r.summary.regulars.length === 0 && r.summary.heldBack.length === 1 };
    },
  },
  {
    name: "Overtime isn't occupational therapy",
    expected: "A nanny paid “Weekly pay + 2 hrs OT” stays a nanny, not a health provider",
    run: () => {
      const z = (d: string, memo: string) => mk("Bank of America <alerts@bankofamerica.com>", "You sent $870.00 to GRACE MENSAH", `Zelle® payment sent\nTo: GRACE MENSAH\nAmount: $870.00\nMemo: ${memo}`, d);
      const r = scanRules([z("2026-03-06", "Weekly pay + 2 hrs OT"), z("2026-03-13", "Nanny week")]);
      return { got: names(r.summary.regulars) + ` [${r.summary.regulars[0]?.workType ?? "-"}]`, pass: r.summary.regulars[0]?.workType === "nanny" };
    },
  },
  {
    name: "A company receipt isn't a person",
    expected: "A DoorDash receipt is read as a company, not a regular",
    run: () => {
      const d = classifyRules(mk("DoorDash <no-reply@doordash.com>", "Your order from Lupa Trattoria", "Order receipt\nTotal charged $48.20", "2026-03-01"));
      return { got: d.verdict, pass: d.verdict === "business" };
    },
  },
  {
    name: "Talking about receipts isn't a receipt",
    expected: "A newsletter headlined “Why everyone is talking about receipts” is skipped",
    run: () => {
      const d = classifyRules(mk("The Morning Brew <crew@morningbrew.com>", "Why everyone is talking about receipts", "Good morning. The case for keeping your paper receipts.", "2026-03-01"));
      return { got: d.verdict, pass: d.verdict === "skip" };
    },
  },
  {
    name: "Paid once is not a regular",
    expected: "One plumber visit is listed as “paid once”, not as a regular",
    run: () => {
      const r = scanRules([mk("Becker Plumbing via Housecall Pro <no-reply@housecallpro.com>", "Your receipt from Becker Plumbing", "Job: Unclog kitchen drain\nTechnician: Tom Becker\nTotal: $240.00", "2026-07-01")]);
      return { got: `regulars: ${names(r.summary.regulars)}; once: ${names(r.summary.once)}`, pass: r.summary.regulars.length === 0 && r.summary.once.length === 1 };
    },
  },
  {
    name: "Cash is counted apart from email",
    expected: "A sitter added by hand as cash shows as a regular but never counts toward the email-only number",
    run: () => {
      const cash: Provider = { id: "cash-1", name: "Kayla Moore", aliases: [], workType: "sitter", paymentIds: [], visits: 10, total: 0, first: "2026-01-01", last: "2026-12-01", cadence: "about every week", evidence: [], confidence: "high", cash: true };
      const s = summarize([cash]);
      const fromEmail = s.regulars.filter((p) => !p.cash).length;
      return { got: `regulars shown: ${s.regulars.length}; from email: ${fromEmail}`, pass: s.regulars.length === 1 && fromEmail === 0 };
    },
  },
  {
    name: "Unknown formats go to Claude, never a guess",
    expected: "A Cash App receipt, which the built-in rules weren't written for, is left unread by the rules rather than guessed",
    run: () => {
      const d = classifyRules(mk("Cash App <cash@square.com>", "You sent $75.00 to Kelsey Brown", "You sent $75.00 to Kelsey Brown\nFor: Saturday sitting", "2026-05-02"));
      return { got: d.verdict, pass: d.verdict === "skip" };
    },
  },
];

export function runTests(): TestResult[] {
  return CASES.map((c, i) => {
    try {
      const { got, pass } = c.run();
      return { n: i + 1, name: c.name, expected: c.expected, got, pass };
    } catch (e) {
      return { n: i + 1, name: c.name, expected: c.expected, got: `Crashed: ${e instanceof Error ? e.message : e}`, pass: false };
    }
  });
}
