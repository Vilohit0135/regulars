"use client";

import { useRef, useState } from "react";
import { Btn } from "@/components/ui";
import { WORK_LABEL, type Provider } from "@/lib/types";

/** Tally strokes as SVG line coordinates, for drawing inside the card. */
function tallyLines(count: number, x0: number, y0: number, h = 16): string[] {
  const out: string[] = [];
  const n = Math.min(count, 30);
  for (let g = 0; g < Math.ceil(n / 5); g++) {
    const inGroup = Math.min(5, n - g * 5);
    for (let s = 0; s < Math.min(4, inGroup); s++) {
      const x = x0 + g * 22 + s * 4.2;
      out.push(`M${x} ${y0}L${x + ((s % 2) - 0.5) * 0.8} ${y0 + h}`);
    }
    if (inGroup === 5) out.push(`M${x0 + g * 22 - 2} ${y0 + h - 3}L${x0 + g * 22 + 15} ${y0 + 3}`);
  }
  return out;
}

/**
 * "Your year in regulars": a card worth sharing, and a reason to scan before any friend has joined.
 * Names are off by default: a provider is a private person, so the card shows the kind of help unless the member opts in.
 */
export default function Wrapped({ regulars, year = 2026 }: { regulars: Provider[]; year?: number }) {
  const [names, setNames] = useState(false);
  const [copied, setCopied] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const top = regulars.slice(0, 5);
  const visits = regulars.reduce((s, p) => s + p.visits, 0);
  const label = (p: Provider) => (names ? `${p.name.split(" ")[0]} · ${WORK_LABEL[p.workType].toLowerCase()}` : WORK_LABEL[p.workType]);
  const longest = [...regulars].sort((a, b) => a.first.localeCompare(b.first))[0];

  const text = `${regulars.length} people I keep letting into my home this year: ${top.map((p) => `${label(p)} (${p.visits}×)`).join(", ")}. Found from receipts, not reviews.`;

  async function download() {
    const svg = svgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((b) => {
      if (!b) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = `my-regulars-${year}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, "image/png");
  }

  const font = "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif";
  return (
    <div>
      <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 450" className="w-full max-w-[22rem] rounded-2xl shadow-[0_18px_40px_-20px_rgb(26_33_64/0.55)]" role="img" aria-label={text}>
        <rect width="360" height="450" rx="18" fill="#1a2140" />
        <text x="28" y="44" fill="#a9b1cf" fontFamily={font} fontSize="13">
          {year} · my regulars
        </text>
        <text x="26" y="118" fill="#ffffff" fontFamily={font} fontSize="76" fontWeight="700" letterSpacing="-2">
          {regulars.length}
        </text>
        <text x="28" y="146" fill="#eef1fa" fontFamily={font} fontSize="17" fontWeight="600">
          people I keep letting into my home
        </text>
        {top.map((p, i) => {
          const y = 186 + i * 44;
          return (
            <g key={p.id}>
              <text x="28" y={y} fill="#eef1fa" fontFamily={font} fontSize="14" fontWeight="600">
                {label(p)}
              </text>
              <path d={tallyLines(p.visits, 30, y + 8).join("")} stroke="#5fd3a0" strokeWidth="1.9" strokeLinecap="round" fill="none" />
              <text x="332" y={y + 20} fill="#a9b1cf" fontFamily={font} fontSize="13" textAnchor="end">
                {p.visits}×
              </text>
            </g>
          );
        })}
        <line x1="28" x2="332" y1="408" y2="408" stroke="#263058" />
        <text x="28" y="430" fill="#a9b1cf" fontFamily={font} fontSize="12">
          {visits} visits{longest ? ` · longest since ${new Date(longest.first).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}` : ""} · receipts, not reviews
        </text>
      </svg>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Btn size="sm" onClick={download}>
          Download card
        </Btn>
        <Btn
          size="sm"
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard?.writeText(text).catch(() => undefined);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? "Copied" : "Copy as text"}
        </Btn>
        <label className="inline-flex items-center gap-2 text-sm text-ink-2">
          <input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} className="size-4 accent-[var(--keep)]" />
          Show first names
        </label>
      </div>
      <p className="mt-2 max-w-[22rem] text-xs text-muted">Names are off unless you turn them on. A sitter is a private person, and this card can travel beyond your network.</p>
    </div>
  );
}
