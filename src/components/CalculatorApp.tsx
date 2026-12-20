"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_FLAT_ROOF_PITCH, DEFAULT_POLE_BARN_PITCH, FULFILLMENT, WARRANTY_SPECS, pitchLabel, type CalculatorId } from "@/lib/calc";
import { isEmail, normalizePhone } from "@/lib/normalize";
import { runCalculator } from "@/lib/validate";

type ContactMemory = {
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  jobSiteAddress: string;
  fulfillment: string;
};

type CalcResponse = {
  ok?: boolean;
  paywalled?: boolean;
  error?: string;
  warning?: string;
  label?: string;
  useNumber?: number;
  confirmation?: string;
  jobAddress?: string;
  result?: Record<string, unknown>;
};

const CONTACT_KEY = "sfs-contact-v1";

const TABS: { id: CalculatorId; label: string; short: string }[] = [
  { id: "poleBarn", label: "Pole Barn", short: "Barn" },
  { id: "roofing", label: "Roof Takeoff", short: "Roof" },
  { id: "warranty", label: "Warranty Spec", short: "Warranty" },
  { id: "wallsAttic", label: "Walls & Attic", short: "Walls" },
];

const EMPTY_CONTACT: ContactMemory = {
  fullName: "",
  companyName: "",
  email: "",
  phone: "",
  jobSiteAddress: "",
  fulfillment: FULFILLMENT.delivery,
};

function loadContact(): ContactMemory {
  if (typeof window === "undefined") return EMPTY_CONTACT;
  try {
    const raw = localStorage.getItem(CONTACT_KEY);
    if (!raw) return EMPTY_CONTACT;
    const parsed = JSON.parse(raw) as ContactMemory;
    return {
      fullName: parsed.fullName || "",
      companyName: parsed.companyName || "",
      email: parsed.email || "",
      phone: parsed.phone || "",
      jobSiteAddress: parsed.jobSiteAddress || "",
      fulfillment: parsed.fulfillment === FULFILLMENT.pickup ? FULFILLMENT.pickup : FULFILLMENT.delivery,
    };
  } catch {
    return EMPTY_CONTACT;
  }
}

function num(value: string): number {
  return Number(value);
}

function contactError(contact: ContactMemory): string | null {
  const missing: string[] = [];
  if (contact.fullName.trim().length < 2) missing.push("full name");
  if (!normalizePhone(contact.phone)) missing.push("10-digit phone number");
  if (!isEmail(contact.email.trim())) missing.push("email address");
  if (contact.jobSiteAddress.trim().length < 8) missing.push("job site address");
  if (missing.length === 0) return null;
  if (missing.length === 1) return `Enter your ${missing[0]}.`;
  return `Enter your ${missing.slice(0, -1).join(", ")}, and ${missing[missing.length - 1]}.`;
}

