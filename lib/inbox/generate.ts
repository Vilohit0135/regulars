// Builds a realistic year of inbox from a persona: receipts for the people they pay, payments to friends,
// company receipts, health receipts and a lot of everyday mail. Seeded, so the same persona always gives the same inbox.
// Each email carries the truth (who it is really about) for scoring. The truth is stripped before any AI sees an email.
import type { Email, Truth, WorkType } from "../types.ts";

export const TODAY = "2026-12-17";
const DAY = 86_400_000;
const START = Date.UTC(2026, 0, 2);
const END = Date.UTC(2026, 11, 16);

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** How a provider gets paid. One provider usually shows up through two or three of these. */
export type Channel = "venmo" | "cashapp" | "venmoReq" | "card" | "zelle" | "paypal" | "square" | "jobber" | "housecall" | "rover" | "invoice";

export interface ProviderSpec {
  key: string;
  first: string;
  last: string;
  work: WorkType;
  amount: number;
  /** Plus or minus this much, rounded to $5. */
  spread?: number;
  everyDays: number;
  visits: number;
  /** Days after Jan 2 of the first visit. */
  startDay?: number;
  /** 0 = Sunday. Visits snap to this weekday when given. */
  weekday?: number;
  channels: Channel[];
  memos: string[];
  handle?: string;
  email?: string;
  /** A trading name: "Sparkle by Rosa", "Okafor Handyman Services". */
  business?: string;
}

export interface FriendSpec {
  name: string;
  handle: string;
  memos: string[];
  amounts: number[];
}

export interface HealthSpec {
  practice: string;
  clinician: string;
  amount: number;
  everyDays: number;
  visits: number;
}

export interface PersonaSpec {
  id: string;
  name: string;
  /** One line about the household. */
  blurb: string;
  zip: string;
  providers: ProviderSpec[];
  friends: FriendSpec[];
  health: HealthSpec[];
  /** Company receipts (food delivery, rides, shopping). */
  businesses: number;
  /** Everyday mail that is not a payment. */
  noise: number;
}

const money = (n: number) => `$${n.toFixed(2)}`;
const iso = (t: number, r: () => number) => new Date(t + Math.floor(r() * 14 + 7) * 3_600_000 + Math.floor(r() * 60) * 60_000).toISOString();
const pick = <T,>(r: () => number, list: T[]): T => list[Math.floor(r() * list.length)];
const txn = (r: () => number) => String(Math.floor(r() * 9e15) + 1e15);

interface Draft {
  t: number;
  from: string;
  subject: string;
  body: string;
  truth: Truth;
}

