import { readSessionUser } from "@/lib/auth";
import { FREE_LIMIT } from "@/lib/calc";
import { json, sameOriginOk } from "@/lib/http";
import { effectiveProStatus, hasProAccess } from "@/lib/pro";
import { remainingUsesLabel, usageCountForUser, usageLabel } from "@/lib/usage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return usageResponse(request);
}

export async function POST(request: Request) {
  if (!sameOriginOk(request)) return json({ error: "Request blocked." }, 403);
  return usageResponse(request);
}

async function usageResponse(request: Request) {
  const user = await readSessionUser(request);
  if (!user) return json({ error: "Sign in to check free calculations." }, 401);
  try {
    const used = await usageCountForUser(user.id);
    const proActive = hasProAccess(user);
    const paywalled = !proActive && used >= FREE_LIMIT;
    const nextUse = Math.min(used + 1, FREE_LIMIT);
    return json({
      used,
      remaining: proActive ? null : Math.max(0, FREE_LIMIT - used),
      nextUse,
      paywalled,
      proActive,
      proStatus: effectiveProStatus(user),
      label: proActive ? "Pro access active" : paywalled ? "Free calculations used" : remainingUsesLabel(used),
      nextLabel: paywalled ? "Free calculations used" : usageLabel(nextUse),
    });
  } catch (error) {
    console.error("usage check failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not check remaining free calculations." }, 500);
  }
}
