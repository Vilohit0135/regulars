// Sample households. Three are written by hand, each with a story to tell at sign-up (/join).
// Twenty more are generated from a seed: they stand in for the POC's first testers on /pitch.
import { buildInbox, hash, rng, type Channel, type PersonaSpec, type ProviderSpec } from "./generate.ts";
import type { Email, WorkType } from "../types.ts";

export const PERSONAS: PersonaSpec[] = [
  {
    id: "sam",
    name: "Sam Rivera",
    blurb: "Two kids (4 and 8). Pays almost everyone by app. The typical case.",
    zip: "11215",
    providers: [
      { key: "maria-gomez", first: "Maria", last: "Gomez", work: "sitter", amount: 120, spread: 15, everyDays: 14, visits: 14, startDay: 62, weekday: 5, channels: ["card", "venmo", "venmoReq"], handle: "@maria-g", memos: ["Friday night sitting 🌙", "date night!", "sitting Fri", "thank you!! kids adore you"] },
      { key: "rosa-martinez", first: "Rosa", last: "Martinez", work: "cleaner", amount: 160, spread: 10, everyDays: 14, visits: 24, startDay: 3, weekday: 2, channels: ["square", "zelle"], business: "Sparkle by Rosa", memos: ["Home cleaning, 3 bed", "Deep clean + fridge", "Biweekly clean"] },
      { key: "leah-park", first: "Leah", last: "Park", work: "tutor", amount: 240, spread: 0, everyDays: 30, visits: 10, startDay: 20, channels: ["invoice", "zelle"], email: "leahpark.tutor@gmail.com", memos: ["Math tutoring, 4 sessions", "Reading tutoring for Theo, 4 sessions"] },
      { key: "jess-tran", first: "Jess", last: "Tran", work: "dog walker", amount: 110, spread: 20, everyDays: 9, visits: 30, startDay: 10, channels: ["rover", "venmo"], handle: "@jesstran", memos: ["Dog walking (5 walks)", "Walks for Biscuit 🐶", "Drop-in visits"] },
      { key: "david-okafor", first: "David", last: "Okafor", work: "handyman", amount: 185, spread: 60, everyDays: 70, visits: 4, startDay: 40, channels: ["housecall", "card"], business: "Okafor Handyman Services", memos: ["Fix garbage disposal", "Mount TV and shelves", "Replace bathroom fan", "Patch drywall"] },
      { key: "marcus-webb", first: "Marcus", last: "Webb", work: "lawn care", amount: 65, spread: 5, everyDays: 28, visits: 7, startDay: 95, channels: ["jobber"], business: "Green Thumb Lawn Care", memos: ["Lawn mowing & edging", "Mow + leaf cleanup"] },
      { key: "maria-chen", first: "Maria", last: "Chen", work: "music teacher", amount: 180, spread: 0, everyDays: 30, visits: 9, startDay: 15, channels: ["venmo"], handle: "@mariachen-piano", memos: ["Piano lessons for Ava 🎹", "December piano"] },
      { key: "kelsey-brown", first: "Kelsey", last: "Brown", work: "sitter", amount: 75, spread: 5, everyDays: 30, visits: 6, startDay: 120, weekday: 6, channels: ["cashapp"], memos: ["Saturday sitting", "sitting + bedtime"] },
      { key: "tom-becker", first: "Tom", last: "Becker", work: "handyman", amount: 240, everyDays: 1, visits: 1, startDay: 200, channels: ["housecall"], business: "Becker Plumbing", memos: ["Unclog kitchen drain"] },
      { key: "ana-ruiz", first: "Ana", last: "Ruiz", work: "sitter", amount: 90, everyDays: 1, visits: 1, startDay: 150, channels: ["venmo"], handle: "@ana-ruiz-7", memos: ["sitting Sat, thanks!"] },
    ],
    friends: [
      { name: "Priya Shah", handle: "@priya-shah", memos: ["🍕", "concert tix", "dinner at Lupa"], amounts: [24, 85, 41] },
      { name: "Ben Cole", handle: "@bencole", memos: ["half of the bday gift", "Uber split"], amounts: [30, 14] },
    ],
    health: [{ practice: "Bright Path Therapy", clinician: "Dr. Elaine Moss", amount: 150, everyDays: 14, visits: 8 }],
    businesses: 46,
    noise: 190,
  },
  {
    id: "dana",
    name: "Dana Brooks",
    blurb: "One toddler. Pays the sitter and cleaner partly in cash. Where email falls short.",
    zip: "11217",
    providers: [
      { key: "kayla-moore", first: "Kayla", last: "Moore", work: "sitter", amount: 80, spread: 10, everyDays: 21, visits: 8, startDay: 30, weekday: 6, channels: ["venmo"], handle: "@kayla-moore-3", memos: ["Sat sitting", "babysitting 💛"] },
      { key: "elena-petrova", first: "Elena", last: "Petrova", work: "cleaner", amount: 140, spread: 0, everyDays: 60, visits: 5, startDay: 12, channels: ["zelle"], memos: ["cleaning", "house cleaning Dec"] },
      { key: "sofia-reyes", first: "Sofia", last: "Reyes", work: "tutor", amount: 60, everyDays: 1, visits: 1, startDay: 230, channels: ["paypal"], memos: ["Spanish trial lesson"] },
    ],
    friends: [{ name: "Mia Torres", handle: "@miatorres", memos: ["brunch", "🎂 for Leo"], amounts: [32, 20] }],
    health: [{ practice: "Little Steps Pediatric OT", clinician: "Jo Kim, OTR/L", amount: 120, everyDays: 14, visits: 6 }],
    businesses: 38,
    noise: 170,
  },
  {
    id: "jordan",
    name: "Jordan Lee",
    blurb: "Three kids, two working parents. A full-time nanny and a big bench of help.",
    zip: "11238",
    providers: [
      { key: "grace-mensah", first: "Grace", last: "Mensah", work: "nanny", amount: 870, spread: 0, everyDays: 7, visits: 46, startDay: 0, weekday: 5, channels: ["zelle"], memos: ["Nanny week", "Weekly pay + 2 hrs OT", "Nanny pay"] },
      { key: "lily-nguyen", first: "Lily", last: "Nguyen", work: "sitter", amount: 100, spread: 20, everyDays: 12, visits: 18, startDay: 25, weekday: 6, channels: ["venmo", "venmoReq"], handle: "@lily-ng", memos: ["Sat night sitting", "date night 🙏", "sitting"] },
      { key: "rosa-martinez", first: "Rosa", last: "Martinez", work: "cleaner", amount: 190, spread: 10, everyDays: 14, visits: 22, startDay: 8, weekday: 3, channels: ["square", "card"], business: "Sparkle by Rosa", memos: ["Home cleaning, 4 bed", "Biweekly clean"] },
      { key: "omar-haddad", first: "Omar", last: "Haddad", work: "tutor", amount: 85, spread: 0, everyDays: 7, visits: 30, startDay: 14, weekday: 2, channels: ["paypal", "venmo"], handle: "@omar-tutor", memos: ["SAT prep", "Chem tutoring"] },
      { key: "jess-tran", first: "Jess", last: "Tran", work: "dog walker", amount: 130, spread: 20, everyDays: 10, visits: 26, startDay: 5, channels: ["rover", "venmo"], handle: "@jesstran", memos: ["Dog walking (5 walks)", "Walks for Pepper"] },
      { key: "david-okafor", first: "David", last: "Okafor", work: "handyman", amount: 220, spread: 80, everyDays: 60, visits: 5, startDay: 30, channels: ["housecall"], business: "Okafor Handyman Services", memos: ["Install baby gates", "Fix closet door", "Assemble bunk bed"] },
      { key: "nina-cho", first: "Nina", last: "Cho", work: "music teacher", amount: 160, spread: 0, everyDays: 30, visits: 10, startDay: 10, channels: ["venmo"], handle: "@nina-violin", memos: ["Violin lessons", "Violin (4 lessons)"] },
      { key: "carlos-diaz", first: "Carlos", last: "Diaz", work: "lawn care", amount: 75, spread: 5, everyDays: 21, visits: 8, startDay: 100, channels: ["jobber", "card"], business: "Diaz Yard Co", memos: ["Mowing + edging", "Fall cleanup"] },
    ],
    friends: [
      { name: "Hannah Weiss", handle: "@hweiss", memos: ["carpool gas", "wine night 🍷", "Costco run"], amounts: [20, 35, 62] },
      { name: "Tyler Brooks", handle: "@tbrooks", memos: ["fantasy league", "tickets"], amounts: [50, 120] },
    ],
    health: [
      { practice: "Park Slope Pediatric Dentistry", clinician: "Dr. Ravi Anand", amount: 95, everyDays: 180, visits: 2 },
      { practice: "Harbor Family Counseling", clinician: "Sam Ortiz, LCSW", amount: 140, everyDays: 14, visits: 10 },
    ],
    businesses: 60,
    noise: 220,
  },
];

