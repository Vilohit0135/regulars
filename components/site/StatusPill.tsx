"use client";

import { useEffect, useState } from "react";
import { CogIcon, SparkIcon } from "@/components/ui";

export interface Status {
  ai: { on: boolean; model: string; reason: string };
  gmail: { configured: boolean; connected: boolean; email: string | null };
}

/** Load the server's status once: is Claude on, and is Gmail set up and connected. */
export function useStatus(): [Status | null, () => void] {
  const [s, setS] = useState<Status | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    fetch("/api/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: Status) => live && setS(j))
      .catch(
        () =>
          live &&
          setS({ ai: { on: false, model: "", reason: "Couldn't check. Built-in rules will read the receipts." }, gmail: { configured: false, connected: false, email: null } }),
      );
    return () => {
      live = false;
    };
  }, [tick]);
  return [s, () => setTick((t) => t + 1)];
}

/** Shows whether Claude is reading the receipts or the built-in rules are, and why. */
export function AiPill({ status }: { status: Status | null }) {
  if (!status) return <span className="inline-flex h-6 w-32 animate-pulse rounded-full bg-rule" aria-hidden />;
  const s = status.ai;
  return (
    <span
      title={s.reason}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${s.on ? "bg-ai-tint text-ai" : "bg-card text-ink-2 ring-1 ring-rule-2"}`}
    >
      {s.on ? <SparkIcon /> : <CogIcon />}
      {s.on ? `Claude on · ${s.model}` : "AI off · built-in rules"}
    </span>
  );
}