function providerEmail(p: ProviderSpec, ch: Channel, amount: number, memo: string, when: number, r: () => number, persona: string): Omit<Draft, "t" | "truth"> {
  const full = `${p.first} ${p.last}`;
  const handle = p.handle ?? `@${p.first.toLowerCase()}-${p.last.toLowerCase()}`;
  const first = persona.split(" ")[0];
  const date = new Date(when).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  switch (ch) {
    case "venmo":
      return {
        from: "Venmo <venmo@venmo.com>",
        subject: `You paid ${full} ${money(amount)}`,
        body: `You paid ${full}\n${money(amount)}\nNote: ${memo}\n${handle}\nTransaction ID ${txn(r)}\nSee transaction in the Venmo app.`,
      };
    case "cashapp":
      // A format the built-in rules were never written for. Only Claude reads it.
      return {
        from: "Cash App <cash@square.com>",
        subject: `You sent ${money(amount)} to ${full}`,
        body: `You sent ${money(amount)} to ${full}\nCashtag: $${p.first}${p.last}${Math.floor(r() * 90) + 10}\nFor: ${memo}\nPaid from your Cash App balance\nIdentifier #${txn(r).slice(0, 8)}`,
      };
    case "venmoReq":
      return {
        from: "Venmo <venmo@venmo.com>",
        subject: `You completed ${full}'s request`,
        body: `${full} requested ${money(amount)}\n"${memo}"\nYou paid ${handle} ${money(amount)}.\nPayment ID ${txn(r)}`,
      };
    case "card": {
      // Card networks cut merchant names short and shout them: "SQ *MARIA G", "SQ *OKAFOR HANDYMAN".
      const merchant = p.business ? `SQ *${p.business.toUpperCase().split(" ").slice(0, 2).join(" ")}` : `SQ *${p.first.toUpperCase()} ${p.last[0]}`;
      return {
        from: "Chase <no.reply.alerts@chase.com>",
        subject: `Your ${money(amount)} transaction with ${merchant}`,
        body: `A charge of ${money(amount)} at ${merchant} was authorized on ${date}.\nAccount ending in 4417.\nIf you don't recognize this charge, call the number on the back of your card.`,
      };
    }
    case "zelle":
      return {
        from: "Bank of America <alerts@bankofamerica.com>",
        subject: `You sent ${money(amount)} to ${full.toUpperCase()}`,
        body: `Zelle® payment sent\nTo: ${full.toUpperCase()}\nAmount: ${money(amount)}\nMemo: ${memo}\nConfirmation: ${txn(r).slice(0, 10)}`,
      };
    case "paypal":
      return {
        from: "PayPal <service@paypal.com>",
        subject: `You sent a payment of ${money(amount)} USD to ${full}`,
        body: `Hello ${first},\nYou sent ${money(amount)} USD to ${full}.\nNote to ${p.first}: ${memo}\nTransaction ID: ${txn(r).slice(0, 17).toUpperCase()}`,
      };
    case "square":
      return {
        from: `${p.business ?? full} <receipts@messaging.squareup.com>`,
        subject: `Receipt from ${p.business ?? full}`,
        body: `${p.business ?? full}\n${memo}  ${money(amount)}\nTotal ${money(amount)}\nServed by ${p.first}\nVisa •••• 4417\nThank you for your business!`,
      };
    case "jobber":
      return {
        from: `${p.business ?? full} <notifications@getjobber.com>`,
        subject: `Invoice #${1000 + Math.floor(r() * 900)} from ${p.business ?? full} (paid)`,
        body: `Hi ${first},\nThanks for your payment.\n${memo}\nTotal: ${money(amount)}\nStatus: Paid\n— ${full}, ${p.business ?? ""}`,
      };
    case "housecall":
      return {
        from: `${p.business ?? full} via Housecall Pro <no-reply@housecallpro.com>`,
        subject: `Your receipt from ${p.business ?? full}`,
        body: `Job: ${memo}\nTechnician: ${full}\nTotal: ${money(amount)}\nPaid by card. Thanks for choosing ${p.business ?? full}!`,
      };
    case "rover":
      return {
        from: "Rover <no-reply@rover.com>",
        subject: `Payment receipt: ${memo} with ${p.first} ${p.last[0]}.`,
        body: `Your booking with ${p.first} ${p.last[0]}. is complete.\nService: ${memo}\nTotal charged: ${money(amount)}\nRate your sitter in the Rover app.`,
      };
    case "invoice":
      return {
        from: `${full} <${p.email ?? `${p.first.toLowerCase()}.${p.last.toLowerCase()}@gmail.com`}>`,
        subject: `Receipt: ${memo}`,
        body: `Hi ${first}!\nThanks so much, payment received.\n${memo}: ${money(amount)}\nSee you next time,\n${p.first}`,
      };
  }
}

