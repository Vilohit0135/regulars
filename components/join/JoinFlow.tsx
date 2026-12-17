"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AiPill, useStatus } from "@/components/site/StatusPill";
import { Btn, CheckIcon, LockIcon, Pill, Tally } from "@/components/ui";
import { inboxFor, PERSONAS } from "@/lib/inbox/personas";
import { summarize } from "@/lib/scan/resolve";
import { AUDIENCE_LABEL, WORK_LABEL, type Audience } from "@/lib/types";
import { CIRCLE, INVITED_BY, loadAccount, newAccount, saveAccount, type Account } from "@/components/account";
import { providersOf } from "@/components/profile/Results";
import { loadVault, logged, providerKey, saveVault, type Vault, type VaultSource } from "@/components/profile/vault";
import { emptyScan, runScan, type Scan } from "@/components/scan/client";
import Replay from "@/components/scan/Replay";

type Step = "you" | "inbox" | "scan" | "vouch";
const STEPS: { id: Step; label: string }[] = [
  { id: "you", label: "You" },
  { id: "inbox", label: "Your inbox" },
  { id: "vouch", label: "Vouch" },
];

const GMAIL_BANNER: Record<string, string> = {
  failed: "Gmail didn't connect. Try again, and check this address is added as a test user in the Google Cloud console.",
  declined: "You declined Gmail access, so nothing was read. You can use a sample inbox instead.",
  "not-configured": "Real Gmail isn't set up on this server yet. Pick a sample inbox to carry on.",
};

const AUDIENCES: Audience[] = ["friends", "fof", "circles"];
const AUDIENCE_NOTE: Record<Audience, string> = {
  friends: "Only people you've added as friends.",
  fof: "Your friends, and their friends, without your name.",
  circles: `Also parents in ${CIRCLE}, without your name.`,
};

