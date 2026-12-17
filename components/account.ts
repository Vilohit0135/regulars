// The member's account, kept in this browser for the POC. A real build keeps it on the server; the vault never goes there.
import { quickSampleVault } from "@/components/scan/client";
import { loadVault, logged, providerKey, saveVault } from "@/components/profile/vault";
import { buildProviders, summarize } from "@/lib/scan/resolve";

export const ACCOUNT_KEY = "regulars.account.v1";
export const CIRCLE = "Lincoln Elementary parents";
export const INVITED_BY = "Priya S.";

export interface Account {
  v: 1;
  name: string;
  email?: string;
  joinedAt: string;
  circle: string;
  invitedBy: string;
  /** Set once the inbox is scanned and the vouch step is done or skipped. */
  ready: boolean;
  demo?: boolean;
}

export function loadAccount(): Account | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    const a = raw ? (JSON.parse(raw) as Account) : null;
    return a?.v === 1 ? a : null;
  } catch {
    return null;
  }
}

export function saveAccount(a: Account | null) {
  try {
    if (a) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(a));
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    // Storage blocked: the account lasts for this visit only.
  }
}

export function newAccount(name: string, email?: string): Account {
  return { v: 1, name: name.trim(), email: email?.trim() || undefined, joinedAt: new Date().toISOString(), circle: CIRCLE, invitedBy: INVITED_BY, ready: false };
}

/** Sam's sample account, scanned and with three vouches, for trying /find without signing up. */
export function makeDemoAccount(): Account {
  let v = quickSampleVault("sam", "Sam");
  const regs = summarize(buildProviders(v.payments, v.clusters)).regulars.slice(0, 3);
  for (const p of regs) {
    v = logged({ ...v, vouches: { ...v.vouches, [providerKey(p)]: "fof" } }, "left", `Vouch for ${p.name} shared with friends of friends (demo account).`);
  }
  saveVault(v);
  const a: Account = { ...newAccount("Sam"), ready: true, demo: true };
  saveAccount(a);
  return a;
}

export { loadVault };
