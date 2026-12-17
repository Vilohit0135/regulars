// The whole scan with the built-in rules, start to finish, in one synchronous call.
// The sign-up scan runs the same steps through the API so Claude can do the reading; the pitch and the tests run this.
import type { Decision, Email, Payment, Provider } from "../types.ts";
import { couldBePayment } from "./prefilter.ts";
import { classifyRules } from "./rules.ts";
import { buildProviders, resolveRules, summarize, type Cluster, type ScanSummary } from "./resolve.ts";

export interface ScanResult {
  scanned: number;
  candidates: Email[];
  decisions: Decision[];
  payments: Payment[];
  clusters: Cluster[];
  providers: Provider[];
  summary: ScanSummary;
}

export function paymentsOf(decisions: Decision[]): Payment[] {
  return decisions.filter((d) => d.verdict === "payment" && d.payment && Number.isFinite(d.payment.amount)).map((d) => d.payment!);
}

export function scanRules(emails: Email[]): ScanResult {
  const candidates = emails.filter(couldBePayment);
  const decisions = candidates.map(classifyRules);
  const payments = paymentsOf(decisions);
  const clusters = resolveRules(payments);
  const providers = buildProviders(payments, clusters);
  return { scanned: emails.length, candidates, decisions, payments, clusters, providers, summary: summarize(providers) };
}
