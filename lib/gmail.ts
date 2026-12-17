// Server-only. Gmail, read-only, for the POC's testers.
// Google's OAuth web flow with the gmail.readonly scope. The tokens live in an encrypted, httpOnly cookie in the tester's
// own browser: the server keeps no database and stores no email. A scan asks Gmail only for messages that match the
// payment search (prefilter.ts), reads those, and hands them straight to the receipt reader.
//
// Setup (Google Cloud console): create an OAuth client of type "Web application", add the redirect URI below,
// add the gmail.readonly scope to the consent screen, leave the app in "Testing" and add each tester's address.
// Testing mode allows up to 100 users, which is the POC's cap (see the SOP).
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { Email } from "./types.ts";

export const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export const TOKEN_COOKIE = "rg_gmail";
export const STATE_COOKIE = "rg_gmail_state";
/** Most messages one scan will read. Enough for a year of payment mail; keeps a scan under a minute. */
export const MAX_MESSAGES = 400;

export interface GmailTokens {
  access: string;
  refresh?: string;
  /** Epoch ms when the access token expires. */
  exp: number;
  email?: string;
}

export function gmailConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function redirectUri(origin: string): string {
  return process.env.GOOGLE_REDIRECT_URI || `${origin}/api/gmail/callback`;
}

function key(): Buffer {
  const secret = process.env.REGULARS_SECRET || process.env.GOOGLE_CLIENT_SECRET || "";
  return createHash("sha256").update(`regulars:${secret}`).digest();
}

export function seal(t: GmailTokens): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(t), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}

export function unseal(v: string | undefined): GmailTokens | null {
  if (!v) return null;
  try {
    const raw = Buffer.from(v, "base64url");
    const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8")) as GmailTokens;
  } catch {
    return null;
  }
}

export function consentUrl(origin: string, state: string): string {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

async function tokenCall(params: Record<string, string>): Promise<{ access_token: string; expires_in: number; refresh_token?: string }> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "", ...params }),
  });
  if (!res.ok) throw new Error(`Google refused the sign-in (${res.status}). ${res.status === 400 ? "In Testing mode a sign-in lasts 7 days: connect Gmail again." : ""}`.trim());
  return res.json();
}

export async function exchangeCode(code: string, origin: string): Promise<GmailTokens> {
  const t = await tokenCall({ code, grant_type: "authorization_code", redirect_uri: redirectUri(origin) });
  const tokens: GmailTokens = { access: t.access_token, refresh: t.refresh_token, exp: Date.now() + t.expires_in * 1000 };
  const profile = await gmailGet<{ emailAddress: string }>(tokens, "profile");
  return { ...tokens, email: profile.emailAddress };
}

/** A fresh access token, refreshing if it has run out. Returns the tokens to save back when they changed. */
export async function fresh(t: GmailTokens): Promise<{ tokens: GmailTokens; changed: boolean }> {
  if (t.exp - 60_000 > Date.now()) return { tokens: t, changed: false };
  if (!t.refresh) throw new Error("The Gmail sign-in has run out. Connect Gmail again.");
  const r = await tokenCall({ refresh_token: t.refresh, grant_type: "refresh_token" });
  return { tokens: { ...t, access: r.access_token, exp: Date.now() + r.expires_in * 1000 }, changed: true };
}

async function gmailGet<T>(t: GmailTokens, path: string): Promise<T> {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, { headers: { authorization: `Bearer ${t.access}` } });
  if (res.status === 401) throw new Error("Gmail rejected the sign-in. Connect Gmail again.");
  if (res.status === 403) throw new Error("Gmail access isn't allowed for this account. Is it added as a test user on the OAuth consent screen?");
  if (!res.ok) throw new Error(`Gmail returned an error (${res.status}).`);
  return res.json() as Promise<T>;
}

interface Part {
  mimeType?: string;
  body?: { data?: string };
  parts?: Part[];
  headers?: { name: string; value: string }[];
}

const decode = (d?: string) => (d ? Buffer.from(d, "base64url").toString("utf8") : "");

function textOf(p: Part): { plain: string; html: string } {
  let plain = "";
  let html = "";
  const walk = (x: Part) => {
    if (x.mimeType === "text/plain" && x.body?.data) plain += decode(x.body.data);
    else if (x.mimeType === "text/html" && x.body?.data) html += decode(x.body.data);
    x.parts?.forEach(walk);
  };
  walk(p);
  return { plain, html };
}

function stripHtml(h: string): string {
  return h
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&[a-z]+;/g, " ");
}

function tidy(s: string): string {
  return s
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 1500);
}

/** Fetch the messages that match the payment search. Returns them as plain-text Emails, plus the inbox's total size. */
export async function fetchCandidates(t: GmailTokens, query: string): Promise<{ total: number; emails: Email[]; capped: boolean }> {
  const profile = await gmailGet<{ messagesTotal: number }>(t, "profile");
  const ids: string[] = [];
  let page: string | undefined;
  do {
    const q = new URLSearchParams({ q: query, maxResults: "100", ...(page ? { pageToken: page } : {}) });
    const list = await gmailGet<{ messages?: { id: string }[]; nextPageToken?: string }>(t, `messages?${q}`);
    ids.push(...(list.messages ?? []).map((m) => m.id));
    page = list.nextPageToken;
  } while (page && ids.length < MAX_MESSAGES);

  const take = ids.slice(0, MAX_MESSAGES);
  const emails: Email[] = [];
  for (let i = 0; i < take.length; i += 10) {
    const chunk = await Promise.all(
      take.slice(i, i + 10).map(async (id) => {
        const m = await gmailGet<{ id: string; internalDate: string; payload: Part }>(t, `messages/${id}?format=full`);
        const h = (n: string) => m.payload.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? "";
        const { plain, html } = textOf(m.payload);
        return {
          id: m.id,
          from: h("from"),
          subject: h("subject"),
          date: new Date(Number(m.internalDate)).toISOString(),
          body: tidy(plain || stripHtml(html)),
        } satisfies Email;
      }),
    );
    emails.push(...chunk);
  }
  return { total: profile.messagesTotal, emails, capped: ids.length > MAX_MESSAGES };
}

export async function revoke(t: GmailTokens): Promise<void> {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(t.refresh ?? t.access)}`, { method: "POST" }).catch(() => undefined);
}