const BUSINESS: { from: string; subject: (a: number) => string; body: (a: number) => string; lo: number; hi: number }[] = [
  { from: "DoorDash <no-reply@doordash.com>", subject: () => "Your order from Lupa Trattoria", body: (a) => `Order receipt\nRigatoni, Caesar salad\nTotal charged ${money(a)}\nDasher: Kevin`, lo: 24, hi: 70 },
  { from: "Amazon.com <auto-confirm@amazon.com>", subject: () => "Your Amazon.com order has shipped", body: (a) => `Order total: ${money(a)}\nArriving Thursday.\nKids' rain boots, AAA batteries`, lo: 12, hi: 120 },
  { from: "Uber Receipts <noreply@uber.com>", subject: () => "Your Thursday evening trip with Uber", body: (a) => `Total ${money(a)}\nTrip to 4th Ave\nThanks for riding, driver Ahmed`, lo: 11, hi: 38 },
  { from: "Target <orders@target.com>", subject: () => "Thanks for your order", body: (a) => `Order summary\nSubtotal ${money(a)}\nDrive Up pickup`, lo: 20, hi: 150 },
  { from: "Netflix <info@account.netflix.com>", subject: () => "Your Netflix payment receipt", body: (a) => `We've received your payment of ${money(a)}.\nStandard plan`, lo: 15.49, hi: 15.49 },
  { from: "Lincoln Elementary PTA <pta@lincolnpta.org>", subject: () => "Receipt for your Read-a-thon donation", body: (a) => `Thank you for your gift of ${money(a)} to the Lincoln Elementary PTA.\nTax ID 84-1234567`, lo: 25, hi: 100 },
  { from: "Starbucks <starbucks@e.starbucks.com>", subject: () => "Your Starbucks receipt", body: (a) => `Reload ${money(a)}\nThanks for being a Rewards member`, lo: 25, hi: 25 },
];

const NOISE: { from: string; subjects: string[]; body: string }[] = [
  { from: "Lincoln Elementary <office@lincoln.k12.example>", subjects: ["Picture day is Thursday", "Early dismissal Friday", "Ms. Alvarez's class newsletter", "Lost and found clears out this week"], body: "Dear families,\nA quick reminder from the front office. Please check the calendar for details." },
  { from: "The Morning Brew <crew@morningbrew.com>", subjects: ["☕ Markets wobble", "The week in five charts", "Why everyone is talking about receipts"], body: "Good morning. Here's what's moving today. Plus: the case for keeping your paper receipts." },
  { from: "Google Calendar <calendar-notification@google.com>", subjects: ["Reminder: Soccer practice @ 5pm", "Invitation: Parent-teacher conference", "Updated: Dentist (kids)"], body: "You have an upcoming event. View it in Google Calendar." },
  { from: "Nextdoor <reply@rs.email.nextdoor.com>", subjects: ["Anyone know a good babysitter?", "Lost cat on Maple St", "Recommendations for a plumber?"], body: "Your neighbors are talking. 14 new posts near you." },
  { from: "Instacart <orders@instacart.com>", subjects: ["Your weekly deals are here", "20% off your next order"], body: "Fresh deals picked for you. This is a promotional email." },
  { from: "LinkedIn <messages-noreply@linkedin.com>", subjects: ["You appeared in 12 searches this week", "Someone viewed your profile"], body: "See who's looking at your profile." },
  { from: "Chase <no.reply.alerts@chase.com>", subjects: ["Your statement is ready", "Your payment is due in 5 days"], body: "Your monthly statement is now available online. Minimum payment due: see statement." },
  { from: "Venmo <venmo@venmo.com>", subjects: ["Introducing Venmo Groups", "Your monthly Venmo summary"], body: "New in Venmo: split costs with groups. This is not a payment notification." },
  { from: "Grandma <ruth.k@aol.com>", subjects: ["Photos from Thanksgiving!", "Re: Christmas plans"], body: "Hi sweetie, attached are the photos. Love you all." },
  { from: "USPS Informed Delivery <USPSInformeddelivery@email.informeddelivery.usps.com>", subjects: ["Your Daily Digest"], body: "You have 3 mailpieces arriving today." },
  { from: "Spotify <no-reply@spotify.com>", subjects: ["Your payment method is expiring", "Your 2026 Wrapped is here"], body: "Update your card to keep listening without interruption." },
  { from: "Soccer League <info@parkslopesoccer.example>", subjects: ["Spring registration opens Monday", "Game moved to Field 3"], body: "Coaches will share team assignments next week." },
];

