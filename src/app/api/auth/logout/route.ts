import { clearSessionCookie } from "@/lib/auth";
import { json, sameOriginOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginOk(request)) return json({ error: "Request blocked." }, 403);
  return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
}
