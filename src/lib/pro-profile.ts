export const DEFAULT_EXCLUDED_NOTE =
  "Excluded (unconditioned exterior): Front porch roof/ceiling, covered rear patio/deck roof, and exterior soffit overhangs.";

export const DEFAULT_WASTE_PCT = 7;
export const DEFAULT_SALES_TAX_PCT = 10.25;
export const DEFAULT_CLOSED_CELL_RATE = 2;
export const DEFAULT_OPEN_CELL_RATE = 0.53;
export const LOGO_DESIGN_URL = "https://legacycontentcreators.com";

export type MaterialBenchmarks = {
  cellulosePrice: number;
  celluloseBulkPrice: number;
  atticatPrice: number;
  atticatBulkPrice: number;
  battR13Price: number;
  battR13Coverage: number;
  battR21Price: number;
  battR21Coverage: number;
  woolR13Price: number;
  woolR13Coverage: number;
  woolR21Price: number;
  woolR21Coverage: number;
};

export type ProProfile = {
  companyName: string;
  phone: string;
  email: string;
  website: string;
  logoId: string | null;
  closedCellRate: number;
  openCellRate: number;
  roofingRate: number;
  salesTaxPct: number;
  laborRate: number;
  removalRate: number;
  benchmarks: MaterialBenchmarks;
};

export const DEFAULT_BENCHMARKS: MaterialBenchmarks = {
  cellulosePrice: 16.97,
  celluloseBulkPrice: 15.27,
  atticatPrice: 65.97,
  atticatBulkPrice: 62.67,
  battR13Price: 99.5,
  battR13Coverage: 106.56,
  battR21Price: 92,
  battR21Coverage: 67.81,
  woolR13Price: 53.48,
  woolR13Coverage: 39.2,
  woolR21Price: 64.75,
  woolR21Coverage: 29.37,
};

export const CELLULOSE_BAGS_PER_1000: Record<string, number> = {
  "13": 15.2,
  "19": 22.6,
  "30": 38.6,
  "38": 52.6,
  "49": 70.8,
  "60": 86.0,
};

export const ATTICAT_BAGS_PER_1000: Record<string, number> = {
  "19": 9.0,
  "30": 14.6,
  "38": 19.0,
  "49": 25.0,
  "60": 31.5,
};

export function defaultProfile(seed?: {
  companyName?: string | null;
  phone?: string;
  email?: string;
}): ProProfile {
  return {
    companyName: seed?.companyName || "",
    phone: seed?.phone || "",
    email: seed?.email || "",
    website: "",
    logoId: null,
    closedCellRate: DEFAULT_CLOSED_CELL_RATE,
    openCellRate: DEFAULT_OPEN_CELL_RATE,
    roofingRate: DEFAULT_CLOSED_CELL_RATE,
    salesTaxPct: DEFAULT_SALES_TAX_PCT,
    laborRate: 0,
    removalRate: 0,
    benchmarks: { ...DEFAULT_BENCHMARKS },
  };
}

function money(value: unknown, fallback: number, max = 1000): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > max) return fallback;
  return Math.round(parsed * 1000) / 1000;
}

export function parseBenchmarks(raw: unknown): MaterialBenchmarks {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    cellulosePrice: money(source.cellulosePrice, DEFAULT_BENCHMARKS.cellulosePrice, 500),
    celluloseBulkPrice: money(source.celluloseBulkPrice, DEFAULT_BENCHMARKS.celluloseBulkPrice, 500),
    atticatPrice: money(source.atticatPrice, DEFAULT_BENCHMARKS.atticatPrice, 500),
    atticatBulkPrice: money(source.atticatBulkPrice, DEFAULT_BENCHMARKS.atticatBulkPrice, 500),
    battR13Price: money(source.battR13Price, DEFAULT_BENCHMARKS.battR13Price, 500),
    battR13Coverage: money(source.battR13Coverage, DEFAULT_BENCHMARKS.battR13Coverage, 500),
    battR21Price: money(source.battR21Price, DEFAULT_BENCHMARKS.battR21Price, 500),
    battR21Coverage: money(source.battR21Coverage, DEFAULT_BENCHMARKS.battR21Coverage, 500),
    woolR13Price: money(source.woolR13Price, DEFAULT_BENCHMARKS.woolR13Price, 500),
    woolR13Coverage: money(source.woolR13Coverage, DEFAULT_BENCHMARKS.woolR13Coverage, 500),
    woolR21Price: money(source.woolR21Price, DEFAULT_BENCHMARKS.woolR21Price, 500),
    woolR21Coverage: money(source.woolR21Coverage, DEFAULT_BENCHMARKS.woolR21Coverage, 500),
  };
}

export function parseProfileInput(raw: Record<string, unknown>, fallback: ProProfile): ProProfile {
  const website = typeof raw.website === "string" ? raw.website.trim().slice(0, 160) : fallback.website;
  return {
    companyName: typeof raw.companyName === "string" ? raw.companyName.trim().slice(0, 80) : fallback.companyName,
    phone: typeof raw.phone === "string" ? raw.phone.trim().slice(0, 30) : fallback.phone,
    email: typeof raw.email === "string" ? raw.email.trim().slice(0, 120) : fallback.email,
    website: website.replace(/[\u0000-\u001F\u007F]/g, ""),
    logoId: fallback.logoId,
    closedCellRate: money(raw.closedCellRate, fallback.closedCellRate, 50),
    openCellRate: money(raw.openCellRate, fallback.openCellRate, 50),
    roofingRate: money(raw.roofingRate, fallback.roofingRate, 50),
    salesTaxPct: money(raw.salesTaxPct, fallback.salesTaxPct, 20),
    laborRate: money(raw.laborRate, fallback.laborRate, 50),
    removalRate: money(raw.removalRate, fallback.removalRate, 50),
    benchmarks: parseBenchmarks(raw.benchmarks ?? fallback.benchmarks),
  };
}

export function bagPrice(bags: number, regular: number, bulk: number): number {
  return bags >= 30 ? bulk : regular;
}

export function bagsNeeded(sqFt: number, bagsPerThousand: number, wastePct: number): { exact: number; whole: number } {
  const exact = (sqFt / 1000) * bagsPerThousand * (1 + wastePct / 100);
  return { exact: Math.round(exact * 10) / 10, whole: exact <= 0 ? 0 : Math.ceil(exact - 1e-9) };
}

export function battBags(sqFt: number, coverage: number, wastePct: number): { exact: number; whole: number } {
  const needed = coverage > 0 ? (sqFt * (1 + wastePct / 100)) / coverage : 0;
  return { exact: Math.round(needed * 100) / 100, whole: needed <= 0 ? 0 : Math.ceil(needed - 1e-9) };
}

export function pricePerSqFt(bagPriceValue: number, coverage: number): number {
  if (coverage <= 0) return 0;
  return Math.round((bagPriceValue / coverage) * 100) / 100;
}
