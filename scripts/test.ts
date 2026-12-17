// Runs the scan's test cases and the sample-inbox scoring against the real engine (built-in rules, no AI).
// Run: npm test
import { runTests } from "../lib/testcases.ts";
import { pocNumbers, score } from "../lib/metrics.ts";
import { inboxFor, PERSONAS } from "../lib/inbox/personas.ts";

let failed = 0;
for (const r of runTests()) {
  if (!r.pass) failed++;
  console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.n}. ${r.name}\n        expected: ${r.expected}\n        got:      ${r.got}`);
}

// The hand-written households: every regulars card must hold exactly one real person, and nothing private may leak.
for (const p of PERSONAS) {
  const s = score(p.id, inboxFor(p.id));
  const ok = s.mergedRight === s.found && s.healthLeaked === 0 && s.friendsLeaked === 0;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${p.name}: ${s.found} of ${s.real} regulars found by the rules, ${s.mergedRight} merged right, ${s.healthLeaked} health and ${s.friendsLeaked} friends leaked`);
}

const n = pocNumbers();
console.log(`\nSample testers: ${n.regularsPerPerson.toFixed(1)} regulars found per person (of ${n.realPerPerson.toFixed(1)} there), merge accuracy ${(n.mergeAccuracy * 100).toFixed(0)}%, emails sorted right ${(n.sortAccuracy * 100).toFixed(1)}%`);
console.log(failed ? `\n${failed} failed` : "\nAll passed");
process.exit(failed ? 1 : 0);
