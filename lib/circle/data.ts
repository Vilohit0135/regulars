// The worked example: the Lincoln Elementary parents' circle, seen by one parent (you, Sam).
// Families and providers are made up. Positions are miles east (x) and north (y) of your home. Built from a seed, so it never changes.
import { hash, rng } from "../inbox/generate.ts";
import type { Audience, WorkType } from "../types.ts";

export const TODAY_MS = Date.UTC(2026, 11, 17);
export type Day = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
export const DAYS: Day[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export type TimeOfDay = "morning" | "afternoon" | "evening";
export type AgeBand = "baby" | "toddler" | "school-age" | "teen";

export const AGE_LABEL: Record<AgeBand, string> = { baby: "babies", toddler: "toddlers", "school-age": "school-age kids", teen: "teens" };

export function bandOf(age: number): AgeBand {
  if (age < 1.5) return "baby";
  if (age < 5) return "toddler";
  if (age < 13) return "school-age";
  return "teen";
}

/** How a family is linked to you. The closest link wins. */
export type Relation = "friend" | "fof" | "circle";

export interface Family {
  id: string;
  /** What you'd see if they let you: "Priya S." */
  name: string;
  kids: number[];
  x: number;
  y: number;
  relation: Relation;
  /** For a friend of a friend: the friend you share. */
  via?: string;
}

export interface CircleProvider {
  id: string;
  name: string;
  work: WorkType;
  /** Speciality in a few words, from what families' receipts say: "math and reading", "piano". */
  what?: string;
  /** Centre of their working area, worked out from the homes of the families who rehire them. */
  x: number;
  y: number;
  /** When families usually book them, from the dates on their receipts. */
  days: Day[];
  times: TimeOfDay[];
  /** Kids' ages this provider tends to look after, to weight who rehires them. */
  prefers?: AgeBand[];
  /** What families usually pay per visit, from the amounts on their receipts. */
  rate: [number, number];
  /** Shared by the provider when they claimed their profile. Fictional 555-01xx numbers in this demo. */
  phone: string;
}

export interface Vouch {
  family: string;
  provider: string;
  visits: number;
  /** ISO date of the last payment. */
  last: string;
  /** ISO date of the first payment. */
  since: string;
  audience: Audience;
}

/** A family that paid someone once and never went back. Counts against them in ranking; never shown to anyone. */
export interface SwitchedAway {
  family: string;
  provider: string;
}

/** Lincoln Elementary, the school the circle grew from. */
export const SCHOOL = { x: -0.7, y: 0.9 };

export const PROVIDERS: CircleProvider[] = [
  { id: "maria-gomez", name: "Maria Gomez", work: "sitter", x: 0.8, y: -0.6, days: ["Fri", "Sat"], times: ["evening"], prefers: ["toddler", "school-age"], rate: [105, 130], phone: "(303) 555-0142" },
  { id: "lily-nguyen", name: "Lily Nguyen", work: "sitter", x: 2.6, y: 1.4, days: ["Sat"], times: ["evening"], prefers: ["school-age"], rate: [90, 120], phone: "(303) 555-0117" },
  { id: "kayla-moore", name: "Kayla Moore", work: "sitter", x: -1.3, y: 2.1, days: ["Mon", "Tue", "Wed", "Thu"], times: ["afternoon"], prefers: ["toddler", "baby"], rate: [70, 90], phone: "(303) 555-0163" },
  { id: "ana-ruiz", name: "Ana Ruiz", work: "sitter", x: 1.9, y: -3.1, days: ["Fri"], times: ["evening"], prefers: ["toddler"], rate: [80, 95], phone: "(303) 555-0108" },
  { id: "grace-mensah", name: "Grace Mensah", work: "nanny", x: 1.5, y: 2.6, days: ["Mon", "Tue", "Wed", "Thu", "Fri"], times: ["morning", "afternoon"], prefers: ["baby", "toddler"], rate: [850, 900], phone: "(303) 555-0175" },
  { id: "rosa-martinez", name: "Rosa Martinez", work: "cleaner", x: 0.3, y: 1.1, days: ["Tue", "Wed"], times: ["morning"], rate: [150, 195], phone: "(303) 555-0121" },
  { id: "elena-petrova", name: "Elena Petrova", work: "cleaner", x: -3.1, y: -2.0, days: ["Thu"], times: ["morning"], rate: [130, 150], phone: "(303) 555-0139" },
  { id: "leah-park", name: "Leah Park", work: "tutor", what: "math and reading", x: -0.5, y: -1.5, days: ["Mon", "Wed"], times: ["afternoon"], prefers: ["school-age"], rate: [55, 65], phone: "(303) 555-0184" },
  { id: "omar-haddad", name: "Omar Haddad", work: "tutor", what: "SAT prep and chemistry", x: 3.9, y: 0.5, days: ["Tue"], times: ["evening"], prefers: ["teen"], rate: [80, 90], phone: "(303) 555-0156" },
  { id: "sofia-reyes", name: "Sofia Reyes", work: "tutor", what: "Spanish", x: -2.1, y: 3.5, days: ["Sat"], times: ["morning"], prefers: ["school-age", "toddler"], rate: [50, 60], phone: "(303) 555-0102" },
  { id: "jess-tran", name: "Jess Tran", work: "dog walker", x: 0.9, y: 0.2, days: ["Mon", "Tue", "Wed", "Thu", "Fri"], times: ["morning", "afternoon"], rate: [90, 140], phone: "(303) 555-0128" },
  { id: "pete-alvarez", name: "Pete Alvarez", work: "dog walker", x: -4.2, y: 1.0, days: ["Mon", "Wed", "Fri"], times: ["morning"], rate: [80, 110], phone: "(303) 555-0191" },
  { id: "david-okafor", name: "David Okafor", work: "handyman", x: 2.0, y: -2.5, days: ["Sat", "Wed"], times: ["morning", "afternoon"], rate: [150, 320], phone: "(303) 555-0133" },
  { id: "tom-becker", name: "Tom Becker", work: "handyman", what: "plumbing", x: -5.8, y: -4.1, days: ["Mon", "Thu"], times: ["morning"], rate: [180, 260], phone: "(303) 555-0147" },
  { id: "maria-chen", name: "Maria Chen", work: "music teacher", what: "piano", x: 1.1, y: -2.2, days: ["Sat"], times: ["morning"], prefers: ["school-age"], rate: [40, 50], phone: "(303) 555-0168" },
  { id: "nina-cho", name: "Nina Cho", work: "music teacher", what: "violin", x: 5.4, y: 4.4, days: ["Sun"], times: ["afternoon"], prefers: ["school-age", "teen"], rate: [40, 45], phone: "(303) 555-0112" },
  { id: "marcus-webb", name: "Marcus Webb", work: "lawn care", x: -1.6, y: -4.0, days: ["Fri"], times: ["morning"], rate: [60, 75], phone: "(303) 555-0199" },
];

const FAMILY_NAMES: [string, number[], Relation, string?][] = [
  ["Priya S.", [3, 7], "friend"],
  ["Ben C.", [5], "friend"],
  ["Hannah W.", [2, 9, 13], "friend"],
  ["Mia T.", [2], "friend"],
  ["Tyler B.", [8, 10], "friend"],
  ["Jordan L.", [1, 6, 14], "friend"],
  ["Amara O.", [4, 8], "fof", "Priya"],
  ["Felix R.", [6], "fof", "Priya"],
  ["Noor A.", [2, 5], "fof", "Ben"],
  ["Chris P.", [9, 15], "fof", "Hannah"],
  ["Isabel M.", [3], "fof", "Hannah"],
  ["Ravi K.", [7, 11], "fof", "Tyler"],
  ["Sarah L.", [1, 4], "fof", "Mia"],
  ["Dmitri V.", [12, 16], "fof", "Jordan"],
  ["Keisha J.", [4, 6], "circle"],
  ["Paul D.", [8], "circle"],
  ["Yuki T.", [2, 7], "circle"],
  ["Elena G.", [10, 13], "circle"],
  ["Marco B.", [5, 9], "circle"],
  ["Aisha N.", [3], "circle"],
  ["Gabe F.", [6, 11], "circle"],
  ["Lauren H.", [1, 3], "circle"],
  ["Omari W.", [14], "circle"],
  ["Tess K.", [7], "circle"],
  ["Hiro S.", [4, 9], "circle"],
  ["Zara Q.", [2, 12], "circle"],
  ["Ines C.", [8, 15], "circle"],
  ["Jamal E.", [5], "circle"],
];

const r = rng(hash("lincoln-elementary"));

export const FAMILIES: Family[] = FAMILY_NAMES.map(([name, kids, relation, via], i) => {
  // Friends live closer on average; the circle spreads across the school's catchment.
  const spread = relation === "friend" ? 2.2 : relation === "fof" ? 3.5 : 4.8;
  const a = r() * Math.PI * 2;
  const d = 0.3 + Math.sqrt(r()) * spread;
  return { id: `f${i + 1}`, name, kids, x: Math.round(Math.cos(a) * d * 10) / 10, y: Math.round(Math.sin(a) * d * 10) / 10, relation, via };
});

const iso = (msAgo: number) => new Date(TODAY_MS - msAgo).toISOString().slice(0, 10);
const DAY = 86_400_000;

function build() {
  const vouches: Vouch[] = [];
  const switched: SwitchedAway[] = [];
  for (const p of PROVIDERS) {
    // Families near the provider's area, with kids the provider suits, are likelier to rehire them.
    const weighted = FAMILIES.map((f) => {
      const dist = Math.hypot(f.x - p.x, f.y - p.y);
      const fits = !p.prefers || f.kids.some((k) => p.prefers!.includes(bandOf(k)));
      return { f, w: (fits ? 1 : 0.15) / (1 + dist * dist * 0.25) };
    }).sort((a, b) => b.w - a.w);
    const n = p.id === "ana-ruiz" ? 2 : 3 + Math.floor(r() * 6);
    for (const { f } of weighted.slice(0, n + 4)) {
      if (vouches.filter((v) => v.provider === p.id).length >= n) break;
      if (r() < 0.25) continue;
      const weekly = ["sitter", "nanny", "dog walker", "tutor", "cleaner"].includes(p.work);
      const visits = weekly ? 4 + Math.floor(r() * 38) : 2 + Math.floor(r() * 7);
      const stoppedLongAgo = r() < 0.1;
      const lastAgo = stoppedLongAgo ? (150 + Math.floor(r() * 120)) * DAY : Math.floor(r() * (weekly ? 25 : 90)) * DAY;
      const roll = r();
      const gap = weekly ? [7, 7, 14, 30][Math.floor(r() * 4)] : 45;
      vouches.push({
        family: f.id,
        provider: p.id,
        visits,
        last: iso(lastAgo),
        since: iso(lastAgo + (visits - 1) * gap * DAY),
        audience: roll < 0.45 ? "friends" : roll < 0.75 ? "fof" : "circles",
      });
    }
    // A few families tried someone once and didn't go back.
    const tried = p.id === "ana-ruiz" ? 4 : r() < 0.35 ? 1 : 0;
    for (const { f } of weighted.slice(n + 2, n + 2 + tried)) switched.push({ family: f.id, provider: p.id });
  }
  return { vouches, switched };
}

export const { vouches: VOUCHES, switched: SWITCHED } = build();

export const familyById = new Map(FAMILIES.map((f) => [f.id, f]));
export const providerById = new Map(PROVIDERS.map((p) => [p.id, p]));
