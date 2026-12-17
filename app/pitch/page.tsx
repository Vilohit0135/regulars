import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import { ButtonLink, CheckIcon, Tally } from "@/components/ui";
import { pocNumbers } from "@/lib/metrics";
import { runTests } from "@/lib/testcases";

export const metadata: Metadata = {
  title: "Pitch",
  description: "Regulars recommends home help from who people actually keep rehiring, found by AI in their email receipts. Reviews can be faked by AI. Going back can't.",
};

const CHAPTERS = [
  { id: "problem", title: "The problem" },
  { id: "product", title: "How Regulars works" },
  { id: "different", title: "What sets it apart" },
  { id: "working", title: "Built and working" },
  { id: "why-now", title: "Why now" },
  { id: "competition", title: "Market and competition" },
  { id: "model", title: "Business model" },
  { id: "growth", title: "How it grows" },
  { id: "rules", title: "Privacy and platform rules" },
  { id: "plan", title: "The plan" },
  { id: "risks", title: "Risks" },
  { id: "questions", title: "Questions we'll be asked" },
];
const n = (id: string) => CHAPTERS.findIndex((c) => c.id === id) + 1;

function Chapter({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-rule py-12 first:border-t-0 first:pt-0">
      <p className="tabular text-sm font-semibold text-muted">Chapter {n(id)}</p>
      <h2 className="heading mt-1 text-3xl font-bold sm:text-[2.2rem]">{title}</h2>
      <div className="mt-6 space-y-5 text-[1.05rem] leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-rule bg-card">
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead className="bg-paper text-ink">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-2.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={`px-4 py-2.5 align-top ${j === 0 ? "font-medium text-ink" : "text-ink-2"}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} className="underline decoration-rule-2 underline-offset-4 hover:decoration-ink" target="_blank" rel="noreferrer">
    {children}
  </a>
);

function Stat({ value, label, note }: { value: string; label: string; note: string }) {
  return (
    <div className="rounded-xl bg-card p-4 ring-1 ring-rule">
      <p className="display tabular text-4xl font-bold text-ink">{value}</p>
      <p className="mt-1 font-semibold text-ink">{label}</p>
      <p className="mt-0.5 text-sm text-muted">{note}</p>
    </div>
  );
}

export default function PitchPage() {
  const tests = runTests();
  const passed = tests.filter((t) => t.pass).length;
  const poc = pocNumbers();
  const pct = (x: number) => `${Math.round(x * 100)}%`;

  return (
    <>
      <SiteHeader current="/pitch" />
      <main className="mx-auto grid w-full max-w-6xl gap-10 px-5 pt-6 pb-20 lg:grid-cols-[14rem_1fr]">
        <nav className="no-print lg:sticky lg:top-6 lg:self-start" aria-label="Chapters">
          <ol className="space-y-1 text-sm">
            {CHAPTERS.map((c, i) => (
              <li key={c.id}>
                <a href={`#${c.id}`} className="flex gap-2 rounded-md px-2 py-1 text-ink-2 hover:bg-card hover:text-ink">
                  <span className="tabular w-5 text-muted">{i + 1}</span>
                  {c.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="min-w-0 max-w-3xl">
          <header className="pb-12">
            <Tally count={14} className="h-8 text-keep" />
            <h1 className="display mt-5 text-[2.8rem] font-bold sm:text-6xl">Reviews can be faked by AI. Going back can&apos;t.</h1>
            <p className="mt-5 text-lg leading-relaxed text-ink-2">
              Regulars recommends home help based on who people actually keep rehiring. With permission, AI reads a member&apos;s email receipts, finds the sitters, cleaners, tutors, dog walkers and handymen they&apos;ve paid at least twice, and turns each into a private vouch they can share with one tap. Zest did it for restaurants. Nobody has done it for the people you let into your home.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href="/join">Sign up</ButtonLink>
              <ButtonLink href="/find" variant="secondary">
                Search the map
              </ButtonLink>
            </div>
          </header>

          <Chapter id="problem" title={CHAPTERS[0].title}>
            <p>Letting someone into your home, often alone with your kids, is a high-trust decision. The tools for it run on strangers&apos; reviews, and AI is making those reviews less trustworthy.</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                A review watchdog flagged about 14% of the reviews it analysed as likely fake, and found 2.3 million partly or entirely AI-generated (<A href="https://abcnews.go.com/US/wireStory/internet-rife-fake-reviews-ai-make-worse-117045186">ABC News</A>).
              </li>
              <li>
                39% of US consumers who read reviews trust them less than five years ago (CivicScience, via <A href="https://www.emarketer.com/content/fake-online-reviews-spread--do-consumers--concerns">eMarketer</A>).
              </li>
              <li>The real system is word of mouth, and it&apos;s scattered. Parents ask in group chats and on Nextdoor; answers scroll away and the same question comes back weeks later.</li>
              <li>
                The stakes are high: a full-time nanny for one child costs about $870 a week (<A href="https://www.care.com/c/wp-json/wp/v2/posts/4387">Care.com, 2026</A>).
              </li>
              <li>Every “ask your friends” app so far needed people to type recommendations, and most stalled.</li>
            </ul>
          </Chapter>

          <Chapter id="product" title={CHAPTERS[1].title}>
            <ol className="list-decimal space-y-2 pl-5">
              <li>A friend&apos;s ask or a circle link (“Lincoln Elementary parents”) brings a parent in.</li>
              <li>They connect Gmail. A payment search runs inside Gmail; only receipts and payment notices are fetched.</li>
              <li>AI reads each one, merges “SQ *MARIA G”, “You paid Maria Gomez” and @maria-g into one person, and keeps everyone paid at least twice. Nothing is shared yet.</li>
              <li>“You&apos;ve rebooked Maria 14 times since March.” One tap to vouch, choosing friends, friends of friends or circles.</li>
              <li>Members ask in plain English. Answers are ranked by how close the voucher is and how often they rebook, within a radius of home.</li>
              <li>The app suggests asking the friend for an intro. New receipts keep vouches current; someone a member stops using fades out without anyone being told.</li>
            </ol>
          </Chapter>

          <Chapter id="different" title={CHAPTERS[2].title}>
            <Table
              head={["", "Why it matters"]}
              rows={[
                ["Zero typing", "Every earlier friend-recommendation app (byUs, Prefer, WhoWeUse, Bambino, Bubble) needed someone to write a recommendation. Here, paying someone twice is the recommendation."],
                ["A signal AI can't fake", "Rehiring costs months of real payments to a real person. A generated review costs one prompt."],
                ["A network, not a chatbot", "A chatbot on your Gmail can list your own regulars. It can't see your friends' receipts, your circles, or who in your network rehires whom. The value sits in the network."],
                ["Privacy you can see", "Raw email is never stored. The vault log shows the member every single thing that left, and only tapped vouches ever do."],
                ["A year card worth sharing", "“7 people I let into my home this year” gives a parent value before any friend joins, and each share brings new members."],
              ]}
            />
          </Chapter>

          <Chapter id="working" title={CHAPTERS[3].title}>
            <p>
              The POC runs end to end today. Sign-up on <Link href="/join" className="underline decoration-rule-2 underline-offset-4">/join</Link> connects read-only Gmail (or a sample inbox), finds the member&apos;s regulars and asks for vouches before anything else. The search on{" "}
              <Link href="/find" className="underline decoration-rule-2 underline-offset-4">/find</Link> is a chat over a live map of the school circle: families who rehire someone light up, and the best match comes with why and a phone number. Regulars stay up to date on{" "}
              <Link href="/profile" className="underline decoration-rule-2 underline-offset-4">/profile</Link>. Claude (claude-opus-5-5) reads receipts, merges names and reads asks. If it&apos;s off or fails, built-in rules take over and every result says which ran.
            </p>
            <p>The numbers below are measured, not typed: this page runs the scan over 20 generated tester inboxes, with the built-in rules alone, every time it builds.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Stat value={poc.regularsPerPerson.toFixed(1)} label="Regulars found per tester" note={`Of ${poc.realPerPerson.toFixed(1)} really in each inbox (${pct(poc.regularsPerPerson / poc.realPerPerson)} found)`} />
              <Stat value={pct(poc.mergeAccuracy)} label="Cards that are exactly one person" note="All of that person's payments, and no one else's (target 90%)" />
              <Stat value={pct(poc.sortAccuracy)} label="Emails sorted right" note="Person payment, company receipt, or not a payment" />
              <Stat value={String(poc.healthLeaked + poc.friendsLeaked)} label="Health or friends leaked" note="Therapy receipts or friends paid back that reached a regulars list" />
            </div>
            <p className="text-sm text-muted">
              What the sample can&apos;t tell us: whether real parents have 5 or more email-visible regulars. The generated testers are built to vary, so their average says nothing about real households. That number is what the POC measures with real testers. The gap between found and real is the receipt formats the rules were never written for (Cash App in the sample); Claude reads those during the sign-up scan.
            </p>

            <div className="rounded-xl border border-rule bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-3">
                <p className="font-semibold text-ink">Scan test cases</p>
                <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold text-white ${passed === tests.length ? "bg-keep" : "bg-flag"}`}>
                  {passed} of {tests.length} pass
                </span>
              </div>
              <ol className="divide-y divide-rule">
                {tests.map((t) => (
                  <li key={t.n} className="grid grid-cols-[1.5rem_1fr] gap-x-3 px-4 py-3 text-sm">
                    <span className={t.pass ? "text-keep" : "text-flag"}>{t.pass ? <CheckIcon /> : "✕"}</span>
                    <div>
                      <p className="font-medium text-ink">
                        {t.n}. {t.name}
                      </p>
                      <p className="text-ink-2">{t.expected}</p>
                      <p className="font-mono text-xs text-muted">Got: {t.got}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <Table
              head={["Part", "Status in the POC"]}
              rows={[
                ["Gmail connect and payment search", "Real. Read-only scope, Testing mode, up to 100 testers. Tokens in an encrypted cookie; no server storage."],
                ["Receipt reading, name merging, ask reading", "Real. Claude with structured output, plus built-in rules as fallback."],
                ["Vault, vouches, merge feedback, POC metrics", "Real, in the tester's browser."],
                ["Sample inboxes and the Lincoln Elementary circle", "Made up, generated from a fixed seed so every run is the same."],
                ["Friends, circles, contact matching across members", "Simulated on /find with a made-up circle on a real map. Real networking comes in the MVP."],
                ["Provider phone numbers", "Demo 555 numbers. In the product a number shows only once the provider claims a profile; until then the intro goes through the family who rehires them."],
              ]}
            />
          </Chapter>

          <Chapter id="why-now" title={CHAPTERS[4].title}>
            <ul className="list-disc space-y-2 pl-5">
              <li>AI broke written reviews; a signal that can&apos;t be typed, like rehiring, becomes valuable.</li>
              <li>Today&apos;s models read invoices, merchant strings and payment notices across thousands of formats without templates. Earlier attempts such as Prefer (2017) only scanned contacts.</li>
              <li>
                Investors know the comparable: <A href="https://techcrunch.com/2026/06/10/zest-launches-a-restaurant-discovery-app-powered-by-where-people-actually-eat/">Zest</A> (June 2026) does restaurant picks from card data; <A href="https://www.cbinsights.com/company/beli">Beli</A> reportedly grew from about 200K to 1.1M monthly users.
              </li>
              <li>Big platforms are pulling location data onto the device (Google Maps Timeline, Apple Visited Places), leaving the shared trust graph open.</li>
            </ul>
          </Chapter>

          <Chapter id="competition" title={CHAPTERS[5].title}>
            <Table
              head={["Player", "What it does", "Why it doesn't cover Regulars"]}
              rows={[
                [<A key="n" href="https://techcrunch.com/2025/07/15/nextdoor-redesigns-app-with-ai-recommendations-local-news-and-real-time-emergency-alerts">Nextdoor Faves</A>, "AI answers from years of neighbour posts", "Strangers' posts, no proof anyone rehired the person"],
                [<A key="a" href="https://9to5mac.com/2025/07/14/ios-26-apple-maps-visited-places/">Apple Visited Places</A>, "Logs places you go, encrypted", "Sees places you visit, not people who come to you"],
                ["Zest, Beli", "Restaurant picks from card data or friends' rankings", "Restaurants only"],
                ["STASH, Qrew, Vouchlist", "Friends share service-provider recommendations", "Typed by hand; STASH reports about 550 users"],
                ["Care.com", "Marketplace of caregiver profiles and reviews", "Strangers' profiles, not your network"],
                ["Meta Muse", "Personal AI agent (Sept 2026)", "No receipts, no rehire signal; parents may not trust Meta with this"],
              ]}
            />
            <p className="text-sm text-muted">Market size is not yet verified. Open question: what US households spend each year on home help paid by app or card.</p>
          </Chapter>

          <Chapter id="model" title={CHAPTERS[6].title}>
            <p>Families use Regulars free. Money comes from tools that help families rebook and pay the people they already trust. Ranking can never be bought.</p>
            <Table
              head={["Stream", "Who pays", "When"]}
              rows={[
                ["Rebook and pay: scheduling, reminders and payments through a partner", "Provider, a small fee per payment", "Launch"],
                ["Provider Pro: claimed profile, availability, waitlist", "Provider, monthly", "After launch"],
                ["Family Plus: more circles, shared accounts, background checks via a partner", "Family, monthly", "Test after MVP"],
              ]}
            />
            <p>
              <strong className="text-ink">Never:</strong> paid placement, ads inside answers, or selling member data.
            </p>
          </Chapter>

          <Chapter id="growth" title={CHAPTERS[7].title}>
            <ol className="list-decimal space-y-2 pl-5">
              <li>Seed 3 to 5 school-class circles in one metro, each started by one parent sharing a circle link in the class group chat.</li>
              <li>Connecting email is part of signing up, not an optional extra. Every new member adds the people they rehire, so each join makes the map better for everyone already there.</li>
              <li>Every ask can text the asker&apos;s contacts who aren&apos;t members; their answer brings them in.</li>
              <li>Circle links spread from one group chat to the next. The year card spreads beyond them.</li>
              <li>Categories in order: sitters and tutors, then cleaners and dog walkers, then handymen. Health only after a separate consent flow.</li>
              <li>Open the next metro only once asks in the first are routinely answered from members&apos; own networks.</li>
            </ol>
          </Chapter>

          <Chapter id="rules" title={CHAPTERS[8].title}>
            <Table
              head={["Rule", "How Regulars complies"]}
              rows={[
                [<A key="g" href="https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification">Gmail restricted scopes</A>, "The POC stays under 100 testers in Testing mode. In Testing, Google ends sign-ins after 7 days, so testers reconnect weekly. The security assessment is budgeted for the MVP."],
                [<A key="l" href="https://developers.google.com/gmail/api/policy?authuser=0">Google Limited Use</A>, "Only payment-search matches are fetched; raw email is read and dropped, never stored. Only a tapped vouch leaves the vault. Sending receipt text to an AI model needs Google to confirm it fits."],
                [<A key="w" href="https://nursing.wa.gov/sites/default/files/2025-03/My-Health-My-Data-FAQ.pdf">Washington My Health My Data</A>, "Health and therapy providers are detected and held back before they can be vouched."],
                ["Caregiver screening rules", "Open question: legal review before launch."],
              ]}
            />
          </Chapter>

          <Chapter id="plan" title={CHAPTERS[9].title}>
            <Table
              head={["Phase", "What", "Gate to pass"]}
              rows={[
                ["POC, weeks 1–6", "Up to 100 testers scan Gmail; regulars, one-tap vouch, one circle", "Gate 1: 5 or more email-found regulars per person, 50% vouched, 90% merges confirmed right"],
                ["MVP", "Circles, asks, radius, switched-away signal, Outlook, security assessment", "Gate 2: 60% of asks answered from the network within an hour in seeded circles"],
                ["Launch, one metro", "Provider profiles, rebook and pay", "Gate 3: 40% of families active in week 8"],
                ["Next metros", "Repeat the school-circle seeding", "Asks routinely answered from members' own networks"],
              ]}
            />
            <p>If email finds fewer than 5 regulars per person, the network starts empty, and the plan moves to card data or stops.</p>
          </Chapter>

          <Chapter id="risks" title={CHAPTERS[10].title}>
            <Table
              head={["Risk", "Mitigation"]}
              rows={[
                ["Cash payments leave no receipt", "One-tap “add someone you pay in cash”, counted apart; the POC measures email alone"],
                ["Cold start", "No typing needed, the year card is useful alone, circles fill a school in days, asks bring in non-members"],
                ["Google refuses Gmail access", "Outlook and forwarded receipts; card data through Plaid later"],
                ["Rehiring isn't always quality", "Switched-away signal; recency weighting; faded vouches drop out"],
                ["Provider privacy", "Names shown only inside a member's network; year card hides names by default; providers can hide themselves"],
                ["One leak", "No server-side email, vault encryption, friends-only default, security assessment before scale"],
              ]}
            />
          </Chapter>

          <Chapter id="questions" title={CHAPTERS[11].title}>
            <p>The questions an investor will ask first, with our answer today and where the POC settles it.</p>
            <dl className="divide-y divide-rule rounded-xl border border-rule bg-card">
              {[
                {
                  q: "How many repeat providers does email find per person?",
                  a: `This is the go/no-go number: 5 or more on average. Every tester's sign-up scan reports it, counting email alone and leaving cash out. On sample inboxes the scan finds ${pct(poc.regularsPerPerson / poc.realPerPerson)} of the regulars that are there with the built-in rules alone, and Claude reads the formats the rules miss.`,
                  where: "Measured in the POC, weeks 1–6",
                },
                {
                  q: "Will people actually vouch, or just look?",
                  a: "The target is 50% of found regulars vouched with one tap. Vouches default to friends only and can be taken back at any time, and the vault log shows exactly what was shared. All three lower the cost of saying yes.",
                  where: "Measured in the POC: “Vouched with one tap” on every scan",
                },
                {
                  q: "Can the AI tell people apart?",
                  a: `Wrong merges break trust, so every merged card shows why its names were joined, and testers confirm or split it. Target: 90% confirmed right. The scan test cases cover the hard cases: two Marias, a shared surname, a business named after its owner. On sample data, ${pct(poc.mergeAccuracy)} of cards are exactly one person.`,
                  where: "Measured in the POC: “Merges you confirmed right”",
                },
                {
                  q: "How big does a school circle need to be?",
                  a: "Big enough that most asks are answered from members' own networks within an hour. We'll find the number by seeding 3 to 5 class circles. The Lincoln Elementary example shows what an answer looks like with 28 families.",
                  where: "MVP gate: 60% of asks answered within an hour",
                },
                {
                  q: "Why won't Apple or Nextdoor build this next year?",
                  a: "Apple sees the places you go, not the people who come to you, and keeps that data on the device. Nextdoor has strangers' posts with no proof anyone rehired the person. Regulars needs every member's receipts and the graph between them, and that graph gets denser with each receipt and member. It can't be copied from public data.",
                  where: "Re-checked at each iOS release",
                },
                {
                  q: "What if the sitter is paid in cash?",
                  a: "Members add cash regulars in one tap so they can still vouch, but these never count toward the email-only number. If email alone finds fewer than 5 regulars per person, we move to card data through Plaid, or stop.",
                  where: "Decided at gate 1",
                },
                {
                  q: "How do you make money without anyone buying rank?",
                  a: "Providers pay a small fee on rebook-and-pay payments and a monthly fee for Provider Pro. Families can pay for Family Plus. Paid placement, ads inside answers and selling data are ruled out, because any of them would end the trust the product depends on.",
                  where: "Prices tested after launch",
                },
              ].map((x) => (
                <div key={x.q} className="px-5 py-4">
                  <dt className="font-semibold text-ink">{x.q}</dt>
                  <dd className="mt-1.5 text-[0.98rem] text-ink-2">{x.a}</dd>
                  <dd className="mt-2 text-sm font-medium text-keep-deep">{x.where}</dd>
                </div>
              ))}
            </dl>
          </Chapter>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
