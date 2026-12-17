"use client";

import { useMemo, useState } from "react";
import { Btn, ByLabel, CheckIcon, LockIcon, money, monthYear, shortDate, Tally } from "@/components/ui";
import { buildProviders, summarize, type Cluster } from "@/lib/scan/resolve";
import { AUDIENCE_LABEL, WORK_LABEL, type Audience, type Payment, type Provider, type WorkType } from "@/lib/types";
import Wrapped from "./Wrapped";
import { logged, providerKey, type Vault } from "./vault";

const AUDIENCES: Audience[] = ["friends", "fof", "circles"];
const first = (p: Provider) => p.name.split(" ")[0];
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export function providersOf(v: Vault): Provider[] {
  return [...buildProviders(v.payments, v.clusters), ...v.cash];
}

/** Undo a merge: give each distinct way the person was written its own card. */
function split(v: Vault, p: Provider): Vault {
  const ids = new Set(p.paymentIds);
  const pays = v.payments.filter((x) => ids.has(x.emailId));
  const bySig = new Map<string, Payment[]>();
  for (const x of pays) {
    const sig = `${x.payee}|${x.person ?? ""}|${x.handle ?? ""}`.toLowerCase();
    bySig.set(sig, [...(bySig.get(sig) ?? []), x]);
  }
  const fresh: Cluster[] = [...bySig.values()].map((xs) => ({ paymentIds: xs.map((x) => x.emailId), evidence: [], confidence: "high" }));
  const clusters = v.clusters.filter((c) => !c.paymentIds.some((id) => ids.has(id))).concat(fresh);
  return logged({ ...v, clusters, merges: { ...v.merges, [providerKey(p)]: "split" } }, "stayed", `You split ${p.name} into ${fresh.length} separate cards. Recorded as a wrong merge.`);
}

const confirmMerge = (v: Vault, p: Provider) => logged({ ...v, merges: { ...v.merges, [providerKey(p)]: "confirmed" } }, "stayed", `You confirmed ${p.name} is one person.`);

const vouchFor = (v: Vault, p: Provider, a: Audience, again = false) =>
  logged(
    { ...v, vouches: { ...v.vouches, [providerKey(p)]: a } },
    "left",
    again
      ? `Vouch for ${p.name} now shared with ${AUDIENCE_LABEL[a].toLowerCase()}.`
      : `Vouch for ${p.name} (${WORK_LABEL[p.workType].toLowerCase()}, ${p.visits} visits) shared with ${AUDIENCE_LABEL[a].toLowerCase()}. Amounts and receipts stayed in your vault.`,
  );

function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}

function AudiencePicker({ value, onChange, name }: { value: Audience; onChange: (a: Audience) => void; name: string }) {
  return (
    <fieldset className="inline-flex flex-wrap gap-1 rounded-full bg-paper p-1 text-sm ring-1 ring-rule">
      <legend className="sr-only">Who sees this vouch</legend>
      {AUDIENCES.map((a) => (
        <label key={a} className={`cursor-pointer rounded-full px-3 py-1 transition-colors ${value === a ? "bg-card font-semibold text-ink shadow-sm ring-1 ring-rule" : "text-muted hover:text-ink"}`}>
          <input type="radio" name={name} value={a} checked={value === a} onChange={() => onChange(a)} className="sr-only" />
          {AUDIENCE_LABEL[a]}
        </label>
      ))}
    </fieldset>
  );
}

