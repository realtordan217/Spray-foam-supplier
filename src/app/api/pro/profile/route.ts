import { readSessionUser } from "@/lib/auth";
import { json, MAX_PROFILE_JSON_BYTES, readJson, sameOriginOk } from "@/lib/http";
import { canUseProFeatures } from "@/lib/pro-access";
import { defaultProfile, parseProfileInput } from "@/lib/pro-profile";
import { loadProfile, saveProfile } from "@/lib/pro-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await readSessionUser(request);
  if (!user) return json({ error: "Sign in to open Pro Setup." }, 401);
  if (!canUseProFeatures(user, request)) return json({ error: "Pro Setup is included with Pro.", paywalled: true }, 402);
  const profile = await loadProfile(user.id, {
    companyName: user.company_name,
    phone: user.phone,
    email: user.email,
  });
  return json({ ok: true, profile });
}

export async function PUT(request: Request) {
  if (!sameOriginOk(request)) return json({ error: "Request blocked." }, 403);
  const user = await readSessionUser(request);
  if (!user) return json({ error: "Sign in to save Pro Setup." }, 401);
  const body = await readJson(request, MAX_PROFILE_JSON_BYTES);
  if (!body) return json({ error: "Invalid request." }, 400);
  if (!canUseProFeatures(user, request, body)) return json({ error: "Pro Setup is included with Pro.", paywalled: true }, 402);
  const current = await loadProfile(user.id, {
    companyName: user.company_name,
    phone: user.phone,
    email: user.email,
  });
  const next = parseProfileInput(body, current.companyName ? current : defaultProfile({
    companyName: user.company_name,
    phone: user.phone,
    email: user.email,
  }));
  next.logoId = current.logoId;
  await saveProfile(user.id, next);
  return json({ ok: true, profile: next });
}
