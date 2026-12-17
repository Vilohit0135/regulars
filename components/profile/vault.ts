// The member's private vault, kept in this browser's localStorage. Never on a server.
// It holds payment records (who, how much, when), never raw email. Vouches are the only thing that "leaves", and every
// one is written to the log, so the member can see exactly what reached the network.
import type { Audience, By, Payment, Provider } from "@/lib/types";
import type { Cluster } from "@/lib/scan/resolve";

export const VAULT_KEY = "regulars.vault.v1";

export type LogKind = "stayed" | "left" | "ai" | "removed";

export interface LogEntry {
  at: string;
  kind: LogKind;
  text: string;
}

export type VaultSource = { kind: "sample"; id: string; name: string } | { kind: "gmail"; email: string | null };

export interface Vault {
  v: 1;
  source: VaultSource;
  scannedAt: string;
  /** Size of the inbox: the sample's email count, or Gmail's total. */
  scanned: number;
  /** How many matched the payment search and were read. */
  matched: number;
  /** Ids of every email already read, so "check for new receipts" skips them. */
  seen: string[];
  payments: Payment[];
  clusters: Cluster[];
  readBy: By;
  readNote?: string;
  mergeBy: By;
  mergeNote?: string;
  cash: Provider[];
  /** Keyed by providerKey(). */
  vouches: Record<string, Audience>;
  /** The member's verdict on each merged card. */
  merges: Record<string, "confirmed" | "split">;
  log: LogEntry[];
}

/** A key that survives rebuilding the provider list: the earliest payment, or the cash entry's id. */
export function providerKey(p: Provider): string {
  return p.cash ? p.id : p.paymentIds[0];
}

export function loadVault(): Vault | null {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Vault;
    return v.v === 1 ? v : null;
  } catch {
    return null;
  }
}

export function saveVault(v: Vault | null) {
  try {
    if (v) localStorage.setItem(VAULT_KEY, JSON.stringify(v));
    else localStorage.removeItem(VAULT_KEY);
  } catch {
    // Storage full or blocked: the vault lives for this visit only.
  }
}

export function logged(v: Vault, kind: LogKind, text: string): Vault {
  return { ...v, log: [{ at: new Date().toISOString(), kind, text }, ...v.log].slice(0, 200) };
}
