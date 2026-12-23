"use client";

import { useMemo, useState } from "react";
import type { ProProfile } from "@/lib/pro-profile";

export type QuotePhoto = { id: string; url: string; filename: string };

export type QuoteDraft = {
  title: string;
  excludedNote?: string;
  wastePct: number;
  lines: { name: string; detail: string; amount: number }[];
};

export function QuoteBuilder({
  profile,
  draft,
  previewPro,
  onClose,
}: {
  profile: ProProfile;
  draft: QuoteDraft;
  previewPro: boolean;
  onClose: () => void;
}) {
  const [clientName, setClientName] = useState("");
  const [projectAddress, setProjectAddress] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [notes, setNotes] = useState("");
  const [taxOn, setTaxOn] = useState(true);
  const [taxPct, setTaxPct] = useState(String(profile.salesTaxPct));
  const [photos, setPhotos] = useState<QuotePhoto[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const subtotal = useMemo(() => draft.lines.reduce((sum, line) => sum + line.amount, 0), [draft.lines]);
  const tax = taxOn ? subtotal * ((Number(taxPct) || 0) / 100) : 0;
  const total = subtotal + tax;

  async function addPhotos(files: FileList | null) {
    if (!files) return;
    setError("");
    for (const file of Array.from(files).slice(0, 8)) {
      const body = new FormData();
      body.set("kind", "photo");
      body.set("file", file);
      const res = await fetch("/api/pro/files", {
        method: "POST",
        headers: previewPro ? { "x-pro-preview": "1" } : undefined,
        body,
      });
      const data = (await res.json()) as { file?: QuotePhoto; error?: string };
      if (!res.ok || !data.file) {
        setError(data.error || "Could not upload that photo.");
        return;
      }
      setPhotos((current) => [...current, data.file!]);
    }
  }

  function summary(): string {
    return [
      profile.companyName || "Contractor Quote",
      profile.phone,
      profile.email,
      profile.website,
      "",
      `Client: ${clientName}`,
      `Project: ${projectAddress}`,
      clientContact,
      draft.title,
      "",
      ...draft.lines.map((line) => `${line.name}: $${line.amount.toFixed(2)} — ${line.detail}`),
      `Waste factor: ${draft.wastePct}% included`,
      draft.excludedNote || "",
      taxOn ? `Sales tax ${taxPct}%: $${tax.toFixed(2)}` : "Sales tax: not included",
      `Total: $${total.toFixed(2)}`,
      notes,
    ]
      .filter(Boolean)
      .join("\n");
  }

  async function copySummary() {
    await navigator.clipboard.writeText(summary());
    setCopied(true);
  }

  function emailSummary() {
    const href = `mailto:${encodeURIComponent(clientContact.includes("@") ? clientContact : "")}?subject=${encodeURIComponent(`${profile.companyName || "Contractor"} quote`)}&body=${encodeURIComponent(summary())}`;
    window.location.href = href;
  }

  return (
    <div className="gate-backdrop quote-backdrop">
      <section className="gate quote-sheet" id="client-quote">
        <div className="quote-brand">
          {profile.logoId ? <img src={`/api/pro/files/${profile.logoId}`} alt="Company logo" /> : null}
          <div>
            <h2>{profile.companyName || "Client Retail Quote"}</h2>
            <p className="fine">{[profile.phone, profile.email, profile.website].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="grid no-print">
          <label className="field"><span>Client Name</span><input value={clientName} onChange={(e) => setClientName(e.target.value)} /></label>
          <label className="field"><span>Project Address</span><input value={projectAddress} onChange={(e) => setProjectAddress(e.target.value)} /></label>
          <label className="field"><span>Email / Phone</span><input value={clientContact} onChange={(e) => setClientContact(e.target.value)} /></label>
          <label className="field"><span>Custom notes</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          <label className="field">
            <span>Job-site photos</span>
            <input type="file" accept="image/png,image/jpeg" capture="environment" multiple onChange={(e) => void addPhotos(e.target.files)} />
          </label>
        </div>
        <p><strong>Client:</strong> {clientName || "—"}</p>
        <p><strong>Project:</strong> {projectAddress || "—"}</p>
        <p className="fine">{draft.title}</p>
        {photos.length ? (
          <div className="photo-grid">
            {photos.map((photo) => <img key={photo.id} src={photo.url} alt={photo.filename} />)}
          </div>
        ) : null}
        <div className="lines">
          {draft.lines.map((line) => (
            <div className="line" key={line.name + line.detail}>
              <strong>{line.name}: ${line.amount.toFixed(2)}</strong>
              <span>{line.detail}</span>
            </div>
          ))}
          <div className="line">
            <strong>Waste factor: {draft.wastePct}%</strong>
            <span>Included in board feet, sets, bags, and this retail total.</span>
          </div>
        </div>
        {draft.excludedNote ? <p className="note" style={{ marginTop: 12 }}>{draft.excludedNote}</p> : null}
        <div className="choices no-print" style={{ marginTop: 12 }}>
          <button type="button" className={taxOn ? "choice active" : "choice"} onClick={() => setTaxOn(true)}>Sales tax on</button>
          <button type="button" className={!taxOn ? "choice active" : "choice"} onClick={() => setTaxOn(false)}>Sales tax off</button>
        </div>
        {taxOn ? (
          <label className="field no-print"><span>Sales tax %</span><input inputMode="decimal" value={taxPct} onChange={(e) => setTaxPct(e.target.value)} /></label>
        ) : null}
        <div className="metrics" style={{ marginTop: 12 }}>
          <div className="metric"><b>Subtotal</b><strong>${subtotal.toFixed(2)}</strong></div>
          <div className="metric"><b>Tax</b><strong>${tax.toFixed(2)}</strong></div>
          <div className="metric"><b>Quote total</b><strong>${total.toFixed(2)}</strong></div>
        </div>
        {notes ? <p className="note" style={{ marginTop: 12 }}>{notes}</p> : null}
        {error ? <p className="error" role="alert">{error}</p> : null}
        {copied ? <p className="note">Quote summary copied.</p> : null}
        <div className="grid no-print" style={{ marginTop: 12 }}>
          <button className="primary" type="button" onClick={() => window.print()}>Print / Save Branded PDF</button>
          <button className="secondary" type="button" onClick={() => void copySummary()}>Copy Quote Summary</button>
          <button className="secondary" type="button" onClick={emailSummary}>Email Quote Summary</button>
          <button className="secondary" type="button" onClick={onClose}>Close</button>
        </div>
      </section>
    </div>
  );
}
