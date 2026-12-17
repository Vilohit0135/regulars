import { cookies } from "next/headers";
import { revoke, TOKEN_COOKIE, unseal } from "@/lib/gmail";

/** Revoke Google's access and forget the tokens. */
export async function POST() {
  const jar = await cookies();
  const tokens = unseal(jar.get(TOKEN_COOKIE)?.value);
  if (tokens) await revoke(tokens);
  jar.delete(TOKEN_COOKIE);
  return Response.json({ ok: true });
}
