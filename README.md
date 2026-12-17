# Regulars: proof of concept

Regulars recommends home help from who people actually keep rehiring, not from written reviews.
AI reads a member's email receipts, finds the sitters, cleaners, tutors, dog walkers and handymen they've paid at least twice,
merges each person's many names into one, and turns each into a private vouch they can share with one tap.

## Run it

```bash
npm install
npx next dev
```

Open http://localhost:3000. Everything except the map runs with no keys: the sample inboxes and the school circle work offline.
The map on `/find` needs a Mapbox public token: set `NEXT_PUBLIC_MAPBOX_TOKEN` in `.env.local` (see `.env.example`) and restrict it to your URLs in the Mapbox dashboard.

## Pages

| Page | What it is |
|---|---|
| `/` | Landing page. The funnel numbers come from scanning a sample inbox at build time. |
| `/join` | Sign-up. Name, then connect Gmail (read-only) or pick a sample inbox. The scan runs right there: receipts read, names merged, regulars found. Then a batch vouch (nothing pre-ticked, choose who sees it) and on to the map. |
| `/find` | The POC: a full-screen map with a chat bar. Ask in plain English; the radar sweeps your radius, families who rehire someone light up, the people they rehire drop in, vouch lines draw, and the camera flies to the best match. Its card says why they fit you, their phone number, usual days, typical rate and who rehires them. Follow-ups ("closer to home", "weekends instead") refine the last search. No account? Sign up or use the demo account. |
| `/profile` | My regulars: the inbox connection (Gmail is checked for new receipts automatically when you come back), regulars with vouch, confirm or split, cash regulars, the year card, the "what left your vault" log and this member's POC numbers. |
| `/pitch` | The pitch in 12 chapters. Its test results and sample metrics run live when the page builds. |

## How a scan works

1. **Payment search** (`lib/scan/prefilter.ts`). For Gmail it runs inside Gmail as a search query, so only receipts and payment notices are fetched.
2. **Read** (`lib/scan/ai.ts`, fallback `lib/scan/rules.ts`). Claude sorts each email into paid a person / paid a company / not a payment and pulls out payee, amount, handle, memo and kind of help.
3. **Merge** (`lib/scan/ai.ts`, fallback `lib/scan/resolve.ts`). Claude decides which payee strings are one person and says why. Plain code then counts visits, totals and cadence.
4. **Summarize**. Paid twice or more = regular. Health providers are held back; friends being paid back are left out.

Raw email is never stored. The vault (payment records, vouches, merge feedback, log) lives in the browser's localStorage.

## AI, and what happens without it

Claude (`claude-opus-5-5`) reads receipts, merges names and reads asks, with structured output and server-side refusal fallback.
If Claude is off or fails, built-in rules do each step, and every result is labelled **Claude** or **Built-in rules**.
The rules only know the formats they were written for. The sample includes Cash App receipts the rules can't read, so the difference shows in the sign-up scan.

```bash
cp .env.example .env.local
ant auth login   # then set REGULARS_USE_CLAUDE=1 in .env.local
# or set ANTHROPIC_API_KEY in .env.local
```

`REGULARS_AI=off` forces the rules even with a key. `REGULARS_MODEL` changes the model.

## Real Gmail (invited testers)

1. In Google Cloud, create an OAuth client of type "Web application".
2. Add the redirect URI `http://localhost:3000/api/gmail/callback` (or your deployed URL).
3. On the consent screen add the `gmail.readonly` scope, keep the app in **Testing**, and add each tester's address (up to 100, the POC's cap).
4. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `REGULARS_SECRET` in `.env.local` and restart.

Tokens are kept only in an encrypted, httpOnly cookie. In Testing mode Google ends sign-ins after 7 days; testers reconnect.

## Tests

```bash
npm test
```

Runs the 13 scan test cases, checks every regulars card in the three sample households holds exactly one real person,
and scores 20 generated testers. Sample data is generated from fixed seeds, so results are the same every run.