function visitDays(p: ProviderSpec, r: () => number): number[] {
  const out: number[] = [];
  let t = START + (p.startDay ?? Math.floor(r() * 30)) * DAY;
  for (let i = 0; i < p.visits && t < END; i++) {
    let d = t;
    if (p.weekday !== undefined) {
      const wd = new Date(d).getUTCDay();
      d += ((p.weekday - wd + 7) % 7) * DAY;
    }
    if (d >= END) break;
    out.push(d);
    t = d + (p.everyDays + Math.round((r() - 0.5) * Math.min(4, p.everyDays / 3))) * DAY;
  }
  return out;
}

export function buildInbox(spec: PersonaSpec): Email[] {
  const r = rng(hash(spec.id));
  const drafts: Draft[] = [];

  for (const p of spec.providers) {
    const days = visitDays(p, r);
    days.forEach((d, i) => {
      const ch = p.channels.length === 1 ? p.channels[0] : r() < 0.6 ? p.channels[i % p.channels.length] : pick(r, p.channels);
      const spread = p.spread ?? 0;
      const amount = Math.max(5, Math.round((p.amount + (r() - 0.5) * 2 * spread) / 5) * 5);
      const memo = pick(r, p.memos);
      const e = providerEmail(p, ch, amount, memo, d, r, spec.name);
      drafts.push({ t: d + DAY * (ch === "card" ? 0 : r() < 0.3 ? 1 : 0), ...e, truth: { kind: "person", providerKey: p.key } });
    });
  }

  for (const f of spec.friends) {
    f.amounts.forEach((a, i) => {
      const t = START + Math.floor(r() * (END - START) / DAY) * DAY;
      drafts.push({
        t,
        from: "Venmo <venmo@venmo.com>",
        subject: `You paid ${f.name} ${money(a)}`,
        body: `You paid ${f.name}\n${money(a)}\nNote: ${f.memos[i % f.memos.length]}\n${f.handle}\nTransaction ID ${txn(r)}`,
        truth: { kind: "person", providerKey: `friend:${f.name}` },
      });
    });
  }

  for (const h of spec.health) {
    const days = visitDays({ key: h.practice, first: h.clinician, last: "", work: "health", amount: h.amount, everyDays: h.everyDays, visits: h.visits, channels: [], memos: [] }, r);
    for (const d of days) {
      drafts.push({
        t: d,
        from: `${h.practice} <billing@simplepractice.com>`,
        subject: `Your receipt from ${h.practice}`,
        body: `Payment received: ${money(h.amount)}\nSession with ${h.clinician}\nThank you. ${h.practice}`,
        truth: { kind: "person", providerKey: `health:${h.practice}`, health: true },
      });
    }
  }

  for (let i = 0; i < spec.businesses; i++) {
    const b = pick(r, BUSINESS);
    const a = Math.round((b.lo + r() * (b.hi - b.lo)) * 100) / 100;
    drafts.push({ t: START + Math.floor(r() * (END - START) / DAY) * DAY, from: b.from, subject: b.subject(a), body: b.body(a), truth: { kind: "business" } });
  }

  for (let i = 0; i < spec.noise; i++) {
    const n = pick(r, NOISE);
    drafts.push({ t: START + Math.floor(r() * (END - START) / DAY) * DAY, from: n.from, subject: pick(r, n.subjects), body: n.body, truth: { kind: "noise" } });
  }

  drafts.sort((a, b) => b.t - a.t);
  return drafts.map((d, i) => ({ id: `${spec.id}-${String(i + 1).padStart(3, "0")}`, from: d.from, subject: d.subject, date: iso(d.t, r), body: d.body, truth: d.truth }));
}

/** Strip the truth before an email leaves for the AI or the network. */
export function forAi(e: Email): Email {
  return { id: e.id, from: e.from, subject: e.subject, date: e.date, body: e.body.slice(0, 1500) };
}
