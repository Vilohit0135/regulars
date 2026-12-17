"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useStatus } from "@/components/site/StatusPill";
import { ButtonLink, ByLabel, Logo, Btn } from "@/components/ui";
import { CIRCLE, loadAccount, makeDemoAccount, type Account } from "@/components/account";
import { providersOf } from "@/components/profile/Results";
import { loadVault } from "@/components/profile/vault";
import { FAMILIES, PROVIDERS, VOUCHES } from "@/lib/circle/data";
import { rank, type AskFilters, type Match } from "@/lib/circle/rank";
import type { By, Produced, Provider } from "@/lib/types";
import FinderMap, { type FinderMapHandle, type Padding } from "./FinderMap";
import MatchCard from "./MatchCard";
import { detailsFor, filterChips, initials, planFor, refine } from "./model";

const PRESETS = [
  "A sitter for Friday nights, great with toddlers",
  "Piano teacher for my 8-year-old, Saturday mornings",
  "Someone to clean every other week, close by",
  "SAT tutor for my teen, Tuesday evenings",
  "A dog walker on weekday mornings",
];
const FOLLOW_UPS = ["Closer to home", "Weekends instead", "Mornings instead"];

interface Turn {
  id: number;
  q: string;
  status: "reading" | "searching" | "done" | "error";
  phase: string;
  filters?: AskFilters;
  by?: By;
  note?: string;
  matches?: Match[];
  error?: string;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchAsk(q: string): Promise<Produced<AskFilters>> {
  const res = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: q }) });
  const j = (await res.json().catch(() => ({}))) as Produced<AskFilters> & { error?: string };
  if (!res.ok) throw new Error(j.error ?? "The question didn't go through.");
  return j;
}

// Viewport size, for keeping the map's focus clear of the chat and the card.
const subscribe = (cb: () => void) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};
const useViewport = () => {
  const s = useSyncExternalStore(
    subscribe,
    () => `${window.innerWidth}x${window.innerHeight}`,
    () => "1280x800",
  );
  const [w, h] = s.split("x").map(Number);
  return { w, h, desktop: w >= 1024 };
};

function SendIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
    </svg>
  );
}

function Radar() {
  return (
    <span aria-hidden className="relative inline-grid size-5 place-items-center">
      <span className="absolute inset-0 animate-ping rounded-full bg-keep/40" />
      <span className="size-2.5 rounded-full bg-keep" />
    </span>
  );
}

