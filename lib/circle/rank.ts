// Answering an ask from the circle: who do the people near you keep going back to?
// Plain code. Claude (ai.ts) only turns the question into filters; it never ranks anyone.
import type { WorkType } from "../types.ts";
import { WORK_LABEL } from "../types.ts";
import {
  AGE_LABEL,
  bandOf,
  DAYS,
  familyById,
  PROVIDERS,
  SWITCHED,
  TODAY_MS,
  VOUCHES,
  type AgeBand,
  type CircleProvider,
  type Day,
  type Relation,
  type TimeOfDay,
  type Vouch,
} from "./data.ts";

export interface AskFilters {
  /** Kinds of help asked for. Empty means any. */
  work: WorkType[];
  /** Miles from home to the provider's working area. */
  radius: number;
  days: Day[];
  times: TimeOfDay[];
  ages: AgeBand[];
  /** A speciality to look for in what families' receipts say, e.g. "piano", "spanish". */
  what?: string;
  /** Things asked for that receipts can't show (CPR, background checks). Said out loud, never faked. */
  unmet: string[];
}

export const NO_FILTERS: AskFilters = { work: [], radius: 5, days: [], times: [], ages: [], unmet: [] };

export const FADE_DAYS = 120;
const WEIGHT: Record<Relation | "anon", number> = { friend: 3, fof: 2, circle: 1.2, anon: 0.5 };

export interface Voice {
  /** As the asker may see it: "Priya S. (your friend)", "A friend of Priya's", "A Lincoln Elementary parent". */
  who: string;
  relation: Relation;
  visits: number;
  cadence: string;
  lastDaysAgo: number;
}

export interface Match {
  provider: CircleProvider;
  score: number;
  distance: number;
  voices: Voice[];
  /** Families whose vouch the asker may not see by name: counted only. */
  anonymous: number;
  /** Faded: families who stopped rebooking. Dropped from ranking. */
  faded: number;
  /** Tried once and never went back. Counts against; shown only in the demo's "how ranking works" view. */
  switchedAway: number;
  reasons: string[];
  /** Asked-for things this provider doesn't show. */
  misses: string[];
}

export const daysAgo = (iso: string) => Math.round((TODAY_MS - Date.parse(iso)) / 86_400_000);

function cadenceOf(v: Vouch): string {
  const span = (Date.parse(v.last) - Date.parse(v.since)) / 86_400_000;
  const gap = span / Math.max(1, v.visits - 1);
  if (gap <= 9) return "every week";
  if (gap <= 17) return "every 2 weeks";
  if (gap <= 40) return "monthly";
  return "now and then";
}

/** Who the asker may see behind a vouch, given how they're linked and who the voucher chose to show it to. */
export function voiceFor(v: Vouch): { who: string; relation: Relation } | null {
  const f = familyById.get(v.family)!;
  if (f.relation === "friend") return { who: `${f.name} (your friend)`, relation: "friend" };
  if (f.relation === "fof" && v.audience !== "friends") return { who: `A friend of ${f.via}'s`, relation: "fof" };
  if (v.audience === "circles") return { who: "A Lincoln Elementary parent", relation: "circle" };
  return null;
}

const join = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export const DAY_NAME: Record<Day, string> = { Mon: "Mondays", Tue: "Tuesdays", Wed: "Wednesdays", Thu: "Thursdays", Fri: "Fridays", Sat: "Saturdays", Sun: "Sundays" };