export default function JoinFlow() {
  const router = useRouter();
  const [status, refreshStatus] = useStatus();
  const [loaded, setLoaded] = useState(false);
  const [account, setAccountState] = useState<Account | null>(null);
  const [vault, setVaultState] = useState<Vault | null>(null);
  const [step, setStep] = useState<Step>("you");
  const [scan, setScan] = useState<Scan | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const setAccount = useCallback((a: Account | null) => {
    setAccountState(a);
    saveAccount(a);
  }, []);
  const setVault = useCallback((v: Vault | null) => {
    setVaultState(v);
    saveVault(v);
  }, []);

  const start = useCallback(
    async (source: VaultSource) => {
      setStep("scan");
      setBanner(null);
      setScan(emptyScan(source));
      try {
        const v = await runScan(source, (fn) => setScan((s) => s && fn(s)), loadVault());
        setVault(v);
      } catch (e) {
        setScan((s) => s && { ...s, phase: "error", error: e instanceof Error ? e.message : "The scan stopped." });
      }
    },
    [setVault],
  );

  useEffect(() => {
    const a = loadAccount();
    const v = loadVault();
    const params = new URLSearchParams(window.location.search);
    const g = params.get("gmail");
    const redo = params.get("redo");
    if (g || redo) window.history.replaceState(null, "", "/join");
    setAccountState(a);
    setVaultState(v);
    if (a) setStep(redo === "inbox" ? "inbox" : a.ready ? "vouch" : v ? "vouch" : "inbox");
    if (g && GMAIL_BANNER[g]) setBanner(GMAIL_BANNER[g]);
    setLoaded(true);
    if (a && g === "connected") void start({ kind: "gmail", email: null });
  }, [start]);

  const finish = (v: Vault | null) => {
    if (v) setVault(v);
    if (account) setAccount({ ...account, ready: true });
    router.push("/find");
  };

  if (!loaded) return <div className="h-96" />;

  const current = step === "scan" ? "inbox" : step;
  const at = STEPS.findIndex((s) => s.id === current);

  return (
    <div className="grid gap-10 lg:grid-cols-[14rem_1fr]">
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <ol className="flex gap-2 lg:flex-col lg:gap-1">
          {STEPS.map((s, i) => (
            <li key={s.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${i === at ? "bg-card font-semibold text-ink ring-1 ring-rule" : i < at ? "text-keep-deep" : "text-muted"}`}>
              <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs tabular ${i < at ? "bg-keep text-white" : i === at ? "bg-ink text-white" : "ring-1 ring-rule-2"}`}>
                {i < at ? <CheckIcon className="size-3.5" /> : i + 1}
              </span>
              {s.label}
            </li>
          ))}
        </ol>
        <div className="mt-6 hidden rounded-xl bg-keep-tint p-4 text-sm text-keep-deep lg:block">
          <p className="font-semibold">{INVITED_BY} invited you</p>
          <p className="mt-1">to {CIRCLE}. Vouches from {INVITED_BY.split(" ")[0]} and their friends show up when you search.</p>
        </div>
        <div className="mt-4 hidden lg:block">
          <AiPill status={status} />
        </div>
      </aside>

      <div className="min-w-0">
        {banner && <p className="mb-6 rounded-xl bg-card px-4 py-3 text-sm ring-1 ring-rule">{banner}</p>}

        {step === "you" && (
          <YouStep
            onNext={(name, email) => {
              setAccount(newAccount(name, email));
              setStep("inbox");
            }}
          />
        )}

        {step === "inbox" && account && (
          <InboxStep
            name={account.name}
            status={status}
            onSample={(id, name) => start({ kind: "sample", id, name })}
            onGmail={() => start({ kind: "gmail", email: status?.gmail.email ?? null })}
            onDisconnect={async () => {
              await fetch("/api/gmail/disconnect", { method: "POST" });
              refreshStatus();
            }}
          />
        )}

        {step === "scan" && scan && (
          <div>
            <h2 className="display text-4xl font-bold">Finding your regulars</h2>
            <p className="mt-2 max-w-2xl text-ink-2">This runs once now, then quietly whenever new receipts arrive. Raw emails are read and dropped; only payment records stay, in this browser.</p>
            <div className="mt-8">
              <Replay scan={scan} onDone={() => setStep("vouch")} onRetry={() => start(scan.source)} />
            </div>
          </div>
        )}

        {step === "vouch" && account && vault && <VouchStep vault={vault} onDone={finish} />}
        {step === "vouch" && account && !vault && (
          <div>
            <p className="text-ink-2">Your inbox hasn&apos;t been scanned yet.</p>
            <Btn className="mt-4" onClick={() => setStep("inbox")}>
              Scan an inbox
            </Btn>
          </div>
        )}
      </div>
    </div>
  );
}

function YouStep({ onNext }: { onNext: (name: string, email: string) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onNext(name, email);
      }}
      className="max-w-xl"
    >
      <h2 className="display text-4xl font-bold sm:text-5xl">Join {CIRCLE}</h2>
      <p className="mt-3 text-lg leading-relaxed text-ink-2">
        {INVITED_BY} shared the sitters, cleaners and tutors their family keeps rehiring. Add yours the same way: connect your email and Regulars finds them from your receipts.
      </p>
      <label className="mt-8 block">
        <span className="text-sm font-semibold">Your first name and last initial</span>
        <input
          required
          autoFocus
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Alex R."
          className="mt-1.5 w-full rounded-xl border border-rule-2 bg-card px-4 py-3 text-lg outline-none focus:border-ink focus-visible:ring-2 focus-visible:ring-ink/20"
        />
      </label>
      <label className="mt-4 block">
        <span className="text-sm font-semibold">Email for sign-in</span> <span className="text-sm text-muted">(optional)</span>
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="mt-1.5 w-full rounded-xl border border-rule-2 bg-card px-4 py-3 text-lg outline-none focus:border-ink focus-visible:ring-2 focus-visible:ring-ink/20"
        />
      </label>
      <p className="mt-2 text-sm text-muted">Friends see your first name and last initial on your vouches. Nothing else about you is shown.</p>
      <Btn type="submit" className="mt-8" disabled={!name.trim()}>
        Continue
      </Btn>
    </form>
  );
}

