"use client";

import { useMemo } from "react";
import { Btn, ByLabel, Pill } from "@/components/ui";
import { buildProviders, summarize } from "@/lib/scan/resolve";
import { paymentsOf } from "@/lib/scan/engine";
import { VERDICT_LABEL, WORK_LABEL } from "@/lib/types";
import type { Scan } from "./client";

const VERDICT_TONE = { payment: "keep", business: "plain", skip: "skip" } as const;

/** The scan, live: the payment search, each receipt being read, then each person's names being merged. */
export default function Replay({ scan, onDone, onRetry, doneLabel = "Next: vouch for them" }: { scan: Scan; onDone: () => void; onRetry: () => void; doneLabel?: string }) {
  const decided = Object.keys(scan.decisions).length;
  const ds = Object.values(scan.decisions);
  const counts = { payment: ds.filter((d) => d.verdict === "payment").length, business: ds.filter((d) => d.verdict === "business").length, skip: ds.filter((d) => d.verdict === "skip").length };
  const pct = scan.total ? (scan.candidates.length / scan.total) * 100 : 0;

  // The most recently decided rows first, so the list reads like a live feed.
  const order = useMemo(() => {
    const done = scan.candidates.filter((c) => scan.decisions[c.id]);
    const busy = scan.candidates.filter((c) => !scan.decisions[c.id] && scan.inFlight.has(c.id));
    return [...busy.slice(0, 6), ...done.slice().reverse()].slice(0, 80);
  }, [scan.candidates, scan.decisions, scan.inFlight]);

  const merged = useMemo(() => {
    if (!scan.clusters) return null;
    return summarize(buildProviders(paymentsOf(Object.values(scan.decisions)), scan.clusters));
  }, [scan.clusters, scan.decisions]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-card p-5 ring-1 ring-rule">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="heading text-lg font-bold">The payment search</h3>
          <p className="text-sm text-muted">{scan.source.kind === "gmail" ? "Runs inside Gmail" : "The same search, run on the sample"}</p>
        </div>
        {scan.phase === "fetching" ? (
          <p className="reading mt-3 text-ink-2">{scan.source.kind === "gmail" ? "Asking Gmail for payment emails…" : "Opening the inbox…"}</p>
        ) : (
          <>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-paper ring-1 ring-rule" aria-hidden>
              <div className="h-full rounded-full bg-ink transition-all duration-700" style={{ width: `${Math.max(2, pct)}%` }} />
            </div>
            <p className="mt-2 text-sm text-ink-2">
              <strong className="tabular text-ink">{scan.candidates.length}</strong> of <span className="tabular">{scan.total.toLocaleString()}</span> emails match. The other{" "}
              <span className="tabular">{(scan.total - scan.candidates.length).toLocaleString()}</span> are never {scan.source.kind === "gmail" ? "downloaded" : "read"}.
            </p>
          </>
        )}
      </section>

      {scan.phase !== "fetching" && (
        <section className="rounded-2xl bg-card p-5 ring-1 ring-rule">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="heading text-lg font-bold">Reading each receipt</h3>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {scan.readBy && <ByLabel by={scan.readBy} note={scan.readNote} />}
              <span className="tabular text-muted">
                {decided} of {scan.candidates.length}
              </span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <Pill tone="keep">{counts.payment} paid a person</Pill>
            <Pill>{counts.business} paid a company</Pill>
            <Pill tone="skip">{counts.skip} not a payment</Pill>
          </div>
          <ol className="mt-4 max-h-64 divide-y divide-rule overflow-y-auto rounded-xl ring-1 ring-rule" aria-live="polite">
            {order.map((e) => {
              const d = scan.decisions[e.id];
              return (
                <li key={e.id} className={`row-in grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 px-3.5 py-2 text-sm ${!d ? "reading" : ""}`}>
                  <span className="min-w-0 truncate">
                    <span className="text-muted">{e.from.replace(/<.*>/, "").trim()}</span> · <span className="text-ink">{e.subject}</span>
                  </span>
                  {d ? <Pill tone={VERDICT_TONE[d.verdict]}>{VERDICT_LABEL[d.verdict]}</Pill> : <span className="text-xs text-ai">reading…</span>}
                  {d?.payment && (
                    <span className="col-span-2 font-mono text-xs text-keep-deep">
                      → {d.payment.person ?? d.payment.payee} · ${d.payment.amount.toFixed(2)}
                      {d.payment.handle ? ` · ${d.payment.handle}` : ""}
                      {d.payment.workHint ? ` · ${WORK_LABEL[d.payment.workHint].toLowerCase()}` : ""}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {(scan.phase === "merging" || scan.phase === "done") && (
        <section className="rounded-2xl bg-card p-5 ring-1 ring-rule">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="heading text-lg font-bold">Merging each person&apos;s names</h3>
            {scan.mergeBy && <ByLabel by={scan.mergeBy} note={scan.mergeNote} />}
          </div>
          {!merged ? (
            <p className="reading mt-3 text-ink-2">Working out who is who: card cut-offs, handles, trading names…</p>
          ) : (
            <>
              <ul className="mt-4 space-y-2.5">
                {merged.regulars.map((p, i) => (
                  <li key={p.id} className="row-in flex flex-wrap items-center gap-2 text-sm" style={{ animationDelay: `${i * 120}ms` }}>
                    {p.aliases.map((a) => (
                      <span key={a} className="rounded bg-slip px-2 py-0.5 font-mono text-xs ring-1 ring-rule">
                        {a}
                      </span>
                    ))}
                    <span className="text-muted">=</span>
                    <strong className="heading text-base">{p.name}</strong>
                    <span className="text-muted">
                      · {WORK_LABEL[p.workType].toLowerCase()} · {p.visits} visits
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
                <p className="text-ink-2">
                  <strong className="text-ink">
                    {merged.regulars.length} {merged.regulars.length === 1 ? "regular" : "regulars"}
                  </strong>{" "}
                  · {merged.once.length} paid once · {merged.heldBack.length} health held back · {merged.personal.length} friends left out
                </p>
                <Btn variant="keep" onClick={onDone}>
                  {doneLabel}
                </Btn>
              </div>
            </>
          )}
        </section>
      )}

      {scan.phase === "error" && (
        <div className="rounded-2xl bg-flag-tint p-5 text-flag">
          <p className="font-semibold">The scan stopped: {scan.error}</p>
          <Btn size="sm" variant="secondary" className="mt-3" onClick={onRetry}>
            Try again
          </Btn>
        </div>
      )}
    </div>
  );
}
