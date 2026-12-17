import Link from "next/link";
import { Logo } from "@/components/ui";

export default function SiteFooter() {
  return (
    <footer className="no-print mt-auto border-t border-rule">
      <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-6 px-5 py-8 text-sm text-muted">
        <div className="max-w-sm space-y-2">
          <Logo className="text-ink" />
          <p>A proof of concept. Sample inboxes and the school circle are made up. Real Gmail is read-only, limited to invited testers, and nothing is stored on a server.</p>
        </div>
        <nav className="flex gap-5">
          <Link href="/join" className="hover:text-ink">Sign up</Link>
          <Link href="/find" className="hover:text-ink">Find help</Link>
          <Link href="/profile" className="hover:text-ink">My regulars</Link>
          <Link href="/pitch" className="hover:text-ink">Pitch</Link>
        </nav>
      </div>
    </footer>
  );
}
