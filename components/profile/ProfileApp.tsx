"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ButtonLink, shortDate } from "@/components/ui";
import { loadAccount, saveAccount, type Account } from "@/components/account";
import { checkNew } from "@/components/scan/client";
import { initials } from "@/components/finder/model";
import { summarize } from "@/lib/scan/resolve";
import Results, { providersOf } from "./Results";
import { loadVault, providerKey, saveVault, type Vault } from "./vault";

/** New receipts are looked for when the profile opens and the last check is older than this. */
const AUTO_CHECK_MS = 6 * 60 * 60 * 1000;

const ago = (iso: string) => {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} ${hrs === 1 ? "hour" : "hours"} ago`;
  return shortDate(iso);
};

export default function ProfileApp() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [vault, setVaultState] = useState<Vault | null>(null);
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const autoRan = useRef(false);

  const setVault = useCallback((v: Vault | null) => {
    setVaultState(v);
    saveVault(v);
  }, []);

  const refresh = useCallback(
    async (v: Vault, auto: boolean) => {
      setChecking(true);
      setNote(null);
      try {
        const r = await checkNew(v);
        setVault(r.vault);
        setNote(r.added ? `${r.added} new ${r.added === 1 ? "payment" : "payments"} found. Your regulars are up to date.` : auto ? null : "No new payments since the last check.");
      } catch (e) {
        setNote(e instanceof Error ? `Couldn't check for new receipts: ${e.message}` : "Couldn't check for new receipts.");
      } finally {
        setChecking(false);
      }
    },
    [setVault],
  );

  useEffect(() => {
    const a = loadAccount();
    const v = loadVault();
    // Restoring the account and vault from localStorage on mount.
    /* eslint-disable react-hooks/set-state-in-effect */
    setAccount(a);
    setVaultState(v);
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    // Regulars update on their own: a connected Gmail is checked for new receipts when it's been a while.
    if (v?.source.kind === "gmail" && Date.now() - Date.parse(v.scannedAt) > AUTO_CHECK_MS && !autoRan.current) {
      autoRan.current = true;
      void refresh(v, true);
    }
  }, [refresh]);

  if (!loaded) return <div className="h-96" />;

  if (!account)
    return (
      <div className="max-w-xl">
        <h1 className="display text-5xl font-bold">Your regulars live here</h1>
        <p className="mt-3 text-lg text-ink-2">Sign up and connect your email. Regulars finds the people you keep rehiring and keeps the list up to date.</p>
        <ButtonLink href="/join" variant="keep" className="mt-6">
          Sign up
        </ButtonLink>
      </div>
    );

  const gmail = vault?.source.kind === "gmail";
  const regulars = vault ? summarize(providersOf(vault)).regulars : [];
  const vouched = vault ? regulars.filter((p) => vault.vouches[providerKey(p)]).length : 0;
  const visits = regulars.reduce((n, p) => n + p.visits, 0);
  const signOut = () => {
    if (!confirm("Sign out? This clears your account and vault from this browser.")) return;
    saveAccount(null);
    saveVault(null);
    router.push("/");
  };

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-3xl bg-ink text-white">
        <div className="flex flex-wrap items-center justify-between gap-6 px-6 pt-6 sm:px-8 sm:pt-8">
          <div className="flex items-center gap-4">
            <span className="heading grid size-16 shrink-0 place-items-center rounded-full bg-keep text-2xl font-bold ring-4 ring-white/10">{initials(account.name)}</span>
            <div>
              <h1 className="display text-4xl font-bold sm:text-5xl">{account.name}</h1>
              <p className="mt-1 text-navy-muted">
                {account.circle}, invited by {account.invitedBy}
                {account.demo ? " (demo account)" : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <ButtonLink href="/find" variant="light">
              Find help
            </ButtonLink>
            <button type="button" onClick={signOut} className="text-sm text-navy-muted underline decoration-white/30 underline-offset-4 hover:text-white">
              Sign out
            </button>
          </div>
        </div>

        <dl className="mt-7 grid grid-cols-3 gap-px border-t border-white/10 bg-white/10">
          {[
            [String(regulars.length), regulars.length === 1 ? "regular" : "regulars"],
            [`${vouched}/${regulars.length}`, "vouched"],
            [visits.toLocaleString(), "visits this year"],
          ].map(([n, l]) => (
            <div key={l} className="flex flex-col-reverse bg-ink px-6 py-4 sm:px-8">
              <dt className="text-sm text-navy-muted">{l}</dt>
              <dd className="display tabular text-3xl font-bold sm:text-4xl">{n}</dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-navy-2 px-6 py-3.5 sm:px-8">
          <p className="flex min-w-0 items-center gap-2.5 text-sm">
            <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${checking ? "animate-pulse bg-[#a99cf0]" : gmail ? "bg-[#34d399]" : vault ? "bg-navy-muted" : "bg-[#f5b759]"}`} />
            <span className="min-w-0">
              {checking ? (
                "Checking your inbox for new receipts…"
              ) : vault ? (
                <>
                  {gmail ? `Gmail${vault.source.kind === "gmail" && vault.source.email ? ` (${vault.source.email})` : ""} connected, updates automatically` : `Sample inbox (${vault.source.kind === "sample" ? vault.source.name : ""}), gets no new mail`}
                  <span className="text-navy-muted">. Last checked {ago(vault.scannedAt)}.</span>
                </>
              ) : (
                "Your inbox isn't connected, so the people you rehire don't count yet."
              )}
              {note && !checking && <span className="block text-[#6ee7b7]">{note}</span>}
            </span>
          </p>
          <div className="flex items-center gap-4 text-sm">
            {gmail && vault && (
              <button type="button" onClick={() => refresh(vault, false)} disabled={checking} className="font-semibold text-white hover:underline disabled:opacity-50">
                Check now
              </button>
            )}
            <a href="/join?redo=inbox" className="text-navy-muted underline decoration-white/30 underline-offset-4 hover:text-white">
              {vault ? "Change inbox" : "Connect email"}
            </a>
          </div>
        </div>
      </section>

      {vault && (
        <Results
          vault={vault}
          setVault={setVault}
          onReset={() => {
            setVault(null);
            const a = { ...account, ready: false };
            saveAccount(a);
            setAccount(a);
          }}
        />
      )}
    </div>
  );
}
