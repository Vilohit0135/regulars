"use client";

import { useState } from "react";
import { Btn, CheckIcon, Pill } from "@/components/ui";
import { CIRCLE } from "@/components/account";
import type { AskFilters, Match } from "@/lib/circle/rank";
import { DAY_NAME } from "@/lib/circle/rank";
import { WORK_LABEL } from "@/lib/types";
import { initials, whyLines, type Details } from "./model";

function PhoneIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className} fill="currentColor">
      <path d="M4.2 1.5c.4 0 .7.2.9.6l1.1 2.5c.2.4.1.8-.2 1.1l-1 1c.7 1.4 1.8 2.6 3.3 3.3l1-1c.3-.3.7-.4 1.1-.2l2.5 1.1c.4.2.6.5.6.9v2c0 .6-.5 1.1-1.1 1.1C6.6 13.9 2.1 9.4 2.1 3.6c0-.6.5-1.1 1.1-1.1Z" />
    </svg>
  );
}
function TextIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2Z" />
    </svg>
  );
}

function introText(m: Match, filters: AskFilters): { to: string | null; text: string } {
  const friend = m.voices.find((v) => v.relation === "friend");
  const work = WORK_LABEL[m.provider.work].toLowerCase();
  const when = filters.days.length ? ` for ${filters.days.map((d) => DAY_NAME[d]).join(" and ")}` : "";
  const to = friend ? friend.who.replace(" (your friend)", "") : null;
  return to
    ? { to, text: `Hi ${to.split(" ")[0]}! Regulars says you keep rebooking ${m.provider.name}. Would you mind if I reached out? We're looking for a ${work}${when}.` }
    : { to: null, text: `Hi all, has anyone in ${CIRCLE} worked with ${m.provider.name} (${work})? Would love to hear how it went${when ? `, we need someone${when}` : ""}.` };
}

export default function MatchCard({
  m,
  d,
  rank,
  filters,
  others,
  onPick,
  onClose,
}: {
  m: Match;
  d: Details;
  rank: number;
  filters: AskFilters;
  others: Match[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const p = m.provider;
  const first = p.name.split(" ")[0];
  const why = whyLines(m, d);
  const intro = introText(m, filters);
  const facts: [string, string][] = [
    ["Usually booked", d.days],
    ["Time of day", d.times],
    ["Families pay", d.rate],
    ["Distance", `${m.distance} mi from home`],
    ["Rehired by", `${d.families} ${d.families === 1 ? "family" : "families"}, ${d.visits} visits`],
    ["Rehired since", d.since],
  ];
  if (d.goodWith) facts.push(["Families with", d.goodWith]);

  return (
    <article className="flex max-h-full flex-col overflow-hidden" aria-label={`${p.name}, match ${rank + 1}`}>
      <header className="relative bg-ink px-5 pt-5 pb-6 text-white">
        <button type="button" onClick={onClose} className="absolute top-3 right-3 grid size-8 place-items-center rounded-full text-navy-muted hover:bg-white/10 hover:text-white" aria-label="Close">
          <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="m4 4 8 8M12 4l-8 8" />
          </svg>
        </button>
        <div className="flex items-center gap-4">
          <span className="heading grid size-16 shrink-0 place-items-center rounded-full bg-keep text-2xl font-bold ring-4 ring-white/15">{initials(p.name)}</span>
          <div className="min-w-0">
            <p className={`text-sm font-semibold ${rank === 0 ? "text-[#6ee7b7]" : "text-navy-muted"}`}>{rank === 0 ? "Best match for you" : `Match ${rank + 1} of ${others.length + 1}`}</p>
            <h2 className="display text-[2rem] font-bold">{p.name}</h2>
            <p className="text-navy-muted">
              {WORK_LABEL[p.work]}
              {p.what ? `, ${p.what}` : ""}
            </p>
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <section className="px-5 pt-5">
          <h3 className="heading text-lg font-bold">Why {first} is right for you</h3>
          <ul className="mt-3 space-y-2.5">
            {why.map((w, i) => (
              <li key={w} className="row-in flex gap-2.5 text-[0.95rem] leading-snug text-ink-2" style={{ animationDelay: `${120 + i * 70}ms` }}>
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-keep" />
                {w}
              </li>
            ))}
            {m.misses.map((w) => (
              <li key={w} className="flex gap-2.5 text-[0.95rem] leading-snug text-hold">
                <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-hold" />
                {w}
              </li>
            ))}
          </ul>
          {m.voices.length > 1 && (
            <p className="mt-3 text-sm text-muted">
              Also rehired by {m.voices.slice(1, 3).map((v) => v.who.replace(" (your friend)", "").replace(/^A /, "a ")).join(" and ")}
              {m.anonymous ? `, plus ${m.anonymous} more ${m.anonymous === 1 ? "family" : "families"} counted but not named` : ""}.
            </p>
          )}
        </section>

        <section className="mx-5 mt-5 rounded-2xl bg-keep-tint p-4">
          <p className="text-sm font-semibold text-keep-deep">Contact {first}</p>
          <p className="heading tabular mt-1 text-[1.7rem] font-bold text-ink">{p.phone}</p>
          <div className="mt-3 flex gap-2">
            <a href={`tel:${d.telHref}`} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-keep px-4 py-2.5 font-medium text-white hover:bg-keep-deep">
              <PhoneIcon /> Call
            </a>
            <a href={`sms:${d.telHref}`} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-keep bg-white px-4 py-2.5 font-medium text-keep-deep hover:bg-keep-tint">
              <TextIcon /> Text
            </a>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-keep-deep">
            {first} shared this number by claiming a free profile. It&apos;s a 555 demo number. People who haven&apos;t claimed one are reached through the family who rehires them.
          </p>
        </section>

        <section className="px-5 pt-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="text-[0.95rem] font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted">From the receipts of families who rehire {first}. No one&apos;s amounts are shown, only the usual range.</p>
          {filters.unmet.length > 0 && (
            <p className="mt-3 rounded-xl bg-hold-tint px-3.5 py-2.5 text-sm text-hold">
              Receipts can&apos;t show {filters.unmet.join(", ")}. Ask {first} directly{intro.to ? `, or ask ${intro.to.split(" ")[0]}` : ""}.
            </p>
          )}
        </section>

        <section className="mx-5 mt-5 rounded-2xl bg-paper p-4">
          <p className="text-sm font-semibold">{intro.to ? `Check in with ${intro.to} first` : "Ask the circle about them"}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-2">{intro.text}</p>
          <Btn
            size="sm"
            variant="secondary"
            className="mt-3"
            onClick={async () => {
              await navigator.clipboard?.writeText(intro.text).catch(() => undefined);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
          >
            {copied ? "Copied" : intro.to ? "Copy message" : "Copy post"}
          </Btn>
        </section>

        {others.length > 0 && (
          <section className="px-5 pt-5 pb-5">
            <h3 className="text-sm font-semibold text-muted">Other matches</h3>
            <ul className="mt-2 space-y-1.5">
              {others.map((o) => {
                const fams = o.voices.length + o.anonymous;
                return (
                  <li key={o.provider.id}>
                    <button type="button" onClick={() => onPick(o.provider.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-paper">
                      <span className="heading grid size-9 shrink-0 place-items-center rounded-full bg-white text-sm font-bold ring-2 ring-ink">{initials(o.provider.name)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{o.provider.name}</span>
                        <span className="block text-sm text-muted">
                          {fams} {fams === 1 ? "family rehires" : "families rehire"}, {o.distance} mi
                        </span>
                      </span>
                      {o.voices.some((v) => v.relation === "friend") && <Pill tone="keep">Friend rehires</Pill>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
