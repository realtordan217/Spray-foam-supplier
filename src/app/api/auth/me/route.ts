import { publicContractor, readSessionUser } from "@/lib/auth";
import { FREE_LIMIT } from "@/lib/calc";
import { json } from "@/lib/http";
import { effectiveProStatus, hasProAccess } from "@/lib/pro";
import { canPreviewPro } from "@/lib/pro-access";
import { usageCountForUser, usageLabel } from "@/lib/usage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await readSessionUser(request);
  if (!user) return json({ ok: false, user: null });
  const used = await usageCountForUser(user.id);
  const proActive = hasProAccess(user);
  const proStatus = effectiveProStatus(user);
  const remaining = proActive ? null : Math.max(0, FREE_LIMIT - used);
  const paywalled = !proActive && used >= FREE_LIMIT;
  return json({
    ok: true,
    user: publicContractor(user),
    used,
    remaining,
    paywalled,
    proActive,
    proStatus,
    canPreviewPro: canPreviewPro(user),
    label: proActive
      ? "Pro access active"
      : paywalled
        ? "Free calculations used"
        : `${remaining} of ${FREE_LIMIT} Free Uses Left`,
    nextLabel: usageLabel(Math.min(used + 1, FREE_LIMIT)),
  });
}
