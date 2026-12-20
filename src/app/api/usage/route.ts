import { FREE_LIMIT } from "@/lib/calc";
import { json, readJson, sameOriginOk } from "@/lib/http";
import { isEmail, normalizeEmail, normalizePhone } from "@/lib/normalize";
import { usageCount, usageLabel } from "@/lib/usage";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginOk(request)) return json({ error: "Request blocked." }, 403);
  const body = await readJson(request);
  if (!body) return json({ error: "Invalid request." }, 400);
  const email = typeof body.email === "string" ? body.email : "";
  const phone = typeof body.phone === "string" ? body.phone : "";
  const phoneNorm = normalizePhone(phone);
  if (!isEmail(email.trim()) || !phoneNorm) {
    return json({ error: "Enter email and phone to check free calculations." }, 400);
  }
  try {
    const used = await usageCount(normalizeEmail(email), phoneNorm);
    const paywalled = used >= FREE_LIMIT;
    const nextUse = Math.min(used + 1, FREE_LIMIT);
    return json({
      used,
      remaining: Math.max(0, FREE_LIMIT - used),
      nextUse,
      paywalled,
      label: paywalled ? "Free calculations used" : usageLabel(nextUse),
    });
  } catch (error) {
    console.error("usage check failed", error instanceof Error ? error.message : "unknown");
    return json({
      used: 0,
      remaining: FREE_LIMIT,
      nextUse: 1,
      paywalled: false,
      label: usageLabel(1),
    });
  }
}
