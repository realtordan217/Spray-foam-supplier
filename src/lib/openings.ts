export type OpeningKind = "window" | "walkDoor" | "overhead10" | "overhead12" | "overhead14" | "custom";

export type OpeningRow = {
  kind: OpeningKind;
  widthFt: number;
  heightFt: number;
  qty: number;
};

export const OPENING_PRESETS: Record<Exclude<OpeningKind, "custom">, { label: string; widthFt: number; heightFt: number }> = {
  window: { label: "Window 3×4", widthFt: 3, heightFt: 4 },
  walkDoor: { label: "Walk door 3×7", widthFt: 3, heightFt: 7 },
  overhead10: { label: "Overhead 10×10", widthFt: 10, heightFt: 10 },
  overhead12: { label: "Overhead 12×12", widthFt: 12, heightFt: 12 },
  overhead14: { label: "Overhead 14×14", widthFt: 14, heightFt: 14 },
};

export function openingArea(row: OpeningRow): number {
  return Math.max(0, row.widthFt) * Math.max(0, row.heightFt) * Math.max(0, row.qty);
}

export function openingsSqFt(rows: OpeningRow[]): number {
  return rows.reduce((sum, row) => sum + openingArea(row), 0);
}

export function parseOpenings(raw: unknown): OpeningRow[] {
  if (!Array.isArray(raw)) return [];
  const rows: OpeningRow[] = [];
  for (const item of raw.slice(0, 40)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const kind = row.kind;
    const widthFt = Number(row.widthFt);
    const heightFt = Number(row.heightFt);
    const qty = Number(row.qty);
    if (
      kind !== "window" &&
      kind !== "walkDoor" &&
      kind !== "overhead10" &&
      kind !== "overhead12" &&
      kind !== "overhead14" &&
      kind !== "custom"
    ) {
      continue;
    }
    if (!Number.isFinite(widthFt) || !Number.isFinite(heightFt) || !Number.isFinite(qty)) continue;
    if (widthFt <= 0 || heightFt <= 0 || qty <= 0 || widthFt > 40 || heightFt > 40 || qty > 80) continue;
    rows.push({ kind, widthFt, heightFt, qty });
  }
  return rows;
}
