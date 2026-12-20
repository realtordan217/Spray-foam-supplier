import { sql } from "./db";
import { defaultProfile, parseBenchmarks, type ProProfile } from "./pro-profile";

type ProfileRow = {
  company_name: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  logo_id: string | null;
  closed_cell_rate: string | number;
  open_cell_rate: string | number;
  roofing_rate: string | number;
  sales_tax_pct: string | number;
  labor_rate: string | number;
  removal_rate: string | number;
  benchmarks: unknown;
};

function num(value: string | number | null | undefined, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function previewRequested(request: Request, body?: Record<string, unknown> | null): boolean {
  if (request.headers.get("x-pro-preview") === "1") return true;
  return body?.previewPro === true;
}

export function previewEmails(): string[] {
  return (process.env.PRO_PREVIEW_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export function accountCanPreview(emailNorm: string): boolean {
  return previewEmails().includes(emailNorm.trim().toLowerCase());
}

export async function loadProfile(userId: string, seed?: { companyName?: string | null; phone?: string; email?: string }): Promise<ProProfile> {
  const fallback = defaultProfile(seed);
  const rows = await sql<ProfileRow>(
    `select company_name, phone, email, website, logo_id, closed_cell_rate, open_cell_rate, roofing_rate,
            sales_tax_pct, labor_rate, removal_rate, benchmarks
     from contractor_profiles where user_id = $1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return fallback;
  return {
    companyName: row.company_name || fallback.companyName,
    phone: row.phone || fallback.phone,
    email: row.email || fallback.email,
    website: row.website || "",
    logoId: row.logo_id,
    closedCellRate: num(row.closed_cell_rate, fallback.closedCellRate),
    openCellRate: num(row.open_cell_rate, fallback.openCellRate),
    roofingRate: num(row.roofing_rate, fallback.roofingRate),
    salesTaxPct: num(row.sales_tax_pct, fallback.salesTaxPct),
    laborRate: num(row.labor_rate, fallback.laborRate),
    removalRate: num(row.removal_rate, fallback.removalRate),
    benchmarks: parseBenchmarks(row.benchmarks),
  };
}

export async function saveProfile(userId: string, profile: ProProfile): Promise<void> {
  await sql(
    `insert into contractor_profiles (
      user_id, company_name, phone, email, website, logo_id, closed_cell_rate, open_cell_rate, roofing_rate,
      sales_tax_pct, labor_rate, removal_rate, benchmarks, updated_at
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb, now())
    on conflict (user_id) do update set
      company_name = excluded.company_name,
      phone = excluded.phone,
      email = excluded.email,
      website = excluded.website,
      logo_id = excluded.logo_id,
      closed_cell_rate = excluded.closed_cell_rate,
      open_cell_rate = excluded.open_cell_rate,
      roofing_rate = excluded.roofing_rate,
      sales_tax_pct = excluded.sales_tax_pct,
      labor_rate = excluded.labor_rate,
      removal_rate = excluded.removal_rate,
      benchmarks = excluded.benchmarks,
      updated_at = now()`,
    [
      userId,
      profile.companyName || null,
      profile.phone || null,
      profile.email || null,
      profile.website || null,
      profile.logoId,
      profile.closedCellRate,
      profile.openCellRate,
      profile.roofingRate,
      profile.salesTaxPct,
      profile.laborRate,
      profile.removalRate,
      JSON.stringify(profile.benchmarks),
    ],
  );
}

export function asBytes(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (Buffer.isBuffer(value)) return new Uint8Array(value);
  if (typeof value === "string") return Uint8Array.from(Buffer.from(value, "binary"));
  return new Uint8Array();
}
