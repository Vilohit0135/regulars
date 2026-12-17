"use client";

import { useEffect, useState } from "react";
import { CheckIcon, Tally } from "@/components/ui";

const SLIPS = [
  { head: "CHASE · CARD ALERT", who: "SQ *MARIA G", amount: "$120.00", foot: "MAR 06 · 7:42 PM", at: "left-[0%] top-[2%] -rotate-6" },
  { head: "VENMO", who: "You paid Maria Gomez", amount: "$110.00", foot: "“Friday sitting 🌙”", at: "left-[38%] top-[12%] rotate-3 sm:left-[50%]" },
  { head: "VENMO · REQUEST", who: "@maria-g requested", amount: "$125.00", foot: "“date night”", at: "left-[14%] top-[46%] rotate-[-2deg]" },
];

/** How long the finished, vouched card stays up before the receipts come back and it plays again. */
const HOLD_MS = 4200;
const STEPS: [number, number][] = [
  [1, 1100],
  [2, 1900],
  [3, 2300],
  [4, 3500],
];

/**
 * The page's one orchestrated moment, on a loop: three receipts for one sitter, written three ways, slide together and
 * become a single regular, the visits tally up, and the parent vouches with one tap.
 */
export default function MergeHero() {
  const [phase, setPhase] = useState(0);
  const [run, setRun] = useState(0);

  useEffect(() => {
    // With reduced motion, jump straight to the finished card.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => setPhase(4), 0);
      return () => clearTimeout(t);
    }
    const t = STEPS.map(([p, ms]) => setTimeout(() => setPhase(p), ms));
    // Start over after a pause, but not while the tab is hidden (it picks up when the visitor comes back).
    const again = () => {
      if (document.hidden) {
        document.addEventListener("visibilitychange", again, { once: true });
        return;
      }
      setPhase(0);
      setRun((r) => r + 1);
    };
    t.push(setTimeout(again, STEPS[STEPS.length - 1][1] + HOLD_MS));
    return () => {
      t.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", again);
    };
  }, [run]);

  return (
    <div className="relative">
      <div className="relative h-[25rem] sm:h-[27rem]" aria-label="Three receipts for Maria, written three different ways, merge into one regular" role="img">
        {SLIPS.map((s, i) => (
          <div
            key={s.head}
            className={`slip absolute w-[13.5rem] sm:w-[15.5rem] rounded-t-md px-4 pt-3 text-[0.78rem] leading-snug text-ink shadow-[0_1px_0_var(--rule-2),0_10px_24px_-12px_rgb(26_33_64/0.35)] transition-all duration-700 ease-[cubic-bezier(.2,.8,.2,1)] ${
              phase === 0 ? s.at : "left-[22%] top-[14%] rotate-0"
            } ${phase >= 2 ? "scale-90 opacity-0" : "opacity-100"}`}
            style={{ transitionDelay: phase === 1 ? `${i * 90}ms` : "0ms", zIndex: 3 - i }}
          >
            <p className="text-[0.68rem] tracking-wide text-muted">{s.head}</p>
            <p className="mt-1.5 font-semibold">{s.who}</p>
            <p className="mt-0.5 text-lg font-semibold tabular">{s.amount}</p>
            <p className="mt-1 text-muted">{s.foot}</p>
          </div>
        ))}

        <div
          className={`absolute inset-x-0 top-[8%] mx-auto w-full max-w-[22rem] rounded-2xl border border-rule bg-card p-5 shadow-[0_18px_40px_-18px_rgb(26_33_64/0.45)] transition-all duration-500 ${
            phase >= 2 ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="heading text-2xl font-bold">Maria Gomez</p>
              <p className="text-sm text-muted">Babysitter · usually Fridays</p>
            </div>
            <span className="rounded-full bg-keep-tint px-2.5 py-0.5 text-xs font-semibold text-keep-deep">Regular</span>
          </div>
          <div className="mt-4 min-h-7">{phase >= 3 && <Tally count={14} draw className="h-7 text-ink" />}</div>
          <p className="mt-2 text-[0.95rem] text-ink-2">
            You&apos;ve rebooked Maria <strong className="text-ink">14 times</strong> since March.
          </p>
          <ul className="mt-3 space-y-1 text-xs text-muted">
            <li>Same Venmo handle, @maria-g, on both payments</li>
            <li>“SQ *MARIA G” fits Maria Gomez and no one else you pay</li>
          </ul>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-rule pt-4">
            <span className="text-xs text-muted">{phase >= 4 ? "Shared with your friends only" : "Private until you tap"}</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-300 ${
                phase >= 4 ? "bg-keep text-white" : "bg-ink text-white"
              }`}
            >
              {phase >= 4 ? (
                <>
                  <CheckIcon /> Vouched
                </>
              ) : (
                "Vouch for Maria"
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
