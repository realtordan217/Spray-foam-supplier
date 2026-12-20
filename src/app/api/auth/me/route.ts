import { publicContractor, readSessionUser } from "@/lib/auth";
import { FREE_LIMIT } from "@/lib/calc";
import { json } from "@/lib/http";
import { usageCountForUser, usageLabel } from "@/lib/usage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await readSessionUser(request);
  if (!user) return json({ ok: false, user: null });
  const used = await usageCountForUser(user.id);
  const remaining = Math.max(0, FREE_LIMIT - used);
  return json({
    ok: true,
    user: publicContractor(user),
    used,
    remaining,
    paywalled: used >= FREE_LIMIT,
    label: used >= FREE_LIMIT ? "Free calculations used" : `${remaining} of ${FREE_LIMIT} Free Uses Left`,
    nextLabel: usageLabel(Math.min(used + 1, FREE_LIMIT)),
  });
}
