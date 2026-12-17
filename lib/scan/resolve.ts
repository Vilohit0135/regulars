// Merging a provider's many names into one person, and turning each merged group into a Provider card.
// The built-in resolver below runs when Claude is off. Either way, buildProviders does the counting in plain code,
// so visits, totals and cadence never depend on the AI's arithmetic.
import type { Confidence, Payment, Provider, WorkType } from "../types.ts";
import { SOURCE_LABEL } from "../types.ts";

/** A group of payments that belong to one person, with the reasons they were put together. */
export interface Cluster {
  paymentIds: string[];
  name?: string;
  workType?: WorkType;
  evidence: string[];
  confidence: Confidence;
}

const BUSINESS_WORDS = /\b(by|services?|care|co|company|cleaning|handyman|lawn|yard|garden|plumbing|therapy|counseling|dentistry|pediatric|ot|llc|inc|studio|academy)\b/i;
const TITLES = /^(dr|mr|mrs|ms|mx)\.?\s+/i;

const title = (s: string) => s.toLowerCase().replace(/(^|[\s'-])\S/g, (c) => c.toUpperCase());
const clean = (s: string) => s.replace(/^(SQ|TST|SP|PP)\s*\*\s*/i, "").replace(TITLES, "").replace(/,.*$/, "").trim();

interface Parsed {
  first?: string;
  last?: string;
  initial?: string;
  biz?: string;
}

/** Read a payee string as a person ("Maria Gomez", "MARIA G", "Jess T.") or a business ("Sparkle by Rosa"). */
export function parseName(raw: string | undefined): Parsed {
  if (!raw || raw.startsWith("@") || raw.includes("@")) return {};
  const s = clean(raw);
  if (!s) return {};
  if (BUSINESS_WORDS.test(s) || s.split(/\s+/).length > 3) {
    const out: Parsed = { biz: s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim() };
    const by = s.match(/\bby\s+([A-Za-z]+)$/i);
    if (by) out.first = by[1].toLowerCase();
    return out;
  }
  const parts = s.replace(/\./g, "").split(/\s+/);
  if (parts.length === 1) return { first: parts[0].toLowerCase() };
  const first = parts[0].toLowerCase();
  const lastRaw = parts[parts.length - 1].toLowerCase();
  return lastRaw.length === 1 ? { first, initial: lastRaw } : { first, last: lastRaw, initial: lastRaw[0] };
}

interface Group {
  ids: string[];
  firsts: Set<string>;
  lasts: Set<string>;
  initials: Set<string>;
  bizs: Set<string>;
  handles: Set<string>;
  aliases: Set<string>;
  sources: Set<string>;
  evidence: string[];
  weak: boolean;
}

function identityOf(p: Payment): Parsed & { handle?: string } {
  const fromPayee = parseName(p.payee);
  const fromPerson = parseName(p.person);
  return {
    first: fromPerson.first ?? fromPayee.first,
    last: fromPerson.last ?? fromPayee.last,
    initial: fromPerson.initial ?? fromPayee.initial,
    biz: fromPayee.biz,
    handle: p.handle?.toLowerCase(),
  };
}

const show = (s: string) => `“${s}”`;
const someAlias = (g: Group) => [...g.aliases][0];

export function resolveRules(payments: Payment[]): Cluster[] {
  // Payments written exactly alike start in one group.
  const bySig = new Map<string, Payment[]>();
  for (const p of payments) {
    const sig = `${p.payee}|${p.person ?? ""}|${p.handle ?? ""}`.toLowerCase();
    bySig.set(sig, [...(bySig.get(sig) ?? []), p]);
  }
  let groups: Group[] = [...bySig.values()].map((same) => {
    const p = same[0];
    const id = identityOf(p);
    const aliases = new Set([p.payee, p.person, p.handle].filter((x): x is string => !!x));
    return {
      ids: same.map((x) => x.emailId),
      firsts: new Set(id.first ? [id.first] : []),
      lasts: new Set(id.last ? [id.last] : []),
      initials: new Set(id.initial ? [id.initial] : []),
      bizs: new Set(id.biz ? [id.biz] : []),
      handles: new Set(id.handle ? [id.handle] : []),
      aliases,
      sources: new Set(same.map((x) => SOURCE_LABEL[x.source])),
      evidence: [],
      weak: false,
    };
  });

  const merge = (a: Group, b: Group, why: string | null, weak: boolean): Group => {
    const sameAliases = [...b.aliases].every((x) => a.aliases.has(x));
    return {
      ids: [...a.ids, ...b.ids],
      firsts: new Set([...a.firsts, ...b.firsts]),
      lasts: new Set([...a.lasts, ...b.lasts]),
      initials: new Set([...a.initials, ...b.initials]),
      bizs: new Set([...a.bizs, ...b.bizs]),
      handles: new Set([...a.handles, ...b.handles]),
      aliases: new Set([...a.aliases, ...b.aliases]),
      sources: new Set([...a.sources, ...b.sources]),
      evidence: [...a.evidence, ...b.evidence, ...(why && !sameAliases && !a.evidence.includes(why) ? [why] : [])],
      weak: a.weak || b.weak || weak,
    };
  };

  const fullNames = (g: Group) => [...g.firsts].flatMap((f) => [...g.lasts].map((l) => `${f} ${l}`));
  const overlap = <T,>(a: Set<T>, b: Set<T>) => [...a].find((x) => b.has(x));

  // Each pass tries one kind of link, strongest first, and repeats until nothing more joins.
  const passes: ((a: Group, b: Group, all: Group[]) => { why: string; weak: boolean } | null)[] = [
    (a, b) => {
      const h = overlap(a.handles, b.handles);
      return h ? { why: `Same payment handle ${h} on both`, weak: false } : null;
    },
    (a, b) => {
      const n = fullNames(a).find((x) => fullNames(b).includes(x));
      if (!n) return null;
      const where = [...new Set([...a.sources, ...b.sources])];
      return { why: where.length > 1 ? `Same name, ${title(n)}, on ${where.join(" and ")}` : `Same name, ${title(n)}, written two ways`, weak: false };
    },
    (a, b) => {
      const z = overlap(a.bizs, b.bizs);
      if (z) return { why: `Same business name, ${title(z)}`, weak: false };
      for (const x of a.bizs) for (const y of b.bizs) {
        const [short, long] = x.length < y.length ? [x, y] : [y, x];
        if (short.length >= 6 && long.startsWith(short)) return { why: `${show(title(short))} is the card network's cut-off of ${show(title(long))}`, weak: true };
      }
      return null;
    },
    (a, b) => {
      // "Okafor Handyman Services" joins David Okafor, unless the business already belongs to someone else with that surname.
      const named = (g: Group) => g.lasts.size > 0 && g.firsts.size > 0;
      const clash = (p: Group, z: Group) => named(z) && ![...z.firsts].some((f) => p.firsts.has(f));
      for (const l of a.lasts) for (const z of b.bizs) if (z.split(" ").includes(l) && !clash(a, b)) return { why: `The business ${show(title(z))} carries the surname ${title(l)}`, weak: true };
      for (const l of b.lasts) for (const z of a.bizs) if (z.split(" ").includes(l) && !clash(b, a)) return { why: `The business ${show(title(z))} carries the surname ${title(l)}`, weak: true };
      return null;
    },
    (a, b, all) => {
      // "MARIA G" or "Jess T." with no full last name joins the one person with that first name and initial.
      if (a.lasts.size || !a.initials.size || !a.firsts.size) return null;
      const f = [...a.firsts][0];
      const i = [...a.initials][0];
      const fits = (g: Group) => g.firsts.has(f) && [...g.lasts].some((l) => l[0] === i);
      if (!fits(b)) return null;
      if (all.filter((g) => g !== a && fits(g)).length !== 1) return null;
      return { why: `${show(someAlias(a))} matches ${title(`${f} ${[...b.lasts].find((l) => l[0] === i)}`)}: same first name and last initial, and no one else you pay fits`, weak: true };
    },
    (a, b, all) => {
      // A first name alone ("Served by Rosa") joins the only person of that first name you pay.
      if (a.lasts.size || a.initials.size || !a.firsts.size) return null;
      const f = [...a.firsts][0];
      const fits = (g: Group) => g.firsts.has(f) && (g.lasts.size > 0 || g.initials.size > 0);
      if (!fits(b)) return null;
      if (all.filter((g) => g !== a && fits(g)).length !== 1) return null;
      return { why: `${show(someAlias(a))} names ${title(f)}, and ${title(f)} ${title([...b.lasts][0] ?? [...b.initials][0] ?? "")} is the only ${title(f)} you pay`, weak: true };
    },
  ];

  let changed = true;
  while (changed) {
    changed = false;
    outer: for (const pass of passes) {
      for (let i = 0; i < groups.length; i++) {
        for (let j = 0; j < groups.length; j++) {
          if (i === j) continue;
          const hit = pass(groups[i], groups[j], groups);
          if (hit) {
            const merged = merge(groups[i], groups[j], hit.why, hit.weak);
            groups = groups.filter((_, k) => k !== i && k !== j).concat(merged);
            changed = true;
            break outer;
          }
        }
      }
    }
  }

  return groups.map((g) => ({ paymentIds: g.ids, evidence: g.evidence, confidence: g.evidence.length === 0 ? "high" : g.weak ? "medium" : "high" }));
}

const DAYS = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];

function cadenceOf(dates: number[]): string {
  if (dates.length < 2) return "once";
  const gaps = dates.slice(1).map((d, i) => (d - dates[i]) / 86_400_000).sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];
  if (median <= 9) return "about every week";
  if (median <= 17) return "about every 2 weeks";
  if (median <= 24) return "about every 3 weeks";
  if (median <= 40) return "about monthly";
  if (median <= 75) return "every couple of months";
  return "now and then";
}

function displayName(pays: Payment[]): string {
  const counts = new Map<string, number>();
  const add = (s: string | undefined, w: number) => {
    if (!s) return;
    counts.set(s, (counts.get(s) ?? 0) + w);
  };
  for (const p of pays) {
    for (const raw of [p.person, p.payee]) {
      const n = parseName(raw);
      if (n.first && n.last) add(title(`${n.first} ${n.last}`), 3);
    }
  }
  if (counts.size) return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  for (const p of pays) {
    const n = parseName(p.person ?? p.payee);
    if (n.first && n.initial) return title(`${n.first} ${n.initial}.`);
  }
  const biz = pays.find((p) => parseName(p.payee).biz);
  return biz ? clean(biz.payee).replace(/^[A-Z\s*]+$/, (s) => title(s)) : clean(pays[0].payee);
}

function workOf(pays: Payment[]): WorkType {
  const hints = pays.map((p) => p.workHint).filter((w): w is WorkType => !!w);
  if (hints.includes("health")) return "health";
  if (!hints.length) return "other";
  const tally = new Map<WorkType, number>();
  for (const h of hints) tally.set(h, (tally.get(h) ?? 0) + 1);
  return [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Count everything about each cluster in plain code: visits, totals, cadence, usual day, and the evidence that numbers give. */
export function buildProviders(payments: Payment[], clusters: Cluster[]): Provider[] {
  const byId = new Map(payments.map((p) => [p.emailId, p]));
  return clusters
    .map((c, idx) => {
      const pays = c.paymentIds.map((id) => byId.get(id)).filter((p): p is Payment => !!p).sort((a, b) => a.date.localeCompare(b.date));
      if (!pays.length) return null;
      const times = pays.map((p) => Date.parse(p.date));
      const name = c.name?.trim() || displayName(pays);
      const aliases = [...new Set(pays.flatMap((p) => [p.payee, p.person, p.handle]).filter((x): x is string => !!x))];
      const evidence = [...c.evidence];

      const sources = [...new Set(pays.map((p) => SOURCE_LABEL[p.source]))];
      if (sources.length > 1 && !evidence.some((e) => sources.every((x) => e.includes(x)))) evidence.push(`Paid through ${sources.join(", ").replace(/, ([^,]*)$/, " and $1")}`);

      let usualDay: string | undefined;
      if (pays.length >= 3) {
        const wd = new Map<number, number>();
        for (const t of times) wd.set(new Date(t).getUTCDay(), (wd.get(new Date(t).getUTCDay()) ?? 0) + 1);
        const [day, n] = [...wd.entries()].sort((a, b) => b[1] - a[1])[0];
        if (n / pays.length >= 0.5) {
          usualDay = DAYS[day];
          evidence.push(`Paid on ${DAYS[day]} ${n} of ${pays.length} times`);
        }
      }
      if (pays.length >= 2) {
        const amounts = pays.map((p) => p.amount).filter(Number.isFinite);
        const lo = Math.min(...amounts);
        const hi = Math.max(...amounts);
        if (amounts.length && hi - lo <= Math.max(30, lo * 0.35)) evidence.push(lo === hi ? `Always $${lo}` : `Amounts stay between $${lo} and $${hi}`);
      }

      const provider: Provider = {
        id: `${slug(name)}-${idx}`,
        name,
        aliases,
        workType: c.workType ?? workOf(pays),
        paymentIds: pays.map((p) => p.emailId),
        visits: pays.length,
        total: Math.round(pays.reduce((s, p) => s + (Number.isFinite(p.amount) ? p.amount : 0), 0)),
        first: pays[0].date,
        last: pays[pays.length - 1].date,
        cadence: cadenceOf(times),
        usualDay,
        evidence,
        confidence: c.confidence,
      };
      return provider;
    })
    .filter((p): p is Provider => !!p);
}

export interface ScanSummary {
  /** Paid at least twice, not health, not a friend. */
  regulars: Provider[];
  /** Paid once. Not a regular yet. */
  once: Provider[];
  /** Health and therapy: held back from the network at launch. */
  heldBack: Provider[];
  /** Friends and family: payments that aren't help. */
  personal: Provider[];
}

export function summarize(providers: Provider[]): ScanSummary {
  const byVisits = (a: Provider, b: Provider) => b.visits - a.visits || b.total - a.total;
  return {
    regulars: providers.filter((p) => p.visits >= 2 && p.workType !== "health" && p.workType !== "personal").sort(byVisits),
    once: providers.filter((p) => p.visits < 2 && p.workType !== "health" && p.workType !== "personal").sort(byVisits),
    heldBack: providers.filter((p) => p.workType === "health").sort(byVisits),
    personal: providers.filter((p) => p.workType === "personal").sort(byVisits),
  };
}
