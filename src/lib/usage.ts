import { FREE_LIMIT } from "./calc";
import { sql } from "./db";

export async function usageCount(emailNorm: string, phoneNorm: string): Promise<number> {
  const rows = await sql<{ n: number }>(
    "select count(*)::int as n from calculations where email_norm = $1 or phone_norm = $2",
    [emailNorm, phoneNorm],
  );
  return rows[0]?.n ?? 0;
}

export async function usageCountForUser(userId: string): Promise<number> {
  const rows = await sql<{ n: number }>("select count(*)::int as n from calculations where user_id = $1", [userId]);
  return rows[0]?.n ?? 0;
}

export function remainingUsesLabel(used: number): string {
  const remaining = Math.max(0, FREE_LIMIT - used);
  return `${remaining} of ${FREE_LIMIT} Free Uses Left`;
}

export function usageLabel(nextUse: number): string {
  return `Free Calculation ${nextUse} of ${FREE_LIMIT}`;
}