export function CalculatorApp() {
  const [tab, setTab] = useState<CalculatorId>("poleBarn");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [usageLabel, setUsageLabel] = useState("Free Calculation 1 of 5");
  const [paywalled, setPaywalled] = useState(false);
  const [response, setResponse] = useState<CalcResponse | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const contactRef = useRef<HTMLElement | null>(null);
  const measureRef = useRef<HTMLElement | null>(null);

  const [lengthFt, setLengthFt] = useState("");
  const [widthFt, setWidthFt] = useState("");
  const [wallHeightFt, setWallHeightFt] = useState("");
  const [pitch, setPitch] = useState(DEFAULT_POLE_BARN_PITCH);
  const [coverage, setCoverage] = useState<"wallsRoof" | "walls" | "roof">("wallsRoof");
  const [foam, setFoam] = useState<"openCell" | "closedCell">("closedCell");
  const [thicknessChoice, setThicknessChoice] = useState("2");
  const [customThickness, setCustomThickness] = useState("");
  const [split, setSplit] = useState(false);
  const [wallThickness, setWallThickness] = useState("2");
  const [roofThickness, setRoofThickness] = useState("3");
  const [wastePct, setWastePct] = useState("10");

  const [roofSqFt, setRoofSqFt] = useState("");
  const [roofPitch, setRoofPitch] = useState(DEFAULT_FLAT_ROOF_PITCH);
  const [density, setDensity] = useState<"2.8" | "3.0">("2.8");
  const [roofThicknessIn, setRoofThicknessIn] = useState("1.5");
  const [coating, setCoating] = useState<"silicone" | "acrylic" | "polyurea">("silicone");
  const [coatingMils, setCoatingMils] = useState("20");
  const [primerNeeded, setPrimerNeeded] = useState(false);
  const [primer, setPrimer] = useState<"gp" | "metal">("gp");

  const [warranty, setWarranty] = useState<"10" | "15" | "20">("10");
  const [warrantyCoating, setWarrantyCoating] = useState<"silicone" | "acrylic">("silicone");
  const [warrantySqFt, setWarrantySqFt] = useState("");
  const [warrantyPitch, setWarrantyPitch] = useState(DEFAULT_FLAT_ROOF_PITCH);
  const [warrantyDensity, setWarrantyDensity] = useState<"2.8" | "3.0">("2.8");
  const [warrantyPrimer, setWarrantyPrimer] = useState(false);
  const [warrantyPrimerKind, setWarrantyPrimerKind] = useState<"gp" | "metal">("gp");
  const [warrantyWaste, setWarrantyWaste] = useState("10");

  const [wallSqFt, setWallSqFt] = useState("");
  const [atticSqFt, setAtticSqFt] = useState("");
  const [atticFoam, setAtticFoam] = useState<"openCell" | "closedCell">("openCell");
  const [atticThickness, setAtticThickness] = useState("3.5");
  const [atticWaste, setAtticWaste] = useState("10");

  const [contact, setContact] = useState<ContactMemory>(EMPTY_CONTACT);
  const [website, setWebsite] = useState("");
  const [proNote, setProNote] = useState("");
  const [proMessage, setProMessage] = useState("");

  const thicknessPresets = foam === "openCell" ? ["3.5", "5.5", "custom"] : ["1", "1.5", "2", "3", "custom"];

  useEffect(() => {
    const remembered = loadContact();
    setContact(remembered);
    if (remembered.email && remembered.phone) {
      void refreshUsage(remembered.email, remembered.phone);
    }
  }, []);

  const inputs = useMemo(() => {
    if (tab === "poleBarn") {
      const chosen = thicknessChoice === "custom" ? num(customThickness) : num(thicknessChoice);
      return {
        lengthFt: num(lengthFt),
        widthFt: num(widthFt),
        wallHeightFt: num(wallHeightFt),
        pitch,
        coverage,
        foam,
        wallThicknessIn: split && coverage === "wallsRoof" ? num(wallThickness) : chosen,
        roofThicknessIn: split && coverage === "wallsRoof" ? num(roofThickness) : chosen,
        wastePct: num(wastePct),
      };
    }
    if (tab === "roofing") {
      return {
        roofSqFt: num(roofSqFt),
        pitch: roofPitch,
        density,
        thicknessIn: num(roofThicknessIn),
        coating,
        coatingMils: num(coatingMils),
        primerNeeded,
        primer,
        wastePct: num(wastePct),
      };
    }
    if (tab === "warranty") {
      return {
        warranty,
        roofSqFt: num(warrantySqFt),
        pitch: warrantyPitch,
        coating: warrantyCoating,
        density: warrantyDensity,
        primerNeeded: warrantyPrimer,
        primer: warrantyPrimerKind,
        wastePct: num(warrantyWaste),
      };
    }
    return {
      wallSqFt: num(wallSqFt || "0"),
      atticSqFt: num(atticSqFt || "0"),
      foam: atticFoam,
      thicknessIn: num(atticThickness),
      wastePct: num(atticWaste),
    };
  }, [
    tab, lengthFt, widthFt, wallHeightFt, pitch, coverage, foam, thicknessChoice, customThickness,
    split, wallThickness, roofThickness, wastePct, roofSqFt, roofPitch, density, roofThicknessIn, coating,
    coatingMils, primerNeeded, primer, warranty, warrantySqFt, warrantyPitch, warrantyCoating, warrantyDensity,
    warrantyPrimer, warrantyPrimerKind, warrantyWaste, wallSqFt, atticSqFt, atticFoam, atticThickness, atticWaste,
  ]);

  const preview = useMemo(() => {
    const calculated = runCalculator(tab, inputs);
    return "error" in calculated ? null : calculated.result;
  }, [tab, inputs]);
  function scrollTo(node: HTMLElement | null) {
    node?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function switchTab(next: CalculatorId) {
    setTab(next);
    setResponse(null);
    setError("");
    setPaywalled(false);
  }

  async function refreshUsage(email: string, phone: string) {
    try {
      const res = await fetch("/api/usage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, phone }),
      });
      const data = (await res.json()) as { label?: string; paywalled?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not check remaining free calculations.");
        return;
      }
      if (data.label) setUsageLabel(data.label);
      if (data.paywalled) setPaywalled(true);
    } catch {
      setError("Could not check remaining free calculations. You can still calculate materials.");
    }
  }

  function localResult(jobAddress: string, warning?: string): CalcResponse | null {
    const calculated = runCalculator(tab, inputs);
    if ("error" in calculated) return null;
    return {
      ok: true,
      result: calculated.result as unknown as Record<string, unknown>,
      jobAddress,
      warning,
      confirmation: "Materials Needed for the Job",
      label: usageLabel,
    };
  }

  async function submitCalculation(event?: FormEvent) {
    event?.preventDefault();
    setError("");

    const calculated = runCalculator(tab, inputs);
    if ("error" in calculated) {
      setError(calculated.error);
      scrollTo(measureRef.current);
      return;
    }

    const missingContact = contactError(contact);
    if (missingContact) {
      setError(`${missingContact} Then tap Calculate Materials to send the takeoff.`);
      contactRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/calculate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          requestId: crypto.randomUUID(),
          calculator: tab,
          inputs,
          ...contact,
          jobSiteAddress: contact.jobSiteAddress,
          website,
        }),
      });
      const data = (await res.json()) as CalcResponse;
      if (res.status === 402 || data.paywalled) {
        setPaywalled(true);
        setUsageLabel("Free calculations used");
        setResponse(localResult(contact.jobSiteAddress, "Free calculations are used. Materials are still shown below."));
        window.setTimeout(() => scrollTo(resultRef.current), 50);
        return;
      }
      if (!res.ok || !data.result) {
        const fallback = localResult(
          contact.jobSiteAddress,
          data.error || "Could not save this takeoff. Materials are still shown below.",
        );
        setResponse(fallback);
        setError(data.error || "Could not calculate. Check the job details and try again.");
        window.setTimeout(() => scrollTo(resultRef.current), 50);
        return;
      }
      localStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
      setUsageLabel(data.label || usageLabel);
      setResponse(data);
      window.setTimeout(() => scrollTo(resultRef.current), 50);
    } catch {
      const fallback = localResult(
        contact.jobSiteAddress,
        "Network problem. Materials are still shown below. Call (877) 362-6552 if you need a quote.",
      );
      setResponse(fallback);
      setError("Network problem. Materials are still shown below. Call (877) 362-6552.");
      window.setTimeout(() => scrollTo(resultRef.current), 50);
    } finally {
      setBusy(false);
    }
  }

  async function requestPro(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProMessage("");
    try {
      const remembered = contact.email ? contact : loadContact();
      const res = await fetch("/api/pro-request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...remembered, note: proNote, website }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setProMessage(data.error || "Could not save the Pro request.");
        return;
      }
      setProMessage(data.message || "Pro request saved.");
    } catch {
      setProMessage("Network problem. Call (877) 362-6552.");
    } finally {
      setBusy(false);
    }
  }

  const warrantySpec = WARRANTY_SPECS[warranty];
  const shownResult = response?.result
    ? response
    : preview
      ? ({
          result: preview as unknown as Record<string, unknown>,
          confirmation: "Materials Needed for the Job",
          label: "Updates as you enter measurements. Tap Calculate Materials to send this takeoff for a quote.",
        } satisfies CalcResponse)
      : null;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src="/logo.jpg" alt="The Spray Foam Supplier" />
        </div>
        <div className="brand-copy">
          <p>TheSprayFoamSupplier.com · Authorized UltraTite® Distributor · Contractor Calculator</p>
        </div>
        <div className="phones">
          <a className="phone" href="tel:+18773626552">
            <span>Call</span>
            (877) 362-6552
          </a>
        </div>
      </header>

      <section className="hero">
        <h1>Job-site material calculator</h1>
        <p>
          Enter the job measurements to see the materials needed. No material prices are shown here.
          Add your name, phone, email, and job site address, then tap Calculate Materials to send the takeoff to The Spray Foam Supplier.
        </p>
        <div className="usage">{usageLabel}</div>
      </section>

      <nav className="tabs" aria-label="Calculators">
        {TABS.map((item) => (
          <button
            key={item.id}
            className={tab === item.id ? "tab active" : "tab"}
            onClick={() => switchTab(item.id)}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </nav>

      {paywalled ? (
        <section className="paywall">
          <h2>Spray Foam Supplier Pro — $29/month</h2>
          <p className="price">Unlimited job-site calculations</p>
          <ul>
            <li>Unlimited calculations</li>
            <li>Saved job history</li>
            <li>Branded customer bid PDFs</li>
            <li>Priority material quotes</li>
          </ul>
          <form className="grid" onSubmit={requestPro}>
            <label className="field">
              <span>Full Name</span>
              <input value={contact.fullName} onChange={(e) => setContact({ ...contact, fullName: e.target.value })} required />
            </label>
            <label className="field">
              <span>Phone Number</span>
              <input value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} required />
            </label>
            <label className="field">
              <span>Email Address</span>
              <input type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} required />
            </label>
            <label className="field">
              <span>Company Name (optional)</span>
              <input value={contact.companyName} onChange={(e) => setContact({ ...contact, companyName: e.target.value })} />
            </label>
            <label className="field">
              <span>Note (optional)</span>
              <textarea value={proNote} onChange={(e) => setProNote(e.target.value)} />
            </label>
            <input className="hp" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            <button className="primary" disabled={busy} type="submit">Request Pro Access</button>
          </form>
          {proMessage ? <p className="note" style={{ marginTop: 12 }}>{proMessage}</p> : null}
          <p style={{ marginTop: 12 }}>
            <a className="phone" href="tel:+18773626552"><span>Call</span>(877) 362-6552</a>
          </p>
        </section>
      ) : (
        <section className="card" ref={measureRef} id="measurements">
          {tab === "poleBarn" ? (
            <>
              <h2>Pole Barn Foam Calculator</h2>
              <p className="lede">Wall sq ft uses the full perimeter. Roof deck adds 2 ft of width for overhangs, then multiplies by the roof pitch slope factor.</p>
              <div className="grid">
                <div className="two">
                  <label className="field"><span>Length (ft)</span><input inputMode="decimal" value={lengthFt} onChange={(e) => setLengthFt(e.target.value)} /></label>
                  <label className="field"><span>Width (ft)</span><input inputMode="decimal" value={widthFt} onChange={(e) => setWidthFt(e.target.value)} /></label>
                </div>
                <label className="field"><span>Exterior Wall Height (ft)</span><input inputMode="decimal" value={wallHeightFt} onChange={(e) => setWallHeightFt(e.target.value)} /></label>
                <PitchSelect value={pitch} onChange={setPitch} />
                <p className="note">Roof deck sq ft = (width + 2 ft overhangs) × length × {pitchLabel(pitch)} slope factor.</p>
                <div>
                  <label className="field"><span>Coverage</span></label>
                  <div className="choices">
                    <button type="button" className={coverage === "wallsRoof" ? "choice active" : "choice"} onClick={() => setCoverage("wallsRoof")}>Walls & Roof Deck</button>
                    <button type="button" className={coverage === "walls" ? "choice active" : "choice"} onClick={() => setCoverage("walls")}>Walls Only</button>
                    <button type="button" className={coverage === "roof" ? "choice active" : "choice"} onClick={() => setCoverage("roof")}>Roof Deck Only</button>
                  </div>
                </div>
                <div>
                  <label className="field"><span>Foam Type</span></label>
                  <div className="choices">
                    <button type="button" className={foam === "openCell" ? "choice active" : "choice"} onClick={() => { setFoam("openCell"); setThicknessChoice("3.5"); setSplit(false); }}>Open Cell 0.5 lb</button>
                    <button type="button" className={foam === "closedCell" ? "choice active" : "choice"} onClick={() => { setFoam("closedCell"); setThicknessChoice("2"); }}>Closed Cell 2.0 lb HFO</button>
                  </div>
                </div>
                {coverage === "wallsRoof" && foam === "closedCell" ? (
                  <label className="field">
                    <span>Thickness layout</span>
                    <select value={split ? "split" : "same"} onChange={(e) => setSplit(e.target.value === "split")}>
                      <option value="same">Same thickness on walls and roof</option>
                      <option value="split">Split thickness, such as 2&quot; walls + 3&quot; roof</option>
                    </select>
                  </label>
                ) : null}
                {split && coverage === "wallsRoof" ? (
                  <div className="two">
                    <label className="field"><span>Wall thickness (in)</span><input inputMode="decimal" value={wallThickness} onChange={(e) => setWallThickness(e.target.value)} /></label>
                    <label className="field"><span>Roof thickness (in)</span><input inputMode="decimal" value={roofThickness} onChange={(e) => setRoofThickness(e.target.value)} /></label>
                  </div>
                ) : (
                  <>
                    <div className="choices">
                      {thicknessPresets.map((preset) => (
                        <button key={preset} type="button" className={thicknessChoice === preset ? "choice active" : "choice"} onClick={() => setThicknessChoice(preset)}>
                          {preset === "custom" ? "Custom" : `${preset}"`}
                        </button>
                      ))}
                    </div>
                    {thicknessChoice === "custom" ? (
                      <label className="field"><span>Custom thickness (in)</span><input inputMode="decimal" value={customThickness} onChange={(e) => setCustomThickness(e.target.value)} /></label>
                    ) : null}
                  </>
                )}
                <label className="field"><span>Waste Factor %</span><input inputMode="decimal" value={wastePct} onChange={(e) => setWastePct(e.target.value)} /></label>
              </div>
            </>
          ) : null}

          {tab === "roofing" ? (
            <>
              <h2>SPF Roofing & Coating Takeoff</h2>
              <p className="lede">Enter the horizontal roof footprint. Pitch multiplies that area by the Calculator.net slope factor. Foam sets use 3,200 board feet per set.</p>
              <div className="grid">
                <label className="field"><span>Roof footprint (sq ft)</span><input inputMode="decimal" value={roofSqFt} onChange={(e) => setRoofSqFt(e.target.value)} /></label>
                <PitchSelect value={roofPitch} onChange={setRoofPitch} />
                <div className="choices">
                  <button type="button" className={density === "2.8" ? "choice active" : "choice"} onClick={() => setDensity("2.8")}>2.8 lb Roofing Foam</button>
                  <button type="button" className={density === "3.0" ? "choice active" : "choice"} onClick={() => setDensity("3.0")}>3.0 lb Roofing Foam</button>
                </div>
                <label className="field"><span>Foam thickness (inches)</span><input inputMode="decimal" value={roofThicknessIn} onChange={(e) => setRoofThicknessIn(e.target.value)} /></label>
                <div className="choices">
                  <button type="button" className={coating === "silicone" ? "choice active" : "choice"} onClick={() => setCoating("silicone")}>GreenSil 100 Silicone</button>
                  <button type="button" className={coating === "acrylic" ? "choice active" : "choice"} onClick={() => setCoating("acrylic")}>GreenCoat Acrylic</button>
                  <button type="button" className={coating === "polyurea" ? "choice active" : "choice"} onClick={() => setCoating("polyurea")}>GreenTuff Polyurea</button>
                </div>
                <label className="field"><span>Target Dry Film Thickness (mils)</span><input inputMode="decimal" value={coatingMils} onChange={(e) => setCoatingMils(e.target.value)} /></label>
                <div className="choices">
                  {["20", "25", "30"].map((mils) => (
                    <button key={mils} type="button" className={coatingMils === mils ? "choice active" : "choice"} onClick={() => setCoatingMils(mils)}>{mils} mils</button>
                  ))}
                </div>
                <div className="choices">
                  <button type="button" className={!primerNeeded ? "choice active" : "choice"} onClick={() => setPrimerNeeded(false)}>No primer</button>
                  <button type="button" className={primerNeeded ? "choice active" : "choice"} onClick={() => setPrimerNeeded(true)}>Primer needed</button>
                </div>
                {primerNeeded ? (
                  <div className="choices">
                    <button type="button" className={primer === "gp" ? "choice active" : "choice"} onClick={() => setPrimer("gp")}>GreenPrime GP</button>
                    <button type="button" className={primer === "metal" ? "choice active" : "choice"} onClick={() => setPrimer("metal")}>GreenPrime Metal</button>
                  </div>
                ) : null}
                <label className="field"><span>Waste %</span><input inputMode="decimal" value={wastePct} onChange={(e) => setWastePct(e.target.value)} /></label>
              </div>
            </>
          ) : null}

          {tab === "warranty" ? (
            <>
              <h2>Roof Warranty-Spec Builder</h2>
              <p className="lede">Pick the warranty target and the foam thickness and coating mils fill in automatically.</p>
              <div className="grid">
                <div className="choices">
                  {(["10", "15", "20"] as const).map((years) => (
                    <button key={years} type="button" className={warranty === years ? "choice active" : "choice"} onClick={() => setWarranty(years)}>{years}-Year</button>
                  ))}
                </div>
                <p className="note">
                  {warrantySpec.label}: {warrantySpec.foamInches}&quot; roofing foam + {warrantySpec.coatingMils} mils {warrantyCoating === "silicone" ? "silicone" : "acrylic"}.
                </p>
                <label className="field"><span>Roof footprint (sq ft)</span><input inputMode="decimal" value={warrantySqFt} onChange={(e) => setWarrantySqFt(e.target.value)} /></label>
                <PitchSelect value={warrantyPitch} onChange={setWarrantyPitch} />
                <div className="choices">
                  <button type="button" className={warrantyCoating === "silicone" ? "choice active" : "choice"} onClick={() => setWarrantyCoating("silicone")}>Silicone</button>
                  <button type="button" className={warrantyCoating === "acrylic" ? "choice active" : "choice"} onClick={() => setWarrantyCoating("acrylic")}>Acrylic</button>
                </div>
                <div className="choices">
                  <button type="button" className={warrantyDensity === "2.8" ? "choice active" : "choice"} onClick={() => setWarrantyDensity("2.8")}>2.8 lb Roofing Foam</button>
                  <button type="button" className={warrantyDensity === "3.0" ? "choice active" : "choice"} onClick={() => setWarrantyDensity("3.0")}>3.0 lb Roofing Foam</button>
                </div>
                <div className="choices">
                  <button type="button" className={!warrantyPrimer ? "choice active" : "choice"} onClick={() => setWarrantyPrimer(false)}>No primer</button>
                  <button type="button" className={warrantyPrimer ? "choice active" : "choice"} onClick={() => setWarrantyPrimer(true)}>Primer needed</button>
                </div>
                {warrantyPrimer ? (
                  <div className="choices">
                    <button type="button" className={warrantyPrimerKind === "gp" ? "choice active" : "choice"} onClick={() => setWarrantyPrimerKind("gp")}>GreenPrime GP</button>
                    <button type="button" className={warrantyPrimerKind === "metal" ? "choice active" : "choice"} onClick={() => setWarrantyPrimerKind("metal")}>GreenPrime Metal</button>
                  </div>
                ) : null}
                <label className="field"><span>Waste %</span><input inputMode="decimal" value={warrantyWaste} onChange={(e) => setWarrantyWaste(e.target.value)} /></label>
              </div>
            </>
          ) : null}

          {tab === "wallsAttic" ? (
            <>
              <h2>Wall & Attic Foam Yield Estimator</h2>
              <p className="lede">Enter measured square footage. Open cell yields 17,000 board feet per set. Closed cell yields 4,500.</p>
              <div className="grid">
                <div className="two">
                  <label className="field"><span>Wall sq ft</span><input inputMode="decimal" value={wallSqFt} onChange={(e) => setWallSqFt(e.target.value)} /></label>
                  <label className="field"><span>Ceiling / attic sq ft</span><input inputMode="decimal" value={atticSqFt} onChange={(e) => setAtticSqFt(e.target.value)} /></label>
                </div>
                <div className="choices">
                  <button type="button" className={atticFoam === "openCell" ? "choice active" : "choice"} onClick={() => { setAtticFoam("openCell"); setAtticThickness("3.5"); }}>Open Cell 0.5 lb</button>
                  <button type="button" className={atticFoam === "closedCell" ? "choice active" : "choice"} onClick={() => { setAtticFoam("closedCell"); setAtticThickness("2"); }}>Closed Cell 2.0 lb HFO</button>
                </div>
                <label className="field"><span>Thickness (in)</span><input inputMode="decimal" value={atticThickness} onChange={(e) => setAtticThickness(e.target.value)} /></label>
                <label className="field"><span>Waste %</span><input inputMode="decimal" value={atticWaste} onChange={(e) => setAtticWaste(e.target.value)} /></label>
              </div>
            </>
          ) : null}
        </section>
      )}

      {shownResult?.result ? (
        <div ref={resultRef}>
          <ResultCard response={shownResult} />
        </div>
      ) : null}

      {!paywalled ? (
        <section className="card contact-card" ref={contactRef} id="contact-fields">
          <h2>Your contact details</h2>
          <p className="lede">Name, phone, email, and job site address are required to send this takeoff for a quote.</p>
          <form className="grid" onSubmit={submitCalculation}>
            <label className="field"><span>Full Name</span><input value={contact.fullName} onChange={(e) => setContact({ ...contact, fullName: e.target.value })} autoComplete="name" /></label>
            <label className="field"><span>Phone Number</span><input value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} autoComplete="tel" inputMode="tel" /></label>
            <label className="field"><span>Email Address</span><input type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} autoComplete="email" /></label>
            <label className="field"><span>Job Site Address</span><input value={contact.jobSiteAddress} onChange={(e) => setContact({ ...contact, jobSiteAddress: e.target.value })} autoComplete="street-address" /></label>
            <label className="field"><span>Company Name (optional)</span><input value={contact.companyName} onChange={(e) => setContact({ ...contact, companyName: e.target.value })} autoComplete="organization" /></label>
            <div className="choices stack">
              <button type="button" className={contact.fulfillment === FULFILLMENT.delivery ? "choice active" : "choice"} onClick={() => setContact({ ...contact, fulfillment: FULFILLMENT.delivery })}>Delivery (LTL Freight or Full Truckload)</button>
              <button type="button" className={contact.fulfillment === FULFILLMENT.pickup ? "choice active" : "choice"} onClick={() => setContact({ ...contact, fulfillment: FULFILLMENT.pickup })}>{FULFILLMENT.pickup}</button>
            </div>
            <input className="hp" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
            <p className="fine">Submitting sends your contact details and this material takeoff to The Spray Foam Supplier so they can prepare a quote with shipping and tax.</p>
            <button className="primary" disabled={busy} type="submit">{busy ? "Calculating…" : "Calculate Materials"}</button>
          </form>
        </section>
      ) : null}

      {!paywalled ? (
        <div className="calc-bar">
          {error ? <p className="error" role="alert">{error}</p> : null}
          {preview ? (
            <button className="materials-jump" type="button" onClick={() => scrollTo(resultRef.current)}>
              Materials needed: {preview.primaryQuantity.replace(/\b1 sets\b/, "1 set")} · {preview.boardFeet} board feet
            </button>
          ) : (
            <p className="fine">Enter measurements to see materials needed.</p>
          )}
          <button className="primary" disabled={busy} type="button" onClick={() => void submitCalculation()}>
            {busy ? "Calculating…" : "Calculate Materials"}
          </button>
        </div>
      ) : null}

      <footer className="footer">
        <p>The Spray Foam Supplier · TheSprayFoamSupplier.com · Call (877) 362-6552</p>
        <p>Pickup available in Illinois and Texas — LTL loads shipped daily. Quantities are planning takeoffs. The Spray Foam Supplier will confirm the material quote, shipping, and tax.</p>
      </footer>

      <nav className="dock" aria-label="Calculator tabs">
        {TABS.map((item) => (
          <button
            key={item.id}
            className={tab === item.id ? "active" : ""}
            type="button"
            onClick={() => switchTab(item.id)}
          >
            {item.short}
          </button>
        ))}
      </nav>
    </div>
  );
}

