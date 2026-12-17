// The browser side of a scan, shared by sign-up (/join) and the profile's auto-update.
// Emails are fetched (Gmail) or opened (sample), sent to /api/scan/read in small batches, merged by /api/scan/merge,
// and turned into a vault of payment records. Raw email never reaches localStorage.
import { inboxFor } from "@/lib/inbox/personas";
import { couldBePayment, gmailQuery } from "@/lib/scan/prefilter";
import { buildProviders, summarize, type Cluster } from "@/lib/scan/resolve";
import { paymentsOf, scanRules } from "@/lib/scan/engine";
import type { By, Decision, Email, Payment, Produced } from "@/lib/types";
import { logged, type Vault, type VaultSource } from "@/components/profile/vault";

export type Phase = "fetching" | "reading" | "merging" | "done" | "error";

export interface Scan {
  source: VaultSource;
  total: number;
  candidates: Email[];
  decisions: Record<string, Decision>;
  inFlight: Set<string>;
  readBy?: By;
  readNote?: string;
  clusters?: Cluster[];
  mergeBy?: By;
  mergeNote?: string;
  phase: Phase;
  error?: string;
  query: string;
}

const BATCH = 25;
const PARALLEL = 3;

/** Drop the sample's answer key before anything leaves the page. */
export const strip = ({ id, from, subject, date, body }: Email): Email => ({ id, from, subject, date, body });

export async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({ error: `The server answered ${res.status}.` }));
  if (!res.ok) throw new Error(j.error ?? `The server answered ${res.status}.`);
  return j as T;
}

/** Read candidates in batches, a few at a time, reporting each batch as it lands. */
export async function readAll(emails: Email[], onBatch: (ds: Decision[], r: Produced<Decision[]>, ids: string[]) => void, onStart: (ids: string[]) => void = () => undefined) {
  const batches: Email[][] = [];
  for (let i = 0; i < emails.length; i += BATCH) batches.push(emails.slice(i, i + BATCH));
  let next = 0;
  const worker = async () => {
    while (next < batches.length) {
      const b = batches[next++];
      const ids = b.map((e) => e.id);
      onStart(ids);
      const r = await post<Produced<Decision[]>>("/api/scan/read", { emails: b.map(strip) });
      onBatch(r.value, r, ids);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, batches.length) }, worker));
}

export function emptyScan(source: VaultSource): Scan {
  return { source, total: 0, candidates: [], decisions: {}, inFlight: new Set(), phase: "fetching", query: gmailQuery() };
}

/**
 * Run a full scan. `update` receives each change to the live scan state (for the replay), and the finished vault is
 * returned. Cash entries from an earlier vault of the same source are kept.
 */
