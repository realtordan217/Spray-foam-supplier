import { FREE_LIMIT } from "./calc";
import { sql } from "./db";

export async function usageCount(emailNorm: string, phoneNorm: string): Promise<number> {
  const rows = await sql<{ n: number }>(
    "select count(*)::int as n from calculations where email_norm = $1 or phone_norm = $2",
    [emailNorm, phoneNorm],
  );
  return rows[0]?.n ?? 0;
}

export function usageLabel(nextUse: number): string {
  return `Free Calculation ${nextUse} of ${FREE_LIMIT}`;
}
