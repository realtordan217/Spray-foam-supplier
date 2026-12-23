import { hasProAccess } from "./pro";
import { accountCanPreview, previewRequested } from "./pro-store";
import type { Contractor } from "./auth";

export function canPreviewPro(user: Contractor): boolean {
  return accountCanPreview(user.email_norm || user.email);
}

export function canUseProFeatures(user: Contractor, request: Request, body?: Record<string, unknown> | null): boolean {
  if (hasProAccess(user)) return true;
  return canPreviewPro(user) && previewRequested(request, body);
}