// The twenty generated testers. Each gets 2 to 11 providers drawn from a pool, paid through a random mix of channels.
const FIRST = ["Alma", "Bea", "Cyrus", "Dev", "Esme", "Femi", "Gia", "Hugo", "Ines", "Jae", "Kofi", "Lena", "Milo", "Noor", "Oren", "Pia", "Quinn", "Rafa", "Sana", "Teo", "Uma", "Vik", "Wren", "Ximena", "Yara", "Zeke"];
const LAST = ["Abbott", "Banerjee", "Castillo", "Dimitrov", "Eze", "Fontaine", "Gupta", "Holm", "Ito", "Jovanovic", "Kowalski", "Lindqvist", "Moreau", "Nakamura", "Ortega", "Pham", "Quist", "Rossi", "Silva", "Tanaka", "Ueda", "Varga", "Wolfe", "Xu", "Yilmaz", "Zuniga"];
const KINDS: { work: WorkType; amount: number; every: [number, number]; channels: Channel[][]; memos: string[]; biz?: string }[] = [
  { work: "sitter", amount: 95, every: [7, 21], channels: [["venmo"], ["venmo", "venmoReq"], ["venmo", "card"], ["zelle"], ["cashapp"]], memos: ["sitting", "date night", "babysitting Fri"] },
  { work: "cleaner", amount: 150, every: [14, 30], channels: [["square", "zelle"], ["zelle"], ["square", "card"]], memos: ["Home cleaning", "Biweekly clean"], biz: "Cleaning" },
  { work: "tutor", amount: 80, every: [7, 14], channels: [["paypal"], ["venmo"], ["invoice", "zelle"], ["cashapp", "venmo"]], memos: ["Math tutoring", "Reading tutoring"] },
  { work: "dog walker", amount: 110, every: [7, 14], channels: [["rover"], ["rover", "venmo"]], memos: ["Dog walking (5 walks)", "Drop-in visits"] },
  { work: "handyman", amount: 200, every: [45, 90], channels: [["housecall"], ["housecall", "card"]], memos: ["Fix leaky faucet", "Install shelves"], biz: "Handyman" },
  { work: "lawn care", amount: 70, every: [21, 35], channels: [["jobber"]], memos: ["Mowing"], biz: "Lawn & Garden" },
  { work: "music teacher", amount: 150, every: [28, 31], channels: [["venmo"]], memos: ["Piano lessons", "Guitar lessons"] },
];

