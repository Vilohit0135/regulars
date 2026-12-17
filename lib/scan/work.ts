// Guessing the kind of help from words in a memo, line item or trading name. Used by the built-in rules.
import type { WorkType } from "../types.ts";

const WORDS: [WorkType, RegExp][] = [
  // Short words carry \b on both sides: "Amount:" in a bank footer must not read as "mount a TV".
  ["health", /therap|counsel|pediatric|dentist|dental|clinic|otr\/l|\blcsw\b|psych|session with dr|simplepractice/i],
  ["personal", /🍕|🍷|🎂|dinner|brunch|\bdrinks\b|\bwine\b|concert|\btix\b|tickets|\bgift\b|\bbday\b|birthday|\bsplit\b|carpool|fantasy|costco|\brent\b/i],
  ["nanny", /nanny/i],
  ["sitter", /sitting|sitter|babysit|date night|🌙/i],
  ["cleaner", /clean|\bmaid\b|sparkle/i],
  ["tutor", /tutor|sat prep|\bmath\b|reading|\bchem|spanish/i],
  ["music teacher", /piano|violin|guitar|\bmusic\b|🎹/i],
  ["dog walker", /\bdogs?\b|\bwalks?\b|walking|drop-in|🐶|\brover\b/i],
  ["lawn care", /\blawn|\bmow|\byard\b|\bleaf\b|garden|edging/i],
  ["handyman", /handyman|plumb|\bdrain\b|faucet|disposal|\bmount\b|shelves|drywall|\bfan\b|\bgates?\b|\bdoor\b|\bbunk\b|repair|\bfix\b/i],
];

/** Texts are read in the order given (memo first, email body last), so a footer like "Rate your sitter" can't outvote "Dog walking". */
export function guessWork(...texts: (string | undefined)[]): WorkType | undefined {
  for (const t of texts) {
    if (!t) continue;
    for (const [w, re] of WORDS) if (re.test(t)) return w;
  }
  return undefined;
}
