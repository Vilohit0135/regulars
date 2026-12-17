// What the finder shows for each match, worked out from the circle's vouches. Plain code, no AI.
import { AGE_LABEL, FAMILIES, familyById, SCHOOL, VOUCHES, type CircleProvider, type Relation } from "@/lib/circle/data";
import { daysAgo, DAY_NAME, FADE_DAYS, voiceFor, type AskFilters, type Match } from "@/lib/circle/rank";
import { arc, toLngLat } from "@/lib/circle/geo";
import { WORK_LABEL, type Provider } from "@/lib/types";

export type Tone = Relation;
export type LngLat = [number, number];

export interface MapPin {
  id: string;
  name: string;
  initials: string;
  lngLat: LngLat;
  rank: number;
}

export interface MapLink {
  pin: string;
  family: number;
  tone: Tone;
  path: LngLat[];
}

export interface MapFamily {
  id: number;
  lngLat: LngLat;
  tone: Tone;
}

export interface SearchPlan {
  radius: number;
  pins: MapPin[];
  links: MapLink[];
  best: string | null;
}

export const SCHOOL_LNGLAT = toLngLat(SCHOOL.x, SCHOOL.y);

/** Every family in the circle, as a rough area on the map (never an address). */
export const MAP_FAMILIES: MapFamily[] = FAMILIES.map((f, i) => ({ id: i + 1, lngLat: toLngLat(f.x, f.y), tone: f.relation }));
const familyIndex = new Map(FAMILIES.map((f, i) => [f.id, i + 1]));

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const liveVouches = (providerId: string) => VOUCHES.filter((v) => v.provider === providerId && daysAgo(v.last) <= FADE_DAYS);

export function planFor(matches: Match[], radius: number): SearchPlan {
  const pins: MapPin[] = matches.map((m, rank) => ({ id: m.provider.id, name: m.provider.name, initials: initials(m.provider.name), lngLat: toLngLat(m.provider.x, m.provider.y), rank }));
  const links: MapLink[] = [];
  for (const pin of pins) {
    for (const v of liveVouches(pin.id)) {
      const f = familyById.get(v.family)!;
      links.push({ pin: pin.id, family: familyIndex.get(f.id)!, tone: voiceFor(v)?.relation ?? "circle", path: arc(toLngLat(f.x, f.y), pin.lngLat, 0.2) });
    }
  }
  return { radius, pins, links, best: pins[0]?.id ?? null };
}

const UNIT: Partial<Record<CircleProvider["work"], string>> = { nanny: "a week", tutor: "a lesson", "music teacher": "a lesson" };
const join = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

export interface Details {
  families: number;
  visits: number;
  since: string;
  lastDaysAgo: number;
  rate: string;
  days: string;
  times: string;
  goodWith: string | null;
  yours: { visits: number; last: string } | null;
  telHref: string;
}

/** Your own history with this person, if your vault has them under the same name. */
export function yoursFor(p: CircleProvider, mine: Provider[]): Details["yours"] {
  const n = p.name.toLowerCase();
  const hit = mine.find((x) => x.name.toLowerCase() === n || x.aliases.some((a) => a.toLowerCase() === n));
  return hit ? { visits: hit.visits, last: hit.last } : null;
}

export function detailsFor(m: Match, mine: Provider[]): Details {
  const p = m.provider;
  const live = liveVouches(p.id);
  const since = live.map((v) => v.since).sort()[0];
  return {
    families: live.length,
    visits: live.reduce((s, v) => s + v.visits, 0),
    since: monthYear(since),
    lastDaysAgo: Math.min(...live.map((v) => daysAgo(v.last))),
    rate: `$${p.rate[0]}–$${p.rate[1]} ${UNIT[p.work] ?? "a visit"}`,
    days: p.days.length >= 5 ? "Weekdays" : join(p.days.map((d) => DAY_NAME[d])),
    times: join(p.times.map((t) => `${t}s`)).replace(/^./, (c) => c.toUpperCase()),
    goodWith: p.prefers ? join(p.prefers.map((a) => AGE_LABEL[a])) : null,
    yours: yoursFor(p, mine),
    telHref: `+1${p.phone.replace(/\D/g, "")}`,
  };
}

/** The "why they're best for you" lines, most personal first. */
export function whyLines(m: Match, d: Details): string[] {
  const first = m.provider.name.split(" ")[0];
  const out: string[] = [];
  if (d.yours) out.push(d.yours.visits >= 3 ? `You rebook ${first} yourself: ${d.yours.visits} times so far` : `You've paid ${first} before (${d.yours.visits === 1 ? "once" : `${d.yours.visits} times`})`);
  const friend = m.voices.find((v) => v.relation === "friend");
  if (friend) out.push(`${friend.who.replace(" (your friend)", "")}, your friend, rebooks ${first} ${friend.cadence}: ${friend.visits} times`);
  out.push(`${d.families} Lincoln ${d.families === 1 ? "family keeps" : "families keep"} rehiring ${first}, ${d.visits} visits since ${d.since}`);
  for (const r of m.reasons) if (!/working area/.test(r)) out.push(r);
  if (d.lastDaysAgo <= 14) out.push(`A family booked ${first} ${d.lastDaysAgo <= 1 ? "in the last day" : `${d.lastDaysAgo} days ago`}`);
  out.push(`${m.distance} mi from home`);
  return out;
}

export function filterChips(f: AskFilters): string[] {
  const chips: string[] = [];
  f.work.forEach((w) => chips.push(WORK_LABEL[w]));
  if (f.what) chips.push(`“${f.what}”`);
  f.days.forEach((d) => chips.push(DAY_NAME[d]));
  f.times.forEach((t) => chips.push(t));
  f.ages.forEach((a) => chips.push(`good with ${AGE_LABEL[a]}`));
  chips.push(`within ${f.radius} mi`);
  return chips;
}

/** Fold a follow-up ("closer to home", "Saturday instead") into the last search. */
export function refine(prev: AskFilters | undefined, next: AskFilters, q: string): AskFilters {
  if (!prev) return next;
  const followUp = next.work.length === 0 && !next.what;
  if (!followUp) return next;
  const f: AskFilters = {
    work: prev.work,
    what: prev.what,
    days: next.days.length ? next.days : prev.days,
    times: next.times.length ? next.times : prev.times,
    ages: next.ages.length ? next.ages : prev.ages,
    unmet: [...new Set([...prev.unmet, ...next.unmet])],
    radius: next.radius !== 5 ? next.radius : prev.radius,
  };
  if (/\b(closer|nearer)\b/i.test(q)) f.radius = Math.max(1, Math.round(prev.radius * 5) / 10);
  if (/\b(wider|further|farther)\b/i.test(q)) f.radius = Math.min(25, prev.radius * 2);
  return f;
}
