// Step one of a scan, before any AI: a cheap filter that keeps only emails that could be a payment.
// For Gmail it runs on Google's side as a search query, so everything else in the inbox is never downloaded.
// For the sample inbox the same rule runs here, so both paths behave alike.
import type { Email } from "../types.ts";

export const PAYMENT_SENDERS = [
  "venmo.com",
  "paypal.com",
  "squareup.com",
  "getjobber.com",
  "housecallpro.com",
  "rover.com",
  "zellepay.com",
  "chase.com",
  "bankofamerica.com",
  "wellsfargo.com",
  "capitalone.com",
  "simplepractice.com",
];

const SUBJECT_WORDS = ["receipt", "invoice", "you paid", "you sent", "you completed", "payment received", "payment receipt", "transaction with", "your order"];

/** The Gmail search the real scan sends. Only matching emails are ever fetched. */
export function gmailQuery(sinceDays = 365): string {
  const from = PAYMENT_SENDERS.map((d) => `from:${d}`).join(" OR ");
  const subject = SUBJECT_WORDS.map((w) => (w.includes(" ") ? `subject:"${w}"` : `subject:${w}`)).join(" OR ");
  return `newer_than:${sinceDays}d (${from} OR ${subject}) -in:spam -in:trash`;
}

function senderDomain(from: string): string {
  const m = from.match(/<([^>]+)>/);
  const addr = (m ? m[1] : from).toLowerCase();
  return addr.split("@")[1] ?? "";
}

/** The same rule as gmailQuery, run locally. */
export function couldBePayment(e: Email): boolean {
  const domain = senderDomain(e.from);
  if (PAYMENT_SENDERS.some((d) => domain === d || domain.endsWith(`.${d}`))) return true;
  const s = e.subject.toLowerCase();
  return SUBJECT_WORDS.some((w) => s.includes(w));
}
