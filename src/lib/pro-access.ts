import { hasProAccess } from "./pro";
import { previewRequested } from "./pro-store";
import type { Contractor } from "./auth";

export function canUseProFeatures(user: Contractor, request: Request, body?: Record<string, unknown> | null): boolean {
  return hasProAccess(user) || previewRequested(request, body);
}
