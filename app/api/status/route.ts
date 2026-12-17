import { cookies } from "next/headers";
import { connection } from "next/server";
import { aiStatus } from "@/lib/ai/claude";
import { gmailConfigured, TOKEN_COOKIE, unseal } from "@/lib/gmail";

// Read the environment on each request, not once at build time, so editing .env.local and restarting shows the truth.
export async function GET() {
  await connection();
  const tokens = unseal((await cookies()).get(TOKEN_COOKIE)?.value);
  return Response.json({ ai: aiStatus(), gmail: { configured: gmailConfigured(), connected: !!tokens, email: tokens?.email ?? null } });
}