function PitchSelect({ value, onChange }: { value: number; onChange: (rise: number) => void }) {
  return (
    <label className="field">
      <span>Roof Pitch</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {Array.from({ length: 25 }, (_, rise) => (
          <option key={rise} value={rise}>{pitchLabel(rise)}</option>
        ))}
      </select>
    </label>
  );
}

function ResultCard({ response }: { response: CalcResponse }) {
  const result = response.result || {};
  const lines = Array.isArray(result.lines) ? (result.lines as { name: string; quantity: string; detail: string }[]) : [];
  return (
    <section className="result" id="calc-result">
      <h2>Materials Needed for the Job</h2>
      {response.confirmation && response.confirmation !== "Materials Needed for the Job" ? (
        <p className="banner">{response.confirmation}</p>
      ) : null}
      {response.warning ? <p className="error" role="alert">{response.warning}</p> : null}
      {response.label ? <div className="usage">{response.label}</div> : null}
      {response.jobAddress ? <p className="fine" style={{ marginTop: 8 }}>Job site: {response.jobAddress}</p> : null}
      <div className="metrics" style={{ marginTop: 12 }}>
        {"wallSqFt" in result ? <Metric label="Wall sq ft" value={String(result.wallSqFt)} /> : null}
        {"pitchLabel" in result ? <Metric label="Roof pitch" value={String(result.pitchLabel)} /> : null}
        {"roofFootprintSqFt" in result ? <Metric label="Roof footprint sq ft" value={String(result.roofFootprintSqFt)} /> : null}
        {"roofSqFt" in result ? <Metric label={"pitchLabel" in result ? "Roof deck sq ft" : "Roof sq ft"} value={String(result.roofSqFt)} /> : null}
        {"atticSqFt" in result ? <Metric label="Attic sq ft" value={String(result.atticSqFt)} /> : null}
        {"totalSqFt" in result ? <Metric label="Total sq ft" value={String(result.totalSqFt)} /> : null}
        {"boardFeet" in result ? <Metric label="Board feet with waste" value={String(result.boardFeet)} /> : null}
        {"setsExact" in result ? <Metric label="Exact sets" value={String(result.setsExact)} /> : null}
        {"setsWhole" in result ? <Metric label="Whole sets" value={String(result.setsWhole)} /> : null}
        {"rValue" in result ? <Metric label="Est. R-value" value={`R-${result.rValue}`} /> : null}
        {"rValueWall" in result && result.rValueWall != null ? <Metric label="Wall R-value" value={`R-${result.rValueWall}`} /> : null}
        {"rValueRoof" in result && result.rValueRoof != null ? <Metric label="Roof R-value" value={`R-${result.rValueRoof}`} /> : null}
        {"thicknessIn" in result ? <Metric label="Foam thickness" value={`${result.thicknessIn}"`} /> : null}
        {"coatingMils" in result ? <Metric label="Coating DFT" value={`${result.coatingMils} mils`} /> : null}
      </div>
      {typeof result.pitchNote === "string" ? <p className="note" style={{ marginTop: 12 }}>{result.pitchNote}</p> : null}
      {typeof result.estimateNote === "string" ? <p className="note" style={{ marginTop: 12 }}>{result.estimateNote}</p> : null}
      <div className="lines">
        {lines.map((line) => (
          <div className="line" key={line.name + line.quantity}>
            <strong>{line.name}: {line.quantity}</strong>
            <span>{line.detail}</span>
          </div>
        ))}
      </div>
      {"coatingPack" in result && result.coatingPack ? <PackLine title="Coating package" pack={result.coatingPack as { gallons: number; drums: number; pails: number }} /> : null}
      {"primerPack" in result && result.primerPack ? <PackLine title="Primer package" pack={result.primerPack as { gallons: number; drums: number; pails: number }} /> : null}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <b>{label}</b>
      <strong>{value}</strong>
    </div>
  );
}

function PackLine({ title, pack }: { title: string; pack: { gallons: number; drums: number; pails: number } }) {
  return (
    <div className="line" style={{ marginTop: 8 }}>
      <strong>{title}</strong>
      <span>{pack.gallons} gal · {pack.drums} × 55-gal drum · {pack.pails} × 5-gal pail</span>
    </div>
  );
}