function RegularRow({ p, v, setVault, open, onToggle }: { p: Provider; v: Vault; setVault: (v: Vault) => void; open: boolean; onToggle: () => void }) {
  const key = providerKey(p);
  const vouched = v.vouches[key];
  const [choice, setChoice] = useState<Audience>(vouched ?? "fof");
  const merged = p.aliases.length > 1 && !p.cash;
  const verdict = v.merges[key];

  return (
    <li className={open ? "bg-paper/50" : ""}>
      <div className="flex items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 text-left sm:gap-4">
          <span className={`heading grid size-11 shrink-0 place-items-center rounded-full text-sm font-bold ${vouched ? "bg-keep text-white" : "bg-card text-ink ring-2 ring-ink"}`}>{initials(p.name)}</span>
          <span className="min-w-0 flex-1">
            <span className="heading block truncate text-lg font-bold">{p.name}</span>
            <span className="block truncate text-sm text-muted">
              {WORK_LABEL[p.workType]}, {p.cadence}
              {p.usualDay ? `, usually ${p.usualDay}` : ""}
              {p.cash ? " (cash)" : ""}
            </span>
          </span>
          <span className="hidden items-center gap-3 md:flex">
            <Tally count={p.visits} className="h-5 text-ink" />
            <span className="tabular w-[4.5rem] text-right text-sm text-ink-2">{p.visits} visits</span>
          </span>
        </button>
        {vouched ? (
          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-keep-tint px-2.5 py-1 text-xs font-semibold text-keep-deep sm:inline-flex">
            <CheckIcon className="size-3.5" /> Vouched
          </span>
        ) : (
          <Btn size="sm" variant="keep" className="shrink-0" onClick={() => setVault(vouchFor(v, p, choice))}>
            Vouch
          </Btn>
        )}
        <button type="button" onClick={onToggle} aria-label={open ? `Hide ${p.name}` : `Show ${p.name}`} className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-paper">
          <Chevron open={open} />
        </button>
      </div>

      {open && (
        <div className="row-in grid gap-5 px-4 pb-5 sm:grid-cols-2 sm:px-5 sm:pl-[4.75rem]">
          <div>
            <p className="text-xs font-semibold text-muted">Your history</p>
            {p.cash ? (
              <p className="mt-1 text-[0.95rem] text-ink-2">You pay {first(p)} in cash, about {p.visits} times a year. Added by hand, so it doesn&apos;t count toward the email-only number.</p>
            ) : (
              <>
                <p className="mt-1 text-[0.95rem] text-ink-2">
                  Rebooked <strong className="text-ink">{p.visits} times</strong> since {monthYear(p.first)}, last on {shortDate(p.last)}.
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                  <LockIcon className="size-3.5" /> {money(p.total)} in all. Only you see amounts.
                </p>
              </>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-muted">{vouched ? "Who sees your vouch" : "Vouch, and choose who sees it"}</p>
            <div className="mt-1.5">
              <AudiencePicker
                name={`aud-${key}`}
                value={vouched ?? choice}
                onChange={(a) => {
                  setChoice(a);
                  if (vouched && a !== vouched) setVault(vouchFor(v, p, a, true));
                }}
              />
            </div>
            <div className="mt-2 text-sm">
              {vouched ? (
                <button
                  type="button"
                  className="text-ink-2 underline decoration-rule-2 underline-offset-4 hover:text-ink"
                  onClick={() => {
                    const rest = { ...v.vouches };
                    delete rest[key];
                    setVault(logged({ ...v, vouches: rest }, "removed", `Vouch for ${p.name} taken back. It no longer reaches anyone.`));
                  }}
                >
                  Take the vouch back
                </button>
              ) : (
                <span className="text-muted">Says only that you keep rebooking {first(p)}, and how often.</span>
              )}
            </div>
          </div>

          {merged && (
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold text-muted">Found under {p.aliases.length} names</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {p.aliases.map((a) => (
                  <span key={a} className="rounded bg-slip px-2 py-0.5 font-mono text-xs ring-1 ring-rule">
                    {a}
                  </span>
                ))}
              </div>
              <ul className="mt-2 space-y-1 text-sm text-ink-2">
                {p.evidence.map((e) => (
                  <li key={e} className="flex gap-2">
                    <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-keep" />
                    {e}
                  </li>
                ))}
              </ul>
              {verdict ? (
                <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-keep-deep">
                  <CheckIcon /> You confirmed this is one person.
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <Btn size="sm" variant="secondary" onClick={() => setVault(confirmMerge(v, p))}>
                    Yes, one person
                  </Btn>
                  <Btn size="sm" variant="quiet" onClick={() => setVault(split(v, p))}>
                    No, split them
                  </Btn>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function CashForm({ v, setVault, onDone }: { v: Vault; setVault: (v: Vault) => void; onDone: () => void }) {
  const [name, setName] = useState("");
  const [work, setWork] = useState<WorkType>("sitter");
  const [often, setOften] = useState(26);
  return (
    <form
      className="row-in flex flex-wrap items-end gap-3 px-4 pb-5 sm:px-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        const now = new Date().toISOString();
        const p: Provider = {
          id: `cash-${Date.now()}`,
          name: name.trim(),
          aliases: [],
          workType: work,
          paymentIds: [],
          visits: often,
          total: 0,
          first: now,
          last: now,
          cadence: often >= 40 ? "about every week" : often >= 20 ? "about every 2 weeks" : "about monthly",
          evidence: [],
          confidence: "high",
          cash: true,
        };
        setVault(logged({ ...v, cash: [...v.cash, p] }, "stayed", `You added ${p.name} as someone you pay in cash. Counted apart from email-found regulars.`));
        setName("");
        onDone();
      }}
    >
      <p className="w-full text-sm text-ink-2">Cash leaves no receipt. Add them so you can vouch; they never count toward the email-only number.</p>
      <label className="text-sm">
        <span className="mb-1 block font-medium">Name</span>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Kayla Moore" className="w-44 rounded-lg border border-rule-2 bg-card px-3 py-2" />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium">What they do</span>
        <select value={work} onChange={(e) => setWork(e.target.value as WorkType)} className="rounded-lg border border-rule-2 bg-card px-3 py-2">
          {(["sitter", "nanny", "cleaner", "tutor", "dog walker", "handyman", "lawn care", "music teacher", "other"] as WorkType[]).map((w) => (
            <option key={w} value={w}>
              {WORK_LABEL[w]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium">How often</span>
        <select value={often} onChange={(e) => setOften(Number(e.target.value))} className="rounded-lg border border-rule-2 bg-card px-3 py-2">
          <option value={50}>Every week</option>
          <option value={26}>Every 2 weeks</option>
          <option value={12}>Monthly</option>
          <option value={4}>A few times a year</option>
        </select>
      </label>
      <Btn type="submit" size="sm" disabled={!name.trim()}>
        Add
      </Btn>
      <Btn size="sm" variant="quiet" onClick={onDone}>
        Cancel
      </Btn>
    </form>
  );
}

function Metric({ label, value, target, ok }: { label: string; value: string; target: string; ok: boolean | null }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div>
        <p className="text-sm text-ink">{label}</p>
        <p className={`text-xs ${ok === null ? "text-muted" : ok ? "text-keep-deep" : "text-hold"}`}>Target {target}</p>
      </div>
      <p className={`display tabular text-2xl font-bold ${ok === false ? "text-hold" : ""}`}>{value}</p>
    </div>
  );
}

const LOG_TONE = { left: "bg-keep", removed: "bg-ink", ai: "bg-ai", stayed: "bg-rule-2" };
const LOG_LABEL = { left: "Left your vault", removed: "Taken back", ai: "AI step", stayed: "Stayed with you" };

type Tab = "regulars" | "once" | "held" | "friends";

export default function Results({ vault: v, setVault, onReset }: { vault: Vault; setVault: (v: Vault) => void; onReset: () => void }) {
  const providers = useMemo(() => providersOf(v), [v]);
  const s = useMemo(() => summarize(providers), [providers]);
  const [tab, setTab] = useState<Tab>("regulars");
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const fromEmail = s.regulars.filter((p) => !p.cash);
  const vouchedCount = fromEmail.filter((p) => v.vouches[providerKey(p)]).length;
  const verdicts = Object.values(v.merges);
  const confirmed = verdicts.filter((x) => x === "confirmed").length;
  const shared = Object.keys(v.vouches).length;

  // What still needs the member: merges the scan wasn't sure about, and regulars not vouched yet.
  const toCheck = fromEmail.filter((p) => p.aliases.length > 1 && p.confidence !== "high" && !v.merges[providerKey(p)]);
  const unvouched = s.regulars.filter((p) => !v.vouches[providerKey(p)]);

  const tabs: { id: Tab; label: string; list: Provider[]; note: string }[] = [
    { id: "regulars", label: "Regulars", list: s.regulars, note: "Paid at least twice. Nothing is shared until you vouch." },
    { id: "once", label: "Paid once", list: s.once, note: "Not a regular yet. Book them again and they move up." },
    { id: "held", label: "Held back", list: s.heldBack, note: "Therapists, doctors and dentists are found but never shared at launch. Health data needs its own consent." },
    { id: "friends", label: "Friends", list: s.personal, note: "Paying back a friend for pizza isn't hiring help. Never shown as a regular." },
  ];
  const current = tabs.find((t) => t.id === tab)!;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-6">
        {(toCheck.length > 0 || unvouched.length > 0) && (
          <section className="rounded-2xl bg-card ring-1 ring-rule" aria-label="Needs you">
            <div className="flex items-baseline justify-between gap-3 px-5 pt-5">
              <h2 className="heading text-xl font-bold">Needs you</h2>
              <p className="text-sm text-muted">
                {toCheck.length > 0 && `${toCheck.length} ${toCheck.length === 1 ? "merge" : "merges"} to check`}
                {toCheck.length > 0 && unvouched.length > 0 && ", "}
                {unvouched.length > 0 && `${unvouched.length} to vouch`}
              </p>
            </div>
            {toCheck[0] && (
              <div key={providerKey(toCheck[0])} className="row-in px-5 pt-4 pb-5">
                <p className="text-sm font-semibold text-ink">
                  Is this one person?{toCheck.length > 1 && <span className="font-normal text-muted"> 1 of {toCheck.length}</span>}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {toCheck[0].aliases.map((al) => (
                    <span key={al} className="rounded bg-slip px-2 py-0.5 font-mono text-xs ring-1 ring-rule">
                      {al}
                    </span>
                  ))}
                  <span aria-hidden className="px-1 text-muted">
                    =
                  </span>
                  <strong className="heading text-lg">{toCheck[0].name}</strong>
                </div>
                {toCheck[0].evidence[0] && <p className="mt-1.5 text-sm text-ink-2">{toCheck[0].evidence[0]}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Btn size="sm" variant="secondary" onClick={() => setVault(confirmMerge(v, toCheck[0]))}>
                    Yes, one person
                  </Btn>
                  <Btn size="sm" variant="quiet" onClick={() => setVault(split(v, toCheck[0]))}>
                    No, split them
                  </Btn>
                </div>
              </div>
            )}
            {unvouched.length > 0 && (
              <div className={`flex flex-col items-start gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${toCheck.length ? "border-t border-rule" : ""}`}>
                <p className="min-w-0 flex-1 text-[0.95rem] text-ink-2">
                  {unvouched.length === 1 ? (
                    <>
                      <strong className="text-ink">{unvouched[0].name}</strong> isn&apos;t vouched yet.
                    </>
                  ) : (
                    <>
                      <strong className="text-ink">{unvouched.map(first).slice(0, 3).join(", ")}</strong>
                      {unvouched.length > 3 ? ` and ${unvouched.length - 3} more` : ""} aren&apos;t vouched yet.
                    </>
                  )}{" "}
                  Vouches are how other parents find good help.
                </p>
                <Btn
                  size="sm"
                  variant="keep"
                  onClick={() => {
                    let next = v;
                    for (const p of unvouched) next = vouchFor(next, p, "fof");
                    setVault(next);
                  }}
                >
                  {unvouched.length === 1 ? `Vouch for ${first(unvouched[0])}` : `Vouch for all ${unvouched.length}`}
                </Btn>
              </div>
            )}
          </section>
        )}

        <section className="overflow-hidden rounded-2xl bg-card ring-1 ring-rule">
          <div role="tablist" aria-label="People you've paid" className="flex gap-1 overflow-x-auto border-b border-rule px-3 pt-3 [scrollbar-width:none]">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 pb-2.5 text-sm font-semibold transition-colors ${tab === t.id ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}
              >
                {t.label}
                <span className={`tabular rounded-full px-1.5 text-xs ${tab === t.id ? "bg-ink text-white" : "bg-paper text-muted"}`}>{t.list.length}</span>
              </button>
            ))}
          </div>
          <p className="px-5 pt-3 pb-1 text-sm text-muted">{current.note}</p>

          {tab === "regulars" ? (
            <>
              {s.regulars.length ? (
                <ul className="divide-y divide-rule">
                  {s.regulars.map((p) => (
                    <RegularRow key={providerKey(p)} p={p} v={v} setVault={setVault} open={open === providerKey(p)} onToggle={() => setOpen((o) => (o === providerKey(p) ? null : providerKey(p)))} />
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-4 text-ink-2">Email didn&apos;t show anyone you&apos;ve paid twice yet. New receipts are read as they arrive.</p>
              )}
              <div className="border-t border-rule">
                {adding ? (
                  <div className="pt-4">
                    <CashForm v={v} setVault={setVault} onDone={() => setAdding(false)} />
                  </div>
                ) : (
                  <button type="button" onClick={() => setAdding(true)} className="flex w-full items-center gap-3 px-5 py-3.5 text-left text-sm font-semibold text-ink-2 hover:bg-paper/60 hover:text-ink">
                    <span aria-hidden className="grid size-11 place-items-center rounded-full border-2 border-dashed border-rule-2 text-lg text-muted">
                      +
                    </span>
                    Add someone you pay in cash
                  </button>
                )}
              </div>
            </>
          ) : current.list.length ? (
            <ul className="divide-y divide-rule">
              {current.list.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{tab === "held" ? WORK_LABEL[p.workType] : p.name}</span>
                    <span className="block text-sm text-muted">{tab === "held" ? "Name kept private, never shared" : p.cadence}</span>
                  </span>
                  <span className="tabular text-sm text-ink-2">
                    {p.visits} {p.visits === 1 ? "payment" : "payments"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-4 text-ink-2">No one here.</p>
          )}
        </section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <section>
          {s.regulars.length > 0 ? <Wrapped regulars={s.regulars} /> : <p className="rounded-2xl bg-card p-5 text-sm text-ink-2 ring-1 ring-rule">Your year card appears once you have a regular.</p>}
        </section>

        <section className="rounded-2xl bg-card p-5 ring-1 ring-rule">
          <h2 className="heading text-lg font-bold">Your POC numbers</h2>
          <div className="mt-1 divide-y divide-rule">
            <Metric label="Found from email alone" value={String(fromEmail.length)} target="5 or more" ok={fromEmail.length >= 5} />
            <Metric label="Vouched" value={`${vouchedCount}/${fromEmail.length}`} target="half or more" ok={fromEmail.length ? vouchedCount / fromEmail.length >= 0.5 : null} />
            <Metric label="Merges confirmed right" value={verdicts.length ? `${confirmed}/${verdicts.length}` : "–"} target="90% or more" ok={verdicts.length ? confirmed / verdicts.length >= 0.9 : null} />
          </div>
        </section>

        <section className="rounded-2xl bg-card p-5 ring-1 ring-rule">
          <h2 className="heading text-lg font-bold">Your vault</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-keep-tint p-3">
              <p className="display tabular text-3xl font-bold text-keep-deep">{shared}</p>
              <p className="text-xs text-keep-deep">vouches shared</p>
            </div>
            <div className="rounded-xl bg-paper p-3">
              <p className="display tabular text-3xl font-bold">{v.payments.length}</p>
              <p className="text-xs text-muted">payment records kept here</p>
            </div>
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            Read by <ByLabel by={v.readBy} note={v.readNote} /> merged by <ByLabel by={v.mergeBy} note={v.mergeNote} />
          </p>
          <p className="mt-2 text-xs text-muted">Raw email is never stored. Payment records stay in this browser; only vouches leave.</p>

          <button type="button" onClick={() => setShowLog((x) => !x)} aria-expanded={showLog} className="mt-4 flex w-full items-center justify-between border-t border-rule pt-3 text-sm font-semibold">
            Every step, newest first ({v.log.length})
            <Chevron open={showLog} />
          </button>
          {showLog && (
            <ol className="row-in mt-3 max-h-80 space-y-3 overflow-y-auto pr-1">
              {v.log.map((l, i) => (
                <li key={`${l.at}-${i}`} className="flex gap-2.5 text-xs">
                  <span className={`mt-1 size-2 shrink-0 rounded-full ${LOG_TONE[l.kind]}`} aria-hidden />
                  <span>
                    <span className="font-semibold text-ink">{LOG_LABEL[l.kind]}</span>{" "}
                    <time className="tabular text-muted">{new Date(l.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</time>
                    <span className="block text-ink-2">{l.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
          <button
            type="button"
            className="mt-4 text-xs text-muted underline decoration-rule-2 underline-offset-4 hover:text-flag"
            onClick={() => {
              if (confirm("Delete your vault? This removes every payment record and takes back every vouch.")) onReset();
            }}
          >
            Delete my vault
          </button>
        </section>
      </aside>
    </div>
  );
}
