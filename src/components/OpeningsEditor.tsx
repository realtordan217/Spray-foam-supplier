"use client";

import { OPENING_PRESETS, openingArea, openingsSqFt, type OpeningKind, type OpeningRow } from "@/lib/openings";

const PRESET_BUTTONS: { kind: Exclude<OpeningKind, "custom">; label: string }[] = [
  { kind: "overhead10", label: "Overhead 10×10" },
  { kind: "overhead12", label: "Overhead 12×12" },
  { kind: "overhead14", label: "Overhead 14×14" },
  { kind: "walkDoor", label: "Walk door 3×7" },
  { kind: "window", label: "Window 3×4" },
];

export function OpeningsEditor({
  rows,
  onChange,
}: {
  rows: OpeningRow[];
  onChange: (rows: OpeningRow[]) => void;
}) {
  function addPreset(kind: Exclude<OpeningKind, "custom">) {
    const preset = OPENING_PRESETS[kind];
    onChange([...rows, { kind, widthFt: preset.widthFt, heightFt: preset.heightFt, qty: 1 }]);
  }

  function update(index: number, patch: Partial<OpeningRow>) {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  return (
    <div className="grid">
      <div className="choices">
        {PRESET_BUTTONS.map((item) => (
          <button key={item.kind} type="button" className="choice" onClick={() => addPreset(item.kind)}>
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className="choice"
          onClick={() => onChange([...rows, { kind: "custom", widthFt: 3, heightFt: 4, qty: 1 }])}
        >
          Custom W×H×Qty
        </button>
      </div>
      {rows.map((row, index) => (
        <div className="opening-row" key={`${row.kind}-${index}`}>
          <label className="field">
            <span>Width (ft)</span>
            <input inputMode="decimal" value={row.widthFt} onChange={(e) => update(index, { widthFt: Number(e.target.value) || 0, kind: "custom" })} />
          </label>
          <label className="field">
            <span>Height (ft)</span>
            <input inputMode="decimal" value={row.heightFt} onChange={(e) => update(index, { heightFt: Number(e.target.value) || 0, kind: "custom" })} />
          </label>
          <label className="field">
            <span>Qty</span>
            <input inputMode="numeric" value={row.qty} onChange={(e) => update(index, { qty: Number(e.target.value) || 0 })} />
          </label>
          <button type="button" className="secondary" onClick={() => onChange(rows.filter((_, i) => i !== index))}>
            Remove
          </button>
          <p className="fine">{openingArea(row).toFixed(1)} sq ft</p>
        </div>
      ))}
      <p className="note">Openings deducted: {openingsSqFt(rows).toFixed(1)} sq ft</p>
    </div>
  );
}
