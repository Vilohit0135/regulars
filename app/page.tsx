import Link from "next/link";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import MergeHero from "@/components/landing/MergeHero";
import { ButtonLink, LockIcon, Tally } from "@/components/ui";
import { inboxFor } from "@/lib/inbox/personas";
import { scanRules } from "@/lib/scan/engine";

// Real numbers: the landing page scans Sam's sample inbox with the built-in rules when it builds.
function samFunnel() {
  const r = scanRules(inboxFor("sam"));
  return [
    { n: r.scanned, label: "emails in a year of Sam's inbox", note: "Most are school notices, newsletters and shopping." },
    { n: r.candidates.length, label: "match the payment search", note: "Only these are ever read. The rest never leave Gmail." },
    { n: r.payments.length, label: "are payments to a person", note: "Company receipts and friends paying back are set aside." },
    { n: r.summary.regulars.length, label: "regulars", note: "People Sam paid at least twice, each merged from every name they appear under." },
  ];
}

const STEPS = [
  { title: "Join with Gmail", body: "Connecting your email is part of signing up. It's read-only, and a payment search runs inside Gmail, so only receipts are fetched. New ones are read as they arrive." },
  { title: "AI finds your regulars", body: "It reads each receipt, works out that “SQ *MARIA G”, Maria Gomez and @maria-g are one person, and keeps anyone you've paid twice." },
  { title: "Vouch with one tap", body: "“You've rebooked Maria 14 times since March.” Tap to vouch, and choose who sees it: friends, friends of friends, or your circles." },
  { title: "Ask on the map", body: "“A sitter for Friday nights, great with toddlers.” Watch the families who rehire someone light up around you, then see why the best one fits you, and their number." },
];

const CONTRAST: [string, string, string][] = [
  ["Who it comes from", "Strangers", "Friends, friends of friends, your school's parents"],
  ["What it costs to fake", "One prompt to an AI", "Months of real payments to a real person"],
  ["Effort to give one", "Someone has to write it", "None: it comes from receipts you already have"],
  ["How it ages", "Stays up forever", "Fades when people stop rebooking"],
];

export default function Home() {
  const funnel = samFunnel();
  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-6 pb-16 lg:grid-cols-[1.05fr_1fr] lg:pt-12">
          <div>
            <h1 className="display text-[3.1rem] font-bold sm:text-[4.4rem]">
              Reviews can be faked by AI. Going back can&apos;t.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-2">
              Regulars finds the sitters, cleaners, tutors and dog walkers you keep paying, straight from your email receipts. Vouch for them with one tap, and ask your circle for help that comes from who your neighbours actually rehire.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/join">Sign up and find your regulars</ButtonLink>
              <ButtonLink href="/find" variant="secondary">
                Search the map
              </ButtonLink>
            </div>
            <p className="mt-5 text-sm text-muted">Proof of concept · Gmail only · up to 100 invited testers</p>
          </div>
          <MergeHero />
        </section>

        <section id="how" className="border-y border-rule bg-card">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="heading max-w-2xl text-3xl font-bold sm:text-4xl">Nobody types a review. Every vouch comes from paying someone again.</h2>
            <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => (
                <li key={s.title} className="border-t-2 border-ink pt-4">
                  <p className="tabular text-sm font-semibold text-muted">Step {i + 1}</p>
                  <h3 className="heading mt-1 text-xl font-bold">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink-2">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="heading text-3xl font-bold sm:text-4xl">What the AI reads, and what it never sees</h2>
              <p className="mt-4 leading-relaxed text-ink-2">
                These are the real numbers from scanning one sample household&apos;s year of email. Each step narrows what goes further. Only the last line can ever reach another person, and only after a tap.
              </p>
              <Link href="/join" className="mt-5 inline-block font-medium underline decoration-rule-2 underline-offset-4 hover:decoration-ink">
                Watch this scan run
              </Link>
            </div>
            <ol className="space-y-3">
              {funnel.map((f, i) => (
                <li
                  key={f.label}
                  className={`flex items-baseline gap-5 rounded-xl px-5 py-4 ${i === funnel.length - 1 ? "bg-keep text-white" : "bg-card ring-1 ring-rule"}`}
                  style={{ marginLeft: `${i * 6}%` }}
                >
                  <span className="display tabular w-20 shrink-0 text-right text-4xl font-bold">{f.n}</span>
                  <span>
                    <span className="block font-semibold">{f.label}</span>
                    <span className={`block text-sm ${i === funnel.length - 1 ? "text-white/85" : "text-muted"}`}>{f.note}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-navy text-navy-ink">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="heading max-w-2xl text-3xl font-bold sm:text-4xl">Why a rebooking beats a review</h2>
            <p className="mt-4 max-w-2xl leading-relaxed text-navy-muted">
              Zest did it for restaurants. Nobody has done it for the people you let into your home, often alone with your kids.
            </p>
            <div className="mt-10 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left">
                <thead>
                  <tr className="border-b border-navy-2 text-sm text-navy-muted">
                    <th className="py-3 pr-4 font-medium"></th>
                    <th className="py-3 pr-4 font-medium">A written review</th>
                    <th className="py-3 font-medium text-white">A rebooking on Regulars</th>
                  </tr>
                </thead>
                <tbody>
                  {CONTRAST.map(([k, a, b]) => (
                    <tr key={k} className="border-b border-navy-2 align-top">
                      <td className="py-4 pr-4 text-sm text-navy-muted">{k}</td>
                      <td className="py-4 pr-4 text-navy-muted line-through decoration-navy-muted/40">{a}</td>
                      <td className="py-4 font-medium text-white">{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-2">
          <div>
            <h2 className="heading text-3xl font-bold sm:text-4xl">Nothing leaves your vault until you tap</h2>
            <p className="mt-4 leading-relaxed text-ink-2">
              Your receipts are read privately. Raw email is never stored: only the payment details are kept, in a vault that belongs to you. A vouch you tap is the only thing that ever reaches the network, and a log shows you every one.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              ["Friends only by default", "Each vouch starts visible to friends. You choose to widen it."],
              ["No addresses, ever", "Distance is worked out from rough areas, never a home address."],
              ["Health stays private", "Therapists, doctors and dentists are found but held back at launch."],
              ["Delete everything", "One tap removes your vault and every vouch you made."],
            ].map(([t, b]) => (
              <li key={t} className="rounded-xl bg-card p-4 ring-1 ring-rule">
                <p className="flex items-center gap-2 font-semibold">
                  <LockIcon className="size-4 text-keep" /> {t}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-2">{b}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-rule">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-14">
            <div className="flex items-center gap-5">
              <Tally count={23} className="h-9 text-keep" />
              <p className="heading max-w-md text-2xl font-bold">The POC proves one number: how many regulars email alone finds per person.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/join">Sign up</ButtonLink>
              <ButtonLink href="/pitch" variant="secondary">
                Read the pitch
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
