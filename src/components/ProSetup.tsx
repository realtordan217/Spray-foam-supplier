"use client";

import { FormEvent, useEffect, useState } from "react";
import { LOGO_DESIGN_URL, defaultProfile, type ProProfile } from "@/lib/pro-profile";

export function ProSetup({
  previewPro,
  onClose,
  onSaved,
}: {
  previewPro: boolean;
  onClose: () => void;
  onSaved: (profile: ProProfile) => void;
}) {
  const [profile, setProfile] = useState<ProProfile>(defaultProfile());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    void fetch("/api/pro/profile", { headers: previewPro ? { "x-pro-preview": "1" } : undefined })
      .then(async (res) => {
        const data = (await res.json()) as { profile?: ProProfile; error?: string };
        if (data.profile) setProfile(data.profile);
        else setError(data.error || "Could not load Pro Setup.");
      })
      .catch(() => setError("Could not load Pro Setup."));
  }, [previewPro]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/pro/profile", {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          ...(previewPro ? { "x-pro-preview": "1" } : {}),
        },
        body: JSON.stringify({ ...profile, previewPro }),
      });
      const data = (await res.json()) as { profile?: ProProfile; error?: string };
      if (!res.ok || !data.profile) {
        setError(data.error || "Could not save Pro Setup.");
        return;
      }
      setProfile(data.profile);
      onSaved(data.profile);
      setMessage("Pro Setup saved to your contractor account.");
    } catch {
      setError("Network problem. Call (877) 362-6552.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("kind", "logo");
      body.set("file", file);
      const res = await fetch("/api/pro/files", {
        method: "POST",
        headers: previewPro ? { "x-pro-preview": "1" } : undefined,
        body,
      });
      const data = (await res.json()) as { file?: { id: string }; error?: string };
      if (!res.ok || !data.file) {
        setError(data.error || "Could not upload the logo.");
        return;
      }
      setProfile((current) => ({ ...current, logoId: data.file!.id }));
      setMessage("Company logo saved.");
    } catch {
      setError("Could not upload the logo.");
    } finally {
      setBusy(false);
    }
  }

  const b = profile.benchmarks;

  return (
    <div className="gate-backdrop">
      <section className="gate pro-setup">
        <h2>Pro Setup</h2>
        <p className="lede">Company branding and retail pricing stay on your contractor account. Wholesale material prices are never shown.</p>
        <form className="grid" onSubmit={save}>
          <label className="field"><span>Company Name</span><input value={profile.companyName} onChange={(e) => setProfile({ ...profile, companyName: e.target.value })} /></label>
          <label className="field"><span>Phone</span><input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></label>
          <label className="field"><span>Email</span><input value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} /></label>
          <label className="field"><span>Website</span><input value={profile.website} onChange={(e) => setProfile({ ...profile, website: e.target.value })} /></label>
          <div className="logo-row">
            <label className="field">
              <span>Company Logo (PNG/JPG)</span>
              <input type="file" accept="image/png,image/jpeg" onChange={(e) => void uploadLogo(e.target.files?.[0])} />
            </label>
            <a className="showcase-link" href={LOGO_DESIGN_URL} target="_blank" rel="noopener noreferrer">
              Need a Logo? Let Legacy Content Creators Design One
            </a>
          </div>
          {profile.logoId ? <img className="logo-preview" src={`/api/pro/files/${profile.logoId}`} alt="Company logo" /> : null}

          <h3>Default Retail Installed Foam Rates</h3>
          <div className="two">
            <label className="field"><span>2.0 lb Closed Cell (UltraTite 2000) $/bd ft</span><input inputMode="decimal" value={profile.closedCellRate} onChange={(e) => setProfile({ ...profile, closedCellRate: Number(e.target.value) || 0 })} /></label>
            <label className="field"><span>0.5 lb Open Cell (UltraTite 500-435) $/bd ft</span><input inputMode="decimal" value={profile.openCellRate} onChange={(e) => setProfile({ ...profile, openCellRate: Number(e.target.value) || 0 })} /></label>
          </div>
          <label className="field"><span>Roofing foam retail $/bd ft</span><input inputMode="decimal" value={profile.roofingRate} onChange={(e) => setProfile({ ...profile, roofingRate: Number(e.target.value) || 0 })} /></label>
          <div className="two">
            <label className="field"><span>Labor / markup $/sq ft</span><input inputMode="decimal" value={profile.laborRate} onChange={(e) => setProfile({ ...profile, laborRate: Number(e.target.value) || 0 })} /></label>
            <label className="field"><span>Attic insulation removal $/sq ft</span><input inputMode="decimal" value={profile.removalRate} onChange={(e) => setProfile({ ...profile, removalRate: Number(e.target.value) || 0 })} /></label>
          </div>
          <label className="field"><span>Default sales tax %</span><input inputMode="decimal" value={profile.salesTaxPct} onChange={(e) => setProfile({ ...profile, salesTaxPct: Number(e.target.value) || 0 })} /></label>

          <h3>Home Depot Chicago 60642 Material Benchmarks</h3>
          <p className="fine">These are editable retail comparison prices for batts, cellulose, and blown fiberglass. They are not Spray Foam Supplier wholesale prices.</p>
          <div className="two">
            <label className="field"><span>Cellulose $/bag</span><input inputMode="decimal" value={b.cellulosePrice} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, cellulosePrice: Number(e.target.value) || 0 } })} /></label>
            <label className="field"><span>Cellulose 30+ $/bag</span><input inputMode="decimal" value={b.celluloseBulkPrice} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, celluloseBulkPrice: Number(e.target.value) || 0 } })} /></label>
          </div>
          <div className="two">
            <label className="field"><span>AttiCat AC01 $/bag</span><input inputMode="decimal" value={b.atticatPrice} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, atticatPrice: Number(e.target.value) || 0 } })} /></label>
            <label className="field"><span>AttiCat 30+ $/bag</span><input inputMode="decimal" value={b.atticatBulkPrice} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, atticatBulkPrice: Number(e.target.value) || 0 } })} /></label>
          </div>
          <div className="two">
            <label className="field"><span>R-13 batt $/bag</span><input inputMode="decimal" value={b.battR13Price} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, battR13Price: Number(e.target.value) || 0 } })} /></label>
            <label className="field"><span>R-13 batt sq ft/bag</span><input inputMode="decimal" value={b.battR13Coverage} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, battR13Coverage: Number(e.target.value) || 0 } })} /></label>
          </div>
          <div className="two">
            <label className="field"><span>R-21 batt $/bag</span><input inputMode="decimal" value={b.battR21Price} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, battR21Price: Number(e.target.value) || 0 } })} /></label>
            <label className="field"><span>R-21 batt sq ft/bag</span><input inputMode="decimal" value={b.battR21Coverage} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, battR21Coverage: Number(e.target.value) || 0 } })} /></label>
          </div>
          <div className="two">
            <label className="field"><span>R-13 mineral wool $/bag</span><input inputMode="decimal" value={b.woolR13Price} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, woolR13Price: Number(e.target.value) || 0 } })} /></label>
            <label className="field"><span>R-13 wool sq ft/bag</span><input inputMode="decimal" value={b.woolR13Coverage} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, woolR13Coverage: Number(e.target.value) || 0 } })} /></label>
          </div>
          <div className="two">
            <label className="field"><span>R-21 mineral wool $/bag</span><input inputMode="decimal" value={b.woolR21Price} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, woolR21Price: Number(e.target.value) || 0 } })} /></label>
            <label className="field"><span>R-21 wool sq ft/bag</span><input inputMode="decimal" value={b.woolR21Coverage} onChange={(e) => setProfile({ ...profile, benchmarks: { ...b, woolR21Coverage: Number(e.target.value) || 0 } })} /></label>
          </div>
          {error ? <p className="error" role="alert">{error}</p> : null}
          {message ? <p className="note">{message}</p> : null}
          <button className="primary" disabled={busy} type="submit">{busy ? "Saving…" : "Save Pro Setup"}</button>
          <button className="secondary" type="button" onClick={onClose}>Close</button>
        </form>
      </section>
    </div>
  );
}