export function rank(filters: AskFilters): Match[] {
  const out: Match[] = [];
  for (const p of PROVIDERS) {
    if (filters.work.length && !filters.work.includes(p.work)) continue;
    const distance = Math.round(Math.hypot(p.x, p.y) * 10) / 10;
    if (distance > filters.radius) continue;

    const mine = VOUCHES.filter((v) => v.provider === p.id);
    const live = mine.filter((v) => daysAgo(v.last) <= FADE_DAYS);
    if (!live.length) continue;
    const first = p.name.split(" ")[0];

    let score = 0;
    const voices: Voice[] = [];
    let anonymous = 0;
    for (const v of live) {
      const seen = voiceFor(v);
      const recency = daysAgo(v.last) <= 45 ? 1 : 0.6;
      score += WEIGHT[seen?.relation ?? "anon"] * Math.log2(1 + v.visits) * recency;
      if (seen) voices.push({ ...seen, visits: v.visits, cadence: cadenceOf(v), lastDaysAgo: daysAgo(v.last) });
      else anonymous++;
    }
    const switchedAway = SWITCHED.filter((s) => s.provider === p.id).length;
    score -= switchedAway * 1.5;

    const reasons: string[] = [];
    const misses: string[] = [];
    if (filters.days.length) {
      const hit = filters.days.filter((d) => p.days.includes(d));
      if (hit.length) {
        score += 2;
        reasons.push(`Families usually book ${first} on ${join(hit.map((d) => DAY_NAME[d]))}`);
      } else {
        score -= 1.5;
        misses.push(`Not usually booked on ${join(filters.days.map((d) => DAY_NAME[d]))}`);
      }
    }
    if (filters.times.length) {
      if (filters.times.some((t) => p.times.includes(t))) {
        score += 1.5;
        if (!filters.days.length) reasons.push(`Usually booked in the ${join(p.times.filter((t) => filters.times.includes(t)))}`);
      } else {
        score -= 1;
        misses.push(`Usually booked in the ${join(p.times)}, not the ${join(filters.times)}`);
      }
    }
    if (filters.ages.length) {
      const fams = live.map((v) => familyById.get(v.family)!).filter((f) => f.kids.some((k) => filters.ages.includes(bandOf(k))));
      if (fams.length) {
        score += 1 + fams.length * 0.5;
        reasons.push(`${fams.length} ${fams.length === 1 ? "family" : "families"} with ${join(filters.ages.map((a) => AGE_LABEL[a]))} rehire ${first}`);
      } else {
        score -= 1;
        misses.push(`No family with ${join(filters.ages.map((a) => AGE_LABEL[a]))} rehires ${first} yet`);
      }
    }
    if (filters.what) {
      const w = filters.what.toLowerCase();
      if ((p.what ?? "").toLowerCase().includes(w) || WORK_LABEL[p.work].toLowerCase().includes(w)) {
        score += 2;
        reasons.push(`Receipts say ${p.what ?? WORK_LABEL[p.work].toLowerCase()}`);
      } else {
        score -= 2;
        misses.push(`Receipts don't mention ${filters.what}`);
      }
    }
    reasons.push(`${first}'s working area is ${distance} mi from home`);

    out.push({ provider: p, score: Math.round(score * 10) / 10, distance, voices: voices.sort((a, b) => WEIGHT[b.relation] - WEIGHT[a.relation] || b.visits - a.visits), anonymous, faded: mine.length - live.length, switchedAway, reasons, misses });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** The built-in reading of an ask, used when Claude is off. Keywords only. */
export function parseAskRules(text: string): AskFilters {
  const t = ` ${text.toLowerCase()} `;
  const f: AskFilters = { ...NO_FILTERS, work: [], days: [], times: [], ages: [], unmet: [] };
  const workWords: [WorkType, RegExp][] = [
    ["nanny", /nanny/],
    ["sitter", /sitter|babysit|sitting|date night/],
    ["cleaner", /clean|maid|housekeep/],
    ["tutor", /tutor|math|reading|sat\b|chem|spanish|homework/],
    ["dog walker", /dog|walker|puppy/],
    ["handyman", /handyman|plumb|fix|repair|leak|install/],
    ["music teacher", /piano|violin|guitar|music/],
    ["lawn care", /lawn|mow|yard|garden/],
  ];
  for (const [w, re] of workWords) if (re.test(t)) f.work.push(w);
  const what = t.match(/\b(piano|violin|guitar|spanish|math|reading|sat|chemistry|plumbing)\b/);
  if (what) f.what = what[1];
  const miles = t.match(/(\d+(?:\.\d+)?)\s*(?:mi\b|miles?)/);
  f.radius = miles ? Math.min(25, Math.max(1, Number(miles[1]))) : /nearby|close by|walking distance/.test(t) ? 2 : 5;
  const dayWords: [Day, RegExp][] = [
    ["Mon", /monday/],
    ["Tue", /tuesday/],
    ["Wed", /wednesday/],
    ["Thu", /thursday/],
    ["Fri", /friday/],
    ["Sat", /saturday/],
    ["Sun", /sunday/],
  ];
  for (const [d, re] of dayWords) if (re.test(t)) f.days.push(d);
  if (/weekend/.test(t)) f.days.push("Sat", "Sun");
  if (/weekday|weeknight|after school/.test(t)) f.days.push("Mon", "Tue", "Wed", "Thu", "Fri");
  f.days = DAYS.filter((d) => f.days.includes(d));
  if (/night|evening|date night/.test(t)) f.times.push("evening");
  if (/morning/.test(t)) f.times.push("morning");
  if (/afternoon|after school/.test(t)) f.times.push("afternoon");
  if (/baby|infant|newborn/.test(t)) f.ages.push("baby");
  if (/toddler/.test(t)) f.ages.push("toddler");
  if (/teen|high school/.test(t)) f.ages.push("teen");
  if (/school-age|elementary|grade/.test(t)) f.ages.push("school-age");
  const cant: [RegExp, string][] = [
    [/cpr|first aid/, "CPR or first-aid training"],
    [/background/, "a background check"],
    [/certif|licen[cs]/, "a certification or licence"],
    [/car\b|drive|driving/, "having a car"],
    [/non-?smok/, "being a non-smoker"],
    [/swim/, "swimming"],
  ];
  for (const [re, label] of cant) if (re.test(t)) f.unmet.push(label);
  return f;
}
