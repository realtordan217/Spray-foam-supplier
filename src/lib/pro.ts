export type ProPlan = "free" | "monthly" | "annual";
export type ProStatus = "free" | "active" | "paused";

export type ProAccount = {
  pro_plan: string | null;
  pro_status: string | null;
  pro_paid_through: string | Date | null;
};

function isoDate(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function effectiveProStatus(account: ProAccount, today = todayIso()): ProStatus {
  const paidThrough = isoDate(account.pro_paid_through);
  if (account.pro_status === "paused") return "paused";
  if (account.pro_status === "active" && paidThrough) {
    if (today > addDays(paidThrough, 3)) return "paused";
    return "active";
  }
  return "free";
}

export function hasProAccess(account: ProAccount, today = todayIso()): boolean {
  return effectiveProStatus(account, today) === "active";
}

export function extendPaidThrough(current: string | Date | null | undefined, plan: "monthly" | "annual", today = todayIso()): string {
  const currentIso = isoDate(current);
  const start = currentIso && currentIso > today ? currentIso : today;
  return addDays(start, plan === "annual" ? 365 : 30);
}