function InboxStep({
  name,
  status,
  onSample,
  onGmail,
  onDisconnect,
}: {
  name: string;
  status: ReturnType<typeof useStatus>[0];
  onSample: (id: string, name: string) => void;
  onGmail: () => void;
  onDisconnect: () => void;
}) {
  const sizes = useMemo(() => Object.fromEntries(PERSONAS.map((p) => [p.id, inboxFor(p.id).length])), []);
  const g = status?.gmail;
  return (
    <div>
      <h2 className="display text-4xl font-bold sm:text-5xl">Connect your email, {name.split(" ")[0]}</h2>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink-2">
        The people you pay again and again are already in your receipts. Connecting is how they become visible to the parents you trust, and theirs to you. It stays connected, so new regulars appear on their own.
      </p>

      <section className="mt-8 rounded-2xl bg-card p-6 ring-1 ring-rule">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <h3 className="heading text-2xl font-bold">Gmail, read-only</h3>
            <ul className="mt-3 space-y-1.5 text-sm text-ink-2">
              {["Gmail runs the payment search, so only receipts are fetched", "Each receipt is read, turned into a payment record and dropped", "Amounts never leave this browser. You choose what to vouch for"].map((t) => (
                <li key={t} className="flex gap-2">
                  <LockIcon className="mt-0.5 size-3.5 shrink-0 text-keep" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          {!g ? (
            <span className="h-11 w-44 animate-pulse rounded-full bg-rule" />
          ) : !g.configured ? (
            <Pill tone="skip">Not set up on this server</Pill>
          ) : g.connected ? (
            <div className="flex flex-col items-end gap-2">
              <Btn onClick={onGmail}>Scan my Gmail</Btn>
              <Btn size="sm" variant="quiet" onClick={onDisconnect}>
                Disconnect
              </Btn>
            </div>
          ) : (
            <a href="/api/gmail/connect" className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 font-medium text-white hover:bg-navy-2">
              Connect Gmail
            </a>
          )}
        </div>
        {g?.connected && <p className="mt-3 text-sm text-muted">Connected as {g.email}.</p>}
      </section>

      <section className="mt-8">
        <h3 className="heading text-xl font-bold">Or use a sample inbox</h3>
        <p className="mt-1 text-sm text-ink-2">A year of made-up email, for trying the POC without connecting your own.</p>
        <ul className="mt-4 grid gap-3 md:grid-cols-3">
          {PERSONAS.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onSample(p.id, p.name.split(" ")[0])}
                className="group flex h-full w-full flex-col rounded-2xl border border-rule bg-card p-4 text-left transition-colors hover:border-ink focus-visible:border-ink"
              >
                <span className="heading text-lg font-bold">{p.name}</span>
                <span className="mt-1 flex-1 text-sm leading-relaxed text-ink-2">{p.blurb}</span>
                <span className="mt-3 flex items-center justify-between text-sm">
                  <span className="tabular text-muted">{sizes[p.id]} emails</span>
                  <span className="font-semibold group-hover:underline">Use this inbox</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function VouchStep({ vault, onDone }: { vault: Vault; onDone: (v: Vault | null) => void }) {
  const regulars = useMemo(() => summarize(providersOf(vault)).regulars.filter((p) => !p.cash), [vault]);
  const already = regulars.filter((p) => vault.vouches[providerKey(p)]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [audience, setAudience] = useState<Audience>("fof");
  const open = regulars.filter((p) => !vault.vouches[providerKey(p)]);
  const all = open.length > 0 && open.every((p) => picked.has(providerKey(p)));

  const toggle = (k: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const commit = () => {
    let v = vault;
    for (const p of open.filter((x) => picked.has(providerKey(x)))) {
      v = logged(
        { ...v, vouches: { ...v.vouches, [providerKey(p)]: audience } },
        "left",
        `Vouch for ${p.name} (${WORK_LABEL[p.workType].toLowerCase()}, ${p.visits} visits) shared with ${AUDIENCE_LABEL[audience].toLowerCase()}. Amounts and receipts stayed in your vault.`,
      );
    }
    onDone(v);
  };

  if (!regulars.length)
    return (
      <div className="max-w-xl">
        <h2 className="display text-4xl font-bold">No regulars yet</h2>
        <p className="mt-3 text-ink-2">Nobody shows up three or more times in this inbox. You can still search your circle, and add anyone you pay in cash from your profile.</p>
        <Btn className="mt-6" onClick={() => onDone(null)}>
          Find help nearby
        </Btn>
      </div>
    );

  return (
    <div>
      <h2 className="display text-4xl font-bold sm:text-5xl">
        You keep going back to {regulars.length} {regulars.length === 1 ? "person" : "people"}
      </h2>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink-2">
        Vouch for the ones you&apos;d recommend. A vouch says only that you keep rebooking them and how often. It&apos;s what lets {INVITED_BY.split(" ")[0]} and the other parents find good help, the way you&apos;re about to find theirs.
      </p>

      <div className="mt-8 overflow-hidden rounded-2xl bg-card ring-1 ring-rule">
        {open.length > 0 && (
          <label className="flex cursor-pointer items-center gap-3 border-b border-rule bg-paper px-5 py-3 text-sm font-semibold">
            <input type="checkbox" checked={all} onChange={() => setPicked(all ? new Set() : new Set(open.map(providerKey)))} className="size-4 accent-[var(--keep)]" />
            Select all {open.length}
          </label>
        )}
        <ul className="divide-y divide-rule">
          {regulars.map((p) => {
            const k = providerKey(p);
            const done = vault.vouches[k];
            return (
              <li key={k}>
                <label className={`flex items-center gap-4 px-5 py-4 ${done ? "" : "cursor-pointer hover:bg-paper/60"}`}>
                  {done ? <CheckIcon className="size-4 text-keep" /> : <input type="checkbox" checked={picked.has(k)} onChange={() => toggle(k)} className="size-4 accent-[var(--keep)]" />}
                  <span className="min-w-0 flex-1">
                    <span className="heading block text-lg font-bold">{p.name}</span>
                    <span className="block text-sm text-muted">
                      {WORK_LABEL[p.workType]} · {p.cadence}
                      {p.usualDay ? `, usually ${p.usualDay}` : ""}
                    </span>
                  </span>
                  <span className="hidden items-center gap-3 sm:flex">
                    <Tally count={p.visits} className="h-5 text-ink" />
                    <span className="tabular w-16 text-right text-sm text-ink-2">{p.visits} visits</span>
                  </span>
                  {done && <Pill tone="keep">Vouched</Pill>}
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      {open.length > 0 && (
        <fieldset className="mt-6">
          <legend className="text-sm font-semibold">Who sees these vouches</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {AUDIENCES.map((a) => (
              <label key={a} className={`cursor-pointer rounded-xl border p-3 text-sm ${audience === a ? "border-keep bg-keep-tint" : "border-rule bg-card"}`}>
                <input type="radio" name="audience" checked={audience === a} onChange={() => setAudience(a)} className="sr-only" />
                <span className="block font-semibold">{AUDIENCE_LABEL[a]}</span>
                <span className="mt-0.5 block text-ink-2">{AUDIENCE_NOTE[a]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-4">
        {open.length > 0 ? (
          <>
            <Btn variant="keep" disabled={!picked.size} onClick={commit}>
              {picked.size ? `Vouch for ${picked.size} and find help` : "Pick who to vouch for"}
            </Btn>
            <Btn variant="quiet" onClick={() => onDone(null)}>
              Skip for now
            </Btn>
          </>
        ) : (
          <Btn onClick={() => onDone(null)}>Find help nearby</Btn>
        )}
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <LockIcon className="size-3.5" /> {already.length ? `${already.length} already vouched. ` : ""}You can change any vouch from your profile.
        </p>
      </div>
    </div>
  );
}
