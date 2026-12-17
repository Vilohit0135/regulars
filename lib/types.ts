// The shapes the scan works with. Plain data, no behaviour.
// An Email is what the inbox (sample or Gmail) hands over. A Decision is what the receipt reader says about one email.
// A Provider is one real person, merged from every name they were paid under.

/** Where a payment notice came from. */
export type Source = "venmo" | "cashapp" | "zelle" | "paypal" | "card" | "square" | "jobber" | "housecall" | "rover" | "invoice" | "other";

export const SOURCE_LABEL: Record<Source, string> = {
  venmo: "Venmo",
  cashapp: "Cash App",
  zelle: "Zelle",
  paypal: "PayPal",
  card: "Card alert",
  square: "Square",
  jobber: "Jobber",
  housecall: "Housecall Pro",
  rover: "Rover",
  invoice: "Invoice",
  other: "Other",
};

/** The kind of help. "personal" means a friend or family member (splitting dinner, rent): never a regular. */
export type WorkType =
  | "sitter"
  | "nanny"
  | "cleaner"
  | "tutor"
  | "dog walker"
  | "handyman"
  | "lawn care"
  | "music teacher"
  | "health"
  | "personal"
  | "other";

export const WORK_TYPES: WorkType[] = ["sitter", "nanny", "cleaner", "tutor", "dog walker", "handyman", "lawn care", "music teacher", "health", "personal", "other"];

export const WORK_LABEL: Record<WorkType, string> = {
  sitter: "Babysitter",
  nanny: "Nanny",
  cleaner: "Cleaner",
  tutor: "Tutor",
  "dog walker": "Dog walker",
  handyman: "Handyman",
  "lawn care": "Lawn care",
  "music teacher": "Music teacher",
  health: "Health or therapy",
  personal: "Friend or family",
  other: "Other help",
};

/** What the sample generator knows to be true. Never sent to the AI; used only to score the scan. */
export interface Truth {
  kind: "person" | "business" | "noise";
  /** Which real provider this email is about, when kind is "person". */
  providerKey?: string;
  health?: boolean;
}

export interface Email {
  id: string;
  /** As the header shows it, e.g. "Venmo <venmo@venmo.com>". */
  from: string;
  subject: string;
  /** ISO date. */
  date: string;
  /** Plain-text body, already trimmed. */
  body: string;
  truth?: Truth;
}

/** A payment pulled out of one email. */
export interface Payment {
  emailId: string;
  date: string;
  amount: number;
  /** The payee exactly as the email writes it: "SQ *MARIA G", "Sparkle by Rosa". */
  payee: string;
  /** The individual behind the payment, when the email shows one (a signature, "Technician: David Okafor"). */
  person?: string;
  /** Payment-app handle, e.g. "@maria-g". */
  handle?: string;
  source: Source;
  /** The note or line item: "Friday night sitting", "3 bed clean". */
  memo?: string;
  /** Best guess at the kind of help from this one email. */
  workHint?: WorkType;
}

export type Verdict = "payment" | "business" | "skip";

export const VERDICT_LABEL: Record<Verdict, string> = {
  payment: "Paid a person",
  business: "Paid a company",
  skip: "Not a payment",
};

export interface Decision {
  emailId: string;
  verdict: Verdict;
  /** One short line on why. */
  reason: string;
  payment?: Payment;
}

export type Confidence = "high" | "medium" | "low";

export interface Provider {
  id: string;
  name: string;
  /** Every distinct way they were written, e.g. ["SQ *MARIA G", "Maria Gomez", "@maria-g"]. */
  aliases: string[];
  workType: WorkType;
  /** The emails that make up this provider, oldest first. */
  paymentIds: string[];
  visits: number;
  total: number;
  first: string;
  last: string;
  /** Plain words: "about every week". */
  cadence: string;
  /** Usual day, when one stands out: "Fridays". */
  usualDay?: string;
  /** Why these names were merged into one person. */
  evidence: string[];
  confidence: Confidence;
  /** Paid with cash, added by hand. Counted apart from email-found regulars. */
  cash?: boolean;
}

/** Who produced an AI-shaped result. */
export type By = "claude" | "rules";

export interface Produced<T> {
  value: T;
  by: By;
  /** When the rules ran instead of Claude: why. */
  note?: string;
}

export type Audience = "friends" | "fof" | "circles";

export const AUDIENCE_LABEL: Record<Audience, string> = {
  friends: "Friends only",
  fof: "Friends of friends",
  circles: "My circles",
};