export default function FinderApp() {
  const [status] = useStatus();
  const mapRef = useRef<FinderMapHandle>(null);
  const [loaded, setLoaded] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [mine, setMine] = useState<Provider[]>([]);
  const [hasVault, setHasVault] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const turnId = useRef(0);
  const { h, desktop } = useViewport();

  useEffect(() => {
    const a = loadAccount();
    const v = loadVault();
    // Restoring the account and vault from localStorage on mount.
    /* eslint-disable react-hooks/set-state-in-effect */
    setAccount(a);
    setHasVault(!!v);
    if (v) setMine(providersOf(v));
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const latest = turns[turns.length - 1];
  const done = [...turns].reverse().find((t) => t.status === "done");
  const matches = useMemo(() => done?.matches ?? [], [done]);
  const busy = latest ? latest.status === "reading" || latest.status === "searching" : false;
  const sel = matches.find((m) => m.provider.id === selected) ?? null;
  const showCard = cardOpen && !!sel && !!done?.filters;

  const padding: Padding = useMemo(() => {
    if (desktop) return { top: 90, left: 40, right: showCard ? 480 : 40, bottom: 230 };
    return { top: 80, left: 24, right: 24, bottom: showCard ? Math.round(h * 0.68) : 250 };
  }, [desktop, showCard, h]);

  const update = (id: number, patch: Partial<Turn>) => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const ask = useCallback(
    async (q: string) => {
      const question = q.trim();
      if (question.length < 2 || busy) return;
      const id = ++turnId.current;
      const prev = [...turns].reverse().find((t) => t.status === "done")?.filters;
      setText("");
      setCardOpen(false);
      setTurns((ts) => [...ts.slice(-1), { id, q: question, status: "reading", phase: "Reading your question" }]);
      mapRef.current?.scan(prev?.radius ?? 5);
      try {
        const [j] = await Promise.all([fetchAsk(question), wait(700)]);
        const filters = refine(prev, j.value, question);
        const found = rank(filters).slice(0, 6);
        update(id, { status: "searching", filters, by: j.by, note: j.note, phase: "Searching your circle" });
        await mapRef.current?.search(planFor(found, filters.radius), (phase) => update(id, { phase }));
        update(id, { status: "done", matches: found });
        if (found.length) {
          setSelected(found[0].provider.id);
          setCardOpen(true);
        }
      } catch (e) {
        update(id, { status: "error", error: e instanceof Error ? e.message : "The search stopped." });
      }
    },
    [busy, turns],
  );

  const pick = useCallback((id: string) => {
    setSelected(id);
    setCardOpen(true);
    mapRef.current?.focus(id);
  }, []);

  const suggestions = done ? (done.matches?.length ? [...FOLLOW_UPS, ...PRESETS.filter((p) => p !== done.q)] : ["Search wider", ...PRESETS.filter((p) => p !== done.q)]) : PRESETS;
  const firstName = account?.name.split(" ")[0] ?? "there";

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#1b2140] text-ink">
      <FinderMap ref={mapRef} padding={padding} onSelect={pick} onReady={() => setMapReady(true)} />

      {/* Top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <Link href="/" aria-label="Regulars home" className="glass rounded-full px-3.5 py-2">
            <Logo />
          </Link>
          <span className="glass hidden rounded-full px-3.5 py-2 text-sm font-semibold sm:inline-block">{CIRCLE}</span>
        </div>
        {account && (
          <Link href="/profile" className="glass pointer-events-auto flex items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-sm font-semibold">
            <span className="grid size-8 place-items-center rounded-full bg-ink text-xs text-white">{initials(account.name)}</span>
            My regulars
          </Link>
        )}
      </div>

      {/* Legend */}
      {desktop && account && (
        <div className="glass pointer-events-none absolute top-20 left-4 w-56 rounded-2xl p-3.5 text-xs text-ink-2">
          <p className="font-semibold text-ink">Who rehires them</p>
          <ul className="mt-2 space-y-1.5">
            {[
              ["#34d399", "Your friends"],
              ["#a7f3d0", "Friends of friends"],
              ["#c7cdf0", "Other Lincoln parents"],
            ].map(([c, l]) => (
              <li key={l} className="flex items-center gap-2">
                <span className="size-2.5 rounded-full ring-1 ring-ink/30" style={{ background: c }} />
                {l}
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-muted">Dots are rough areas, never addresses.</p>
        </div>
      )}

      {/* Match card: right panel on desktop, bottom sheet on phones */}
      {showCard && sel && done?.filters && (
        <div key={sel.provider.id} className="sheet-in absolute inset-x-2 bottom-2 z-20 bg-white shadow-[0_24px_60px_-20px_rgb(11_18_48/0.7)] flex max-h-[70dvh] flex-col overflow-hidden rounded-3xl lg:inset-x-auto lg:top-4 lg:right-4 lg:bottom-4 lg:max-h-none lg:w-[440px]">
          <MatchCard
            m={sel}
            d={detailsFor(sel, mine)}
            rank={matches.indexOf(sel)}
            filters={done.filters}
            others={matches.filter((m) => m !== sel)}
            onPick={pick}
            onClose={() => {
              setCardOpen(false);
              mapRef.current?.overview();
            }}
          />
        </div>
      )}

      {/* Conversation, suggestions and the chat bar, floating over the map */}
      {account && !(showCard && !desktop) && (
        <div className={`pointer-events-none absolute inset-x-0 bottom-7 z-10 flex justify-center px-3 sm:bottom-8 ${showCard ? "lg:pr-[470px]" : ""}`}>
          <div className="pointer-events-auto w-full max-w-2xl space-y-2.5">
            {!latest ? (
              <div className="glass row-in rounded-3xl px-5 py-4">
                <p className="heading text-xl font-bold">Hi {firstName}. What do you need help with?</p>
                <p className="mt-1 text-[0.95rem] text-ink-2">
                  Ask the way you&apos;d ask a friend. Regulars looks at who {FAMILIES.length} Lincoln families keep rehiring ({VOUCHES.length} vouches for {PROVIDERS.length} people) and shows the best fit for you.
                </p>
                {!hasVault && (
                  <p className="mt-2 text-sm text-hold">
                    Your inbox isn&apos;t connected yet, so your own regulars don&apos;t count.{" "}
                    <Link href="/join" className="font-semibold underline">
                      Connect it
                    </Link>
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {turns.length > 1 && (
                  <p className="flex justify-end">
                    <span className="max-w-[85%] truncate rounded-full bg-ink/60 px-3 py-1 text-sm text-white/85 backdrop-blur">Earlier: {turns[turns.length - 2].q}</span>
                  </p>
                )}
                <div className="flex justify-end">
                  <p className="row-in max-w-[85%] rounded-3xl rounded-br-md bg-ink px-4 py-2.5 text-[0.95rem] text-white shadow-lg">{latest.q}</p>
                </div>
                <Reply turn={latest} onOpen={() => sel && pick(sel.provider.id)} cardOpen={showCard} onPick={pick} />
              </div>
            )}

            <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none]">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busy || !mapReady}
                  onClick={() => ask(s)}
                  className="glass shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap text-ink hover:bg-white disabled:opacity-60"
                >
                  {s}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(text);
              }}
              className="glass flex items-center gap-2 rounded-full p-1.5 pl-5"
            >
              <label htmlFor="ask" className="sr-only">
                Ask your circle
              </label>
              <input
                id="ask"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={done ? "Refine it, or ask for something else" : "A sitter for Saturday nights near school"}
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-muted"
              />
              <button
                type="submit"
                disabled={busy || text.trim().length < 2 || !mapReady}
                aria-label="Ask"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-keep text-white transition-colors hover:bg-keep-deep disabled:bg-rule-2"
              >
                {busy ? <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <SendIcon />}
              </button>
            </form>
            <p className="hidden px-3 text-center text-xs text-white/75 sm:block">{status ? (status.ai.on ? "Claude reads your question. Ranking is plain code, never paid." : "Built-in rules read your question. Ranking is plain code, never paid.") : " "}</p>
          </div>
        </div>
      )}

      {loaded && !account && (
        <Gate
          onDemo={() => {
            setAccount(makeDemoAccount());
            const v = loadVault();
            setHasVault(!!v);
            if (v) setMine(providersOf(v));
          }}
        />
      )}
    </div>
  );
}

function Reply({ turn, onOpen, cardOpen, onPick }: { turn: Turn; onOpen: () => void; cardOpen: boolean; onPick: (id: string) => void }) {
  if (turn.status === "error") return <div className="glass rounded-3xl rounded-bl-md px-5 py-3.5 text-flag">The search stopped: {turn.error}</div>;
  const chips = turn.filters ? filterChips(turn.filters) : [];
  if (turn.status !== "done")
    return (
      <div className="glass row-in rounded-3xl rounded-bl-md px-5 py-3.5" aria-live="polite">
        <p className="flex items-center gap-2.5 font-semibold">
          <Radar /> <span key={turn.phase} className="row-in">{turn.phase}…</span>
        </p>
        {chips.length > 0 && <Chips chips={chips} by={turn.by} note={turn.note} />}
      </div>
    );
  const ms = turn.matches ?? [];
  const best = ms[0];
  return (
    <div className="glass row-in rounded-3xl rounded-bl-md px-5 py-4" aria-live="polite">
      {best ? (
        <>
          <p className="text-[1.05rem] leading-snug">
            <strong className="heading text-lg">{best.provider.name}</strong> fits you best.{" "}
            {ms.length > 1 ? `${ms.length} people within ${turn.filters!.radius} mi that Lincoln families keep rehiring.` : "The only match within the radius."}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {ms.slice(0, 4).map((m, i) => (
              <button key={m.provider.id} type="button" onClick={() => onPick(m.provider.id)} className={`rounded-full px-3 py-1 text-sm font-semibold ${i === 0 ? "bg-keep text-white" : "bg-paper text-ink ring-1 ring-rule hover:ring-ink"}`}>
                {m.provider.name.split(" ")[0]}
              </button>
            ))}
            {!cardOpen && (
              <Btn size="sm" variant="secondary" onClick={onOpen} className="ml-auto">
                Open card
              </Btn>
            )}
          </div>
        </>
      ) : (
        <p className="text-[1.05rem] leading-snug">No one Lincoln families rehire for that within {turn.filters?.radius} mi. Try searching wider, or ask for something a little different.</p>
      )}
      {chips.length > 0 && <Chips chips={chips} by={turn.by} note={turn.note} />}
      {turn.filters?.unmet.length ? <p className="mt-2 text-sm text-hold">Receipts can&apos;t show {turn.filters.unmet.join(", ")}, so that&apos;s left to you to ask.</p> : null}
    </div>
  );
}

function Chips({ chips, by, note }: { chips: string[]; by?: By; note?: string }) {
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
      {by && <ByLabel by={by} note={note} />}
      {chips.map((c) => (
        <span key={c} className="rounded-full bg-paper px-2.5 py-0.5 text-ink-2 ring-1 ring-rule">
          {c}
        </span>
      ))}
    </div>
  );
}

function Gate({ onDemo }: { onDemo: () => void }) {
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-gradient-to-t from-[#0b1230]/80 via-[#0b1230]/40 to-transparent p-4">
      <div className="glass sheet-in w-full max-w-md rounded-3xl p-6">
        <h1 className="display text-4xl font-bold">Find help your circle keeps rehiring</h1>
        <p className="mt-3 text-ink-2">
          Searches run on vouches from {CIRCLE}: the people families pay again and again, found in their receipts. Join with your email so your regulars count too.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <ButtonLink href="/join" variant="keep">
            Sign up
          </ButtonLink>
          <Btn
            variant="secondary"
            onClick={onDemo}
          >
            Use the demo account
          </Btn>
        </div>
        <p className="mt-3 text-sm text-muted">The demo signs you in as Sam, with a sample inbox already scanned.</p>
      </div>
    </div>
  );
}