export const TESTERS: PersonaSpec[] = Array.from({ length: 20 }, (_, n) => {
  const r = rng(hash(`tester-${n}`));
  const count = 2 + Math.floor(r() * 10);
  const used = new Set<string>();
  const providers: ProviderSpec[] = [];
  for (let i = 0; i < count; i++) {
    const k = KINDS[Math.floor(r() * KINDS.length)];
    let first = FIRST[Math.floor(r() * FIRST.length)];
    let last = LAST[Math.floor(r() * LAST.length)];
    // Keep first name + last initial unique inside one household, as the hand-made personas test the hard collisions.
    while (used.has(`${first}${last[0]}`) || used.has(first) || used.has(last)) {
      first = FIRST[Math.floor(r() * FIRST.length)];
      last = LAST[Math.floor(r() * LAST.length)];
    }
    used.add(`${first}${last[0]}`);
    used.add(first);
    used.add(last);
    const once = r() < 0.22;
    const every = k.every[0] + Math.floor(r() * (k.every[1] - k.every[0]));
    providers.push({
      key: `${first}-${last}`.toLowerCase(),
      first,
      last,
      work: k.work,
      amount: k.amount,
      spread: Math.round(k.amount * 0.1),
      everyDays: every,
      visits: once ? 1 : 2 + Math.floor(r() * 20),
      startDay: Math.floor(r() * 200),
      channels: k.channels[Math.floor(r() * k.channels.length)],
      memos: k.memos,
      business: k.biz && r() < 0.6 ? `${last} ${k.biz}` : undefined,
    });
  }
  return {
    id: `tester-${n + 1}`,
    name: `Tester ${n + 1}`,
    blurb: "Generated",
    zip: "112" + String(10 + n),
    providers,
    friends: r() < 0.7 ? [{ name: `${FIRST[(n + 3) % FIRST.length]} Friend`, handle: `@friend-${n}`, memos: ["🍕", "drinks"], amounts: [22, 38] }] : [],
    health: r() < 0.4 ? [{ practice: "Clearwater Counseling", clinician: "Dr. Ruiz", amount: 140, everyDays: 14, visits: 4 }] : [],
    businesses: 30,
    noise: 120,
  };
});

const cache = new Map<string, Email[]>();
export function inboxFor(id: string): Email[] {
  const spec = [...PERSONAS, ...TESTERS].find((p) => p.id === id);
  if (!spec) throw new Error(`No sample inbox called ${id}`);
  let inbox = cache.get(id);
  if (!inbox) cache.set(id, (inbox = buildInbox(spec)));
  return inbox;
}

export function personaById(id: string) {
  return [...PERSONAS, ...TESTERS].find((p) => p.id === id);
}
