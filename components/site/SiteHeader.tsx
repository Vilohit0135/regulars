import Link from "next/link";
import { Logo } from "@/components/ui";

const NAV = [
  { href: "/find", label: "Find help" },
  { href: "/profile", label: "My regulars" },
  { href: "/pitch", label: "Pitch" },
];

export default function SiteHeader({ current, dark = false }: { current?: string; dark?: boolean }) {
  return (
    <header className={`no-print ${dark ? "bg-navy text-navy-ink" : ""}`}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Link href="/" aria-label="Regulars home" className="rounded-md">
          <Logo />
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-[0.95rem]">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={current === n.href ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 transition-colors ${
                current === n.href ? (dark ? "bg-white text-ink" : "bg-ink text-white") : dark ? "text-navy-ink hover:bg-navy-2" : "text-ink-2 hover:bg-card"
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
