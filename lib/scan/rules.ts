// The built-in receipt reader. Runs when Claude is off or fails.
// One pattern per known sender. It can only read formats it was written for; Claude reads the rest.
import type { Decision, Email, Payment, Source } from "../types.ts";
import { guessWork } from "./work.ts";

const COMPANIES = /doordash|amazon|uber|lyft|target|netflix|starbucks|spotify|instacart|apple\.com|\bpta\b|lincolnpta/i;

const amountIn = (s: string) => {
  const m = s.match(/\$\s?([\d,]+(?:\.\d{2})?)/);
  return m ? Number(m[1].replace(/,/g, "")) : NaN;
};
const line = (body: string, label: string) => body.match(new RegExp(`${label}:?\\s*(.+)`, "i"))?.[1]?.trim();
const handleIn = (s: string) => s.match(/@[a-z0-9][\w-]{2,}/i)?.[0];
const nameOf = (from: string) => from.replace(/<[^>]*>/, "").replace(/"/g, "").trim();
const domainOf = (from: string) => (from.match(/<([^>]+)>/)?.[1] ?? from).split("@")[1]?.toLowerCase() ?? "";

function pay(e: Email, source: Source, payee: string, amount: number, extra: Partial<Payment> = {}): Decision {
  const payment: Payment = { emailId: e.id, date: e.date, amount, payee, source, ...extra };
  payment.workHint = guessWork(payment.memo, payee, e.subject, e.body);
  return { emailId: e.id, verdict: "payment", reason: `${payment.workHint === "health" ? "Health receipt" : "Payment"} to ${payment.person ?? payee}`, payment };
}

export function classifyRules(e: Email): Decision {
  const domain = domainOf(e.from);
  const s = e.subject;
  const b = e.body;
  const skip = (reason: string): Decision => ({ emailId: e.id, verdict: "skip", reason });

  if (COMPANIES.test(domain) || COMPANIES.test(e.from)) {
    return Number.isFinite(amountIn(b)) && /receipt|order|payment|total|gift/i.test(s + b)
      ? { emailId: e.id, verdict: "business", reason: `Receipt from a company (${nameOf(e.from)})` }
      : skip("Company email, not a payment");
  }

  if (domain.endsWith("venmo.com")) {
    let m = s.match(/^You paid (.+?) \$([\d,.]+)/);
    if (m) return pay(e, "venmo", m[1], Number(m[2].replace(/,/g, "")), { handle: handleIn(b), memo: line(b, "Note") });
    m = s.match(/^You completed (.+?)'s request/);
    if (m) return pay(e, "venmo", m[1], amountIn(b), { handle: handleIn(b), memo: b.match(/"(.+)"/)?.[1] });
    return skip("Venmo email that isn't a payment");
  }

  if (domain.endsWith("paypal.com")) {
    const m = s.match(/You sent a payment of \$([\d,.]+) USD to (.+)$/);
    if (m) return pay(e, "paypal", m[2], Number(m[1].replace(/,/g, "")), { memo: b.match(/Note to [^:]+:\s*(.+)/)?.[1] });
    return skip("PayPal email that isn't a payment");
  }

  if (domain.endsWith("squareup.com")) {
    const m = s.match(/^Receipt from (.+)$/);
    if (m) {
      const total = b.match(/Total \$([\d,.]+)/);
      return pay(e, "square", m[1], total ? Number(total[1].replace(/,/g, "")) : amountIn(b), { person: line(b, "Served by"), memo: b.split("\n")[1]?.replace(/\s+\$.*/, "") });
    }
  }

  if (domain.endsWith("getjobber.com")) {
    const m = s.match(/from (.+?)(?: \(paid\))?$/);
    if (m && /paid/i.test(b)) {
      const signer = b.match(/—\s*([A-Z][a-z]+ [A-Z][a-z]+)/)?.[1];
      return pay(e, "jobber", m[1], amountIn(b.match(/Total:.*$/m)?.[0] ?? b), { person: signer, memo: b.split("\n")[2] });
    }
  }

  if (domain.endsWith("housecallpro.com")) {
    const m = s.match(/receipt from (.+)$/i);
    if (m) return pay(e, "housecall", m[1], amountIn(line(b, "Total") ?? b), { person: line(b, "Technician"), memo: line(b, "Job") });
  }

  if (domain.endsWith("rover.com")) {
    const m = s.match(/receipt: (.+) with (.+)$/i);
    if (m) return pay(e, "rover", m[2].replace(/\.$/, "."), amountIn(b), { memo: m[1] });
  }

  if (domain.endsWith("simplepractice.com")) {
    const m = s.match(/receipt from (.+)$/i);
    const clinician = b.match(/Session with (.+)/)?.[1];
    if (m) return pay(e, "invoice", m[1], amountIn(b), { person: clinician, memo: "Session" });
  }

  if (/chase\.com|bankofamerica\.com|wellsfargo\.com|capitalone\.com/.test(domain)) {
    let m = s.match(/transaction with (.+)$/i);
    if (m) {
      const merchant = m[1].trim();
      if (COMPANIES.test(merchant)) return { emailId: e.id, verdict: "business", reason: `Card charge at a company (${merchant})` };
      return pay(e, "card", merchant, amountIn(s));
    }
    m = s.match(/You sent \$([\d,.]+) to (.+)$/i);
    if (m) return pay(e, "zelle", m[2], Number(m[1].replace(/,/g, "")), { memo: line(b, "Memo") });
    return skip("Bank email that isn't a payment");
  }

  // A provider emailing their own receipt: "Receipt: Math tutoring, 4 sessions" from leahpark.tutor@gmail.com.
  if (/receipt|invoice/i.test(s) && /payment received|paid/i.test(b) && /gmail|yahoo|outlook|icloud|aol/.test(domain)) {
    const addr = e.from.match(/<([^>]+)>/)?.[1];
    return pay(e, "invoice", nameOf(e.from), amountIn(b), { memo: s.replace(/^(receipt|invoice):?\s*/i, ""), handle: addr });
  }

  // Looks like money went to someone, but in a format these rules weren't written for. Say so rather than guess.
  if (/you (sent|paid)/i.test(s) && Number.isFinite(amountIn(s + b))) return skip(`A payment format the built-in rules don't know (${nameOf(e.from)}). Claude reads it.`);
  return skip(/receipt/i.test(s) ? "Mentions a receipt but shows no payment" : "Not a payment");
}
