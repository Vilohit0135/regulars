// Shared building blocks.
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import type { By } from "@/lib/types";

type Variant = "primary" | "secondary" | "keep" | "quiet" | "light";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-white border border-ink hover:bg-navy-2",
  secondary: "bg-card text-ink border border-rule-2 hover:border-ink",
  keep: "bg-keep text-white border border-keep hover:bg-keep-deep",
  quiet: "text-ink underline underline-offset-4 decoration-rule-2 hover:decoration-ink px-0! py-0! rounded-none! border-0",
  light: "bg-white text-ink border border-white hover:bg-keep-tint",
};

export function buttonClass(variant: Variant = "primary", size: "md" | "sm" = "md") {
  return [
    "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap",
    size === "md" ? "px-5 py-2.5 text-[0.95rem]" : "px-3.5 py-1.5 text-sm",
    VARIANTS[variant],
  ].join(" ");
}

export function Btn({ variant = "primary", size = "md", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "md" | "sm" }) {
  return <button type="button" className={`${buttonClass(variant, size)} ${className}`} {...props} />;
}

export function ButtonLink({ variant = "primary", size = "md", className = "", ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: "md" | "sm" }) {
  return <Link className={`${buttonClass(variant, size)} ${className}`} {...props} />;
}

/** Says who produced an AI-shaped result: Claude, or the built-in rules (with why). */
export function ByLabel({ by, note }: { by: By; note?: string }) {
  return (
    <span
      title={note}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${by === "claude" ? "bg-ai-tint text-ai" : "bg-card text-ink-2 ring-1 ring-rule-2"}`}
    >
      {by === "claude" ? <SparkIcon /> : <CogIcon />}
      {by === "claude" ? "Claude" : "Built-in rules"}
    </span>
  );
}

export function SparkIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className} fill="currentColor">
      <path d="M8 0.8 9.6 6.4 15.2 8 9.6 9.6 8 15.2 6.4 9.6 0.8 8 6.4 6.4Z" />
    </svg>
  );
}

export function CogIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="8" cy="8" r="2.4" />
      <path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" strokeLinecap="round" />
    </svg>
  );
}

export function CheckIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8.5 6.5 12 13 4.5" />
    </svg>
  );
}

export function LockIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

export function Pill({ tone = "plain", children }: { tone?: "plain" | "keep" | "ai" | "hold" | "skip" | "flag"; children: ReactNode }) {
  const t = {
    plain: "bg-card text-ink-2 ring-1 ring-rule",
    keep: "bg-keep-tint text-keep-deep",
    ai: "bg-ai-tint text-ai",
    hold: "bg-hold-tint text-hold",
    skip: "bg-paper text-muted ring-1 ring-rule",
    flag: "bg-flag-tint text-flag",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${t}`}>{children}</span>;
}

/**
 * Tally marks: the brand's way of counting rebookings. Four strokes and a slash per five.
 * Slight, fixed wobble so it reads as written, not typeset.
 */
export function Tally({ count, max = 40, draw = false, className = "h-6 text-ink" }: { count: number; max?: number; draw?: boolean; className?: string }) {
  const n = Math.min(count, max);
  const groups = Math.ceil(n / 5);
  const w = groups * 26;
  const wob = (i: number) => ((i * 37) % 7) / 7 - 0.5;
  const lines: { x1: number; y1: number; x2: number; y2: number; len: number }[] = [];
  for (let g = 0; g < groups; g++) {
    const inGroup = Math.min(5, n - g * 5);
    for (let s = 0; s < Math.min(4, inGroup); s++) {
      const x = g * 26 + 3 + s * 5 + wob(g * 5 + s);
      lines.push({ x1: x, y1: 3 + wob(s + g) * 1.5, x2: x + wob(s * 3 + g) * 1.2, y2: 21, len: 20 });
    }
    if (inGroup === 5) lines.push({ x1: g * 26 + 0.5, y1: 17 + wob(g), x2: g * 26 + 21.5, y2: 6 + wob(g + 2), len: 24 });
  }
  return (
    <svg
      role="img"
      aria-label={`${count} ${count === 1 ? "visit" : "visits"}`}
      viewBox={`0 0 ${Math.max(w, 1)} 24`}
      className={`${className} ${draw ? "tally-draw" : ""}`}
      style={{ width: "auto", aspectRatio: `${Math.max(w, 1)} / 24` }}
    >
      {lines.map((l, i) => (
        <line
          key={i}
          {...l}
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          style={draw ? ({ "--len": l.len, animationDelay: `${i * 45}ms` } as React.CSSProperties) : undefined}
        />
      ))}
      {count > max && (
        <text x={w + 2} y="18" fontSize="13" fill="currentColor">
          +
        </text>
      )}
    </svg>
  );
}

/** The wordmark: a tally of five and the name. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Tally count={5} className="h-5 text-keep" />
      <span className="heading text-[1.35rem] font-bold">Regulars</span>
    </span>
  );
}

export const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
export const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
