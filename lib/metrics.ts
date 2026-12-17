// Scoring a scan against the truth the sample generator wrote down. This is how the POC's numbers are measured
// on sample data now, and the same scoring runs on real testers once they confirm or split each merge.
import type { Email } from "./types.ts";
import { scanRules, type ScanResult } from "./scan/engine.ts";
import { inboxFor, TESTERS } from "./inbox/personas.ts";

export interface Score {
  persona: string;
  emails: number;
  /** Regulars the scan found. */
  found: number;
  /** Regulars that really exist in the inbox (paid 2+ times, not health, not a friend). */
  real: number;
  /** Found regulars whose card holds exactly one real person's payments, all of them. */
  mergedRight: number;
  /** Emails sorted correctly: person payments read as payments, everything else not. */
  sortedRight: number;
  /** Real person payments the scan missed. */
  missedPayments: number;
  /** Health receipts that reached the regulars list (should be 0). */
  healthLeaked: number;
  /** Friends that reached the regulars list (should be 0). */
  friendsLeaked: number;
}

export function score(id: string, inbox: Email[], result: ScanResult = scanRules(inbox)): Score {
  const truthOf = new Map(inbox.map((e) => [e.id, e.truth]));
  const decided = new Map(result.decisions.map((d) => [d.emailId, d.verdict]));

  const byKey = new Map<string, string[]>();
  for (const e of inbox) {
    const k = e.truth?.providerKey;
    if (e.truth?.kind === "person" && k) byKey.set(k, [...(byKey.get(k) ?? []), e.id]);
  }
  const real = [...byKey.entries()].filter(([k, ids]) => ids.length >= 2 && !k.startsWith("health:") && !k.startsWith("friend:")).length;

  let mergedRight = 0;
  let healthLeaked = 0;
  let friendsLeaked = 0;
  for (const p of result.summary.regulars) {
    const keys = new Set(p.paymentIds.map((id) => truthOf.get(id)?.providerKey));
    const [k] = [...keys];
    if (keys.size === 1 && k && byKey.get(k)?.length === p.paymentIds.length) mergedRight++;
    if ([...keys].some((x) => x?.startsWith("health:"))) healthLeaked++;
    if ([...keys].some((x) => x?.startsWith("friend:"))) friendsLeaked++;
  }

  let sortedRight = 0;
  let missedPayments = 0;
  for (const e of inbox) {
    const v = decided.get(e.id) ?? "skip";
    const isPay = e.truth?.kind === "person";
    if (isPay === (v === "payment")) sortedRight++;
    if (isPay && v !== "payment") missedPayments++;
  }

  return { persona: id, emails: inbox.length, found: result.summary.regulars.length, real, mergedRight, sortedRight, missedPayments, healthLeaked, friendsLeaked };
}

export interface PocNumbers {
  testers: number;
  regularsPerPerson: number;
  realPerPerson: number;
  mergeAccuracy: number;
  sortAccuracy: number;
  healthLeaked: number;
  friendsLeaked: number;
  atOrAbove5: number;
  scores: Score[];
}

/** The POC's go/no-go number and its companions, measured over the twenty generated testers with the built-in rules. */
export function pocNumbers(): PocNumbers {
  const scores = TESTERS.map((t) => score(t.id, inboxFor(t.id)));
  const sum = (f: (s: Score) => number) => scores.reduce((a, s) => a + f(s), 0);
  return {
    testers: scores.length,
    regularsPerPerson: sum((s) => s.found) / scores.length,
    realPerPerson: sum((s) => s.real) / scores.length,
    mergeAccuracy: sum((s) => s.mergedRight) / Math.max(1, sum((s) => s.found)),
    sortAccuracy: sum((s) => s.sortedRight) / sum((s) => s.emails),
    healthLeaked: sum((s) => s.healthLeaked),
    friendsLeaked: sum((s) => s.friendsLeaked),
    atOrAbove5: scores.filter((s) => s.found >= 5).length,
    scores,
  };
}
