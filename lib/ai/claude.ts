// Server-only. The one place Regulars talks to Claude.
// The key comes from the environment (.env.local): ANTHROPIC_API_KEY, or an `ant auth login` profile with REGULARS_USE_CLAUDE=1.
// Every AI step has a built-in fallback. If Claude is off, the key is rejected, the call times out or Claude declines,
// the rules run instead and the result says so. Claude reads and labels; plain code counts and decides what is shared.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type * as z from "zod/v4";
import type { Produced } from "../types.ts";

export const MODEL = process.env.REGULARS_MODEL || "claude-opus-5-5";

export interface AiStatus {
  on: boolean;
  model: string;
  /** Plain words for the status pill. */
  reason: string;
}

export function aiStatus(): AiStatus {
  if ((process.env.REGULARS_AI ?? "").toLowerCase() === "off") {
    return { on: false, model: MODEL, reason: "Claude is turned off (REGULARS_AI=off). Built-in rules are reading the receipts." };
  }
  if (process.env.ANTHROPIC_API_KEY) return { on: true, model: MODEL, reason: "Claude is on, using the API key in .env.local." };
  if (process.env.ANTHROPIC_AUTH_TOKEN) return { on: true, model: MODEL, reason: "Claude is on, using ANTHROPIC_AUTH_TOKEN." };
  if (process.env.REGULARS_USE_CLAUDE === "1") return { on: true, model: MODEL, reason: "Claude is on, using your `ant auth login` profile." };
  return { on: false, model: MODEL, reason: "No ANTHROPIC_API_KEY in .env.local. Built-in rules are reading the receipts." };
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  client ??= new Anthropic({ timeout: 120_000, maxRetries: 1 });
  return client;
}

/** Plain words for why Claude couldn't do a step. */
function whyFailed(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "The API key in .env.local was rejected.";
  if (e instanceof Anthropic.PermissionDeniedError) return "The API key doesn't have access to this model.";
  if (e instanceof Anthropic.RateLimitError) return "Claude is rate-limited right now.";
  if (e instanceof Anthropic.APIConnectionTimeoutError) return "Claude took too long to answer.";
  if (e instanceof Anthropic.APIConnectionError) return "Couldn't reach Claude from this machine.";
  if (e instanceof Anthropic.APIError) return `Claude returned an error (${e.status ?? "unknown"}).`;
  if (e instanceof Error) return e.message;
  return "Claude couldn't do this step.";
}

/** Run a step with Claude, falling back to the built-in rules. No screen ever dead-ends on a missing key. */
export async function withFallback<T>(claude: () => Promise<T>, rules: () => T | Promise<T>): Promise<Produced<T>> {
  const status = aiStatus();
  if (!status.on) return { value: await rules(), by: "rules", note: status.reason };
  try {
    return { value: await claude(), by: "claude" };
  } catch (e) {
    console.warn("[regulars] Claude step fell back to built-in rules:", whyFailed(e));
    return { value: await rules(), by: "rules", note: `${whyFailed(e)} Built-in rules did this step instead.` };
  }
}

/** Ask Claude for JSON that matches a zod schema. Throws on refusal, truncation or a parse failure, so withFallback can take over. */
export async function askJson<S extends z.ZodType>(opts: { schema: S; system: string; text: string; effort?: "low" | "medium" | "high" }): Promise<z.infer<S>> {
  const res = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: opts.system,
    messages: [{ role: "user", content: [{ type: "text", text: opts.text }] }],
    output_config: { format: betaZodOutputFormat(opts.schema), effort: opts.effort ?? "medium" },
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined this request.");
  if (res.stop_reason === "max_tokens") throw new Error("Claude's answer was cut off.");
  if (!res.parsed_output) throw new Error("Claude's answer couldn't be read.");
  return res.parsed_output as z.infer<S>;
}