export async function runScan(source: VaultSource, update: (fn: (s: Scan) => Scan) => void, prev: Vault | null): Promise<Vault> {
  let total: number;
  let candidates: Email[];
  if (source.kind === "sample") {
    const inbox = inboxFor(source.id);
    total = inbox.length;
    candidates = inbox.filter(couldBePayment).map(strip);
  } else {
    const g = await post<{ total: number; emails: Email[]; capped: boolean }>("/api/gmail/fetch", { sinceDays: 365 });
    total = g.total;
    candidates = g.emails;
  }
  update((s) => ({ ...s, total, candidates, phase: "reading" }));

  let readBy: By = "claude";
  let readNote: string | undefined;
  const decisions: Record<string, Decision> = {};
  await readAll(
    candidates,
    (ds, r, ids) => {
      ds.forEach((d) => (decisions[d.emailId] = d));
      if (r.by === "rules") {
        readBy = "rules";
        readNote ??= r.note;
      }
      update((s) => {
        const inFlight = new Set(s.inFlight);
        ids.forEach((id) => inFlight.delete(id));
        return { ...s, decisions: { ...s.decisions, ...Object.fromEntries(ds.map((d) => [d.emailId, d])) }, inFlight, readBy, readNote };
      });
    },
    (ids) => update((s) => ({ ...s, inFlight: new Set([...s.inFlight, ...ids]) })),
  );

  update((s) => ({ ...s, phase: "merging" }));
  const payments = paymentsOf(Object.values(decisions));
  const m = await post<Produced<Cluster[]>>("/api/scan/merge", { payments });
  update((s) => ({ ...s, clusters: m.value, mergeBy: m.by, mergeNote: m.note, phase: "done" }));

  const sum = summarize(buildProviders(payments, m.value));
  const nCompany = Object.values(decisions).filter((d) => d.verdict === "business").length;
  let v: Vault = {
    v: 1,
    source,
    scannedAt: new Date().toISOString(),
    scanned: total,
    matched: candidates.length,
    seen: candidates.map((c) => c.id),
    payments,
    clusters: m.value,
    readBy,
    readNote,
    mergeBy: m.by,
    mergeNote: m.note,
    cash: prev && JSON.stringify(prev.source) === JSON.stringify(source) ? prev.cash : [],
    vouches: {},
    merges: {},
    log: [],
  };
  const who = (b: By) => (b === "claude" ? "Claude" : "The built-in rules");
  v = logged(v, "stayed", `The payment search matched ${candidates.length} of ${total.toLocaleString()} emails. The other ${(total - candidates.length).toLocaleString()} were never ${source.kind === "gmail" ? "downloaded" : "read"}.`);
  v = logged(v, "ai", `${who(readBy)} read ${candidates.length} emails: sender, subject, date and up to 1,500 characters of text each. Nothing was kept on the server.`);
  v = logged(v, "stayed", `Raw emails discarded. Kept ${payments.length} payment records (payee, amount, date, note) in this browser. Set aside ${nCompany} company receipts.`);
  v = logged(v, "ai", `${who(m.by)} merged names using payee names, handles, dates and amounts only. ${sum.regulars.length} regulars, ${sum.heldBack.length} health ${sum.heldBack.length === 1 ? "provider" : "providers"} held back, ${sum.personal.length} ${sum.personal.length === 1 ? "friend" : "friends"} left out.`);
  return v;
}

/** Gmail only: read anything new since the last scan, then merge everything again. */
export async function checkNew(vault: Vault): Promise<{ vault: Vault; fresh: number; added: number }> {
  const days = Math.max(1, Math.ceil((Date.now() - Date.parse(vault.scannedAt)) / 86_400_000) + 1);
  const g = await post<{ total: number; emails: Email[] }>("/api/gmail/fetch", { sinceDays: days });
  const seen = new Set(vault.seen);
  const fresh = g.emails.filter((e) => !seen.has(e.id));
  let added: Payment[] = [];
  let by: By = vault.readBy;
  if (fresh.length) {
    const all: Decision[] = [];
    await readAll(fresh, (ds, r) => {
      all.push(...ds);
      if (r.by === "rules") by = "rules";
    });
    added = paymentsOf(all);
  }
  let v = vault;
  if (added.length) {
    const payments = [...vault.payments, ...added];
    const m = await post<Produced<Cluster[]>>("/api/scan/merge", { payments });
    v = { ...v, payments, clusters: m.value, mergeBy: m.by, mergeNote: m.note, readBy: by };
  }
  v = logged(
    { ...v, seen: [...vault.seen, ...fresh.map((e) => e.id)], scannedAt: new Date().toISOString(), scanned: g.total },
    "stayed",
    `Checked for new receipts automatically: ${fresh.length} new matching ${fresh.length === 1 ? "email" : "emails"}, ${added.length} new ${added.length === 1 ? "payment" : "payments"}.`,
  );
  return { vault: v, fresh: fresh.length, added: added.length };
}

/** Build a finished vault from a sample inbox without the replay (the demo account on /find). Rules only, in the browser. */
export function quickSampleVault(id: string, name: string): Vault {
  const inbox = inboxFor(id);
  const r = scanRules(inbox.map(strip));
  const candidates = inbox.filter(couldBePayment);
  let v: Vault = {
    v: 1,
    source: { kind: "sample", id, name },
    scannedAt: new Date().toISOString(),
    scanned: inbox.length,
    matched: candidates.length,
    seen: candidates.map((c) => c.id),
    payments: r.payments,
    clusters: r.clusters,
    readBy: "rules",
    mergeBy: "rules",
    cash: [],
    vouches: {},
    merges: {},
    log: [],
  };
  v = logged(v, "stayed", `Demo account: ${name}'s sample inbox was scanned at sign-up with the built-in rules. ${r.payments.length} payment records kept in this browser.`);
  return v;
}
