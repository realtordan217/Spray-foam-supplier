"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { FULFILLMENT, WARRANTY_SPECS, type CalculatorId } from "@/lib/calc";
import { US_STATES } from "@/lib/normalize";

type ContactMemory = {
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  fulfillment: string;
};

type CalcResponse = {
  ok?: boolean;
  paywalled?: boolean;
  error?: string;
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

function loadContact(): ContactMemory {
  if (typeof window === "undefined") {
    return { fullName: "", companyName: "", email: "", phone: "", fulfillment: FULFILLMENT.delivery };
  }
  try {
    const raw = localStorage.getItem(CONTACT_KEY);
    if (!raw) return { fullName: "", companyName: "", email: "", phone: "", fulfillment: FULFILLMENT.delivery };
    const parsed = JSON.parse(raw) as ContactMemory;
    return {
      fullName: parsed.fullName || "",
      companyName: parsed.companyName || "",
      email: parsed.email || "",
      phone: parsed.phone || "",
      fulfillment: parsed.fulfillment === FULFILLMENT.pickup ? FULFILLMENT.pickup : FULFILLMENT.delivery,
    };
  } catch {
    return { fullName: "", companyName: "", email: "", phone: "", fulfillment: FULFILLMENT.delivery };
  }
}

function num(value: string): number {
  return Number(value);
}

export function CalculatorApp() {
  const [tab, setTab] = useState<CalculatorId>("poleBarn");
  const [error, setError] = useState("");
  const [gateOpen, setGateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [usageLabel, setUsageLabel] = useState("Free Calculation 1 of 5");
  const [paywalled, setPaywalled] = useState(false);
  const [response, setResponse] = useState<CalcResponse | null>(null);

  const [lengthFt, setLengthFt] = useState("");
  const [widthFt, setWidthFt] = useState("");
  const [wallHeightFt, setWallHeightFt] = useState("");
  const [pitch, setPitch] = useState<"low" | "steep">("low");
  const [coverage, setCoverage] = useState<"wallsRoof" | "walls" | "roof">("wallsRoof");
  const [foam, setFoam] = useState<"openCell" | "closedCell">("closedCell");
  const [thicknessChoice, setThicknessChoice] = useState("2");
  const [customThickness, setCustomThickness] = useState("");
  const [split, setSplit] = useState(false);
  const [wallThickness, setWallThickness] = useState("2");
  const [roofThickness, setRoofThickness] = useState("3");
  const [wastePct, setWastePct] = useState("10");

  const [roofSqFt, setRoofSqFt] = useState("");
  const [density, setDensity] = useState<"2.8" | "3.0">("2.8");
  const [roofThicknessIn, setRoofThicknessIn] = useState("1.5");
  const [coating, setCoating] = useState<"silicone" | "acrylic" | "polyurea">("silicone");
  const [coatingMils, setCoatingMils] = useState("20");
  const [primerNeeded, setPrimerNeeded] = useState(false);
  const [primer, setPrimer] = useState<"gp" | "metal">("gp");

  const [warranty, setWarranty] = useState<"10" | "15" | "20">("10");
  const [warrantyCoating, setWarrantyCoating] = useState<"silicone" | "acrylic">("silicone");
  const [warrantySqFt, setWarrantySqFt] = useState("");
  const [warrantyDensity, setWarrantyDensity] = useState<"2.8" | "3.0">("2.8");
  const [warrantyPrimer, setWarrantyPrimer] = useState(false);
  const [warrantyPrimerKind, setWarrantyPrimerKind] = useState<"gp" | "metal">("gp");
  const [warrantyWaste, setWarrantyWaste] = useState("10");

  const [wallSqFt, setWallSqFt] = useState("");
  const [atticSqFt, setAtticSqFt] = useState("");
  const [atticFoam, setAtticFoam] = useState<"openCell" | "closedCell">("openCell");
  const [atticThickness, setAtticThickness] = useState("3.5");
  const [atticWaste, setAtticWaste] = useState("10");

  const [contact, setContact] = useState<ContactMemory>({
    fullName: "",
    companyName: "",
    email: "",
    phone: "",
    fulfillment: FULFILLMENT.delivery,
  });
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("IL");
  const [zip, setZip] = useState("");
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
    split, wallThickness, roofThickness, wastePct, roofSqFt, density, roofThicknessIn, coating,
    coatingMils, primerNeeded, primer, warranty, warrantySqFt, warrantyCoating, warrantyDensity,
    warrantyPrimer, warrantyPrimerKind, warrantyWaste, wallSqFt, atticSqFt, atticFoam, atticThickness, atticWaste,
  ]);

  function openGate() {
    setError("");
    setResponse(null);
    const missing = Object.values(inputs).some((value) => typeof value === "number" && !Number.isFinite(value));
    if (missing) {
      setError("Enter the measurements before calculating.");
      return;
    }
    const remembered = loadContact();
    setContact(remembered);
    setStreet("");
    setCity("");
    setState("IL");
    setZip("");
    setGateOpen(true);
    if (remembered.email && remembered.phone) {
      void refreshUsage(remembered.email, remembered.phone);
    }
  }

  async function refreshUsage(email: string, phone: string) {
    try {
      const res = await fetch("/api/usage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, phone }),
      });
      const data = (await res.json()) as { label?: string; paywalled?: boolean };
      if (data.label) setUsageLabel(data.label);
      if (data.paywalled) {
        setPaywalled(true);
        setGateOpen(false);
      }
    } catch {
      // Usage check is informational; the calculate call still enforces the limit.
    }
  }

  async function submitCalculation(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/calculate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          requestId: crypto.randomUUID(),
          calculator: tab,
          inputs,
          ...contact,
          street,
          city,
          state,
          zip,
          website,
        }),
      });
      const data = (await res.json()) as CalcResponse;
      if (res.status === 402 || data.paywalled) {
        setPaywalled(true);
        setGateOpen(false);
        setUsageLabel("Free calculations used");
        return;
      }
      if (!res.ok || !data.result) {
        setError(data.error || "Could not calculate. Check the job details and try again.");
        return;
      }
      localStorage.setItem(
        CONTACT_KEY,
        JSON.stringify({
          fullName: contact.fullName,
          companyName: contact.companyName,
          email: contact.email,
          phone: contact.phone,
          fulfillment: contact.fulfillment,
        }),
      );
      setUsageLabel(data.label || usageLabel);
      setResponse(data);
      setGateOpen(false);
      window.setTimeout(() => {
        document.getElementById("calc-result")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    } catch {
      setError("Network problem. Try again or call (877) 362-6552.");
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
          <a className="phone" href="tel:+12175538661">
            <span>Direct to Dan</span>
            217-553-8661
          </a>
        </div>
      </header>

      <section className="hero">
        <h1>Job-site material calculator</h1>
        <p>
          Get square feet, board feet, sets, drums, and pails. No material prices are shown here.
          Each free calculation sends the takeoff to Dan for a quote with shipping and tax.
        </p>
        <div className="usage">{usageLabel}</div>
      </section>

      <nav className="tabs" aria-label="Calculators">
        {TABS.map((item) => (
          <button
            key={item.id}
            className={tab === item.id ? "tab active" : "tab"}
            onClick={() => {
              setTab(item.id);
              setResponse(null);
              setError("");
            }}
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
        <section className="card">
          {tab === "poleBarn" ? (
            <>
              <h2>Pole Barn Foam Calculator</h2>
              <p className="lede">Wall sq ft uses the full perimeter. Roof deck adds 2 ft of width for overhangs.</p>
              <div className="grid">
                <div className="two">
                  <label className="field"><span>Length (ft)</span><input inputMode="decimal" value={lengthFt} onChange={(e) => setLengthFt(e.target.value)} /></label>
                  <label className="field"><span>Width (ft)</span><input inputMode="decimal" value={widthFt} onChange={(e) => setWidthFt(e.target.value)} /></label>
                </div>
                <label className="field"><span>Exterior Wall Height (ft)</span><input inputMode="decimal" value={wallHeightFt} onChange={(e) => setWallHeightFt(e.target.value)} /></label>
                <div>
                  <label className="field"><span>Roof Pitch</span></label>
                  <div className="choices">
                    <button type="button" className={pitch === "low" ? "choice active" : "choice"} onClick={() => setPitch("low")}>4/12 or less</button>
                    <button type="button" className={pitch === "steep" ? "choice active" : "choice"} onClick={() => setPitch("steep")}>Steeper than 4/12</button>
                  </div>
                </div>
                {pitch === "steep" ? <p className="note">Steeper than 4/12 needs a custom roof check before the roof deck quantity is final.</p> : null}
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
              <p className="lede">Foam sets use 3,200 board feet per set. Coating gallons are planning estimates.</p>
              <div className="grid">
                <label className="field"><span>Roof area (sq ft)</span><input inputMode="decimal" value={roofSqFt} onChange={(e) => setRoofSqFt(e.target.value)} /></label>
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
                <label className="field"><span>Roof area (sq ft)</span><input inputMode="decimal" value={warrantySqFt} onChange={(e) => setWarrantySqFt(e.target.value)} /></label>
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

          {error && !gateOpen ? <p className="error" style={{ marginTop: 12 }}>{error}</p> : null}
          <button className="primary" style={{ marginTop: 14 }} type="button" onClick={openGate}>Calculate Materials</button>
        </section>
      )}

      {response?.result ? <ResultCard response={response} /> : null}

      <footer className="footer">
        <p>The Spray Foam Supplier · TheSprayFoamSupplier.com · Call (877) 362-6552 · Direct to Dan: 217-553-8661</p>
        <p>Warehouse pickup: 136 Judd, Glenarm, IL. Quantities are planning takeoffs. Dan confirms the material quote, shipping, and tax.</p>
      </footer>

      <nav className="dock" aria-label="Calculator tabs">
        {TABS.map((item) => (
          <button
            key={item.id}
            className={tab === item.id ? "active" : ""}
            type="button"
            onClick={() => {
              setTab(item.id);
              setResponse(null);
              setError("");
              setPaywalled(false);
            }}
          >
            {item.short}
          </button>
        ))}
      </nav>

      {gateOpen ? (
        <div className="gate-backdrop">
          <form className="gate" onSubmit={submitCalculation}>
            <h2>Send this takeoff for a quote</h2>
            <p className="lede">Enter the job details to reveal the material list. {usageLabel}.</p>
            <div className="grid">
              <label className="field"><span>Full Name</span><input value={contact.fullName} onChange={(e) => setContact({ ...contact, fullName: e.target.value })} required autoComplete="name" /></label>
              <label className="field"><span>Phone Number</span><input value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} required autoComplete="tel" inputMode="tel" /></label>
              <label className="field"><span>Email Address</span><input type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} required autoComplete="email" /></label>
              <label className="field"><span>Company Name (optional)</span><input value={contact.companyName} onChange={(e) => setContact({ ...contact, companyName: e.target.value })} autoComplete="organization" /></label>
              <label className="field"><span>Job Site Street</span><input value={street} onChange={(e) => setStreet(e.target.value)} required autoComplete="street-address" /></label>
              <div className="two">
                <label className="field"><span>City</span><input value={city} onChange={(e) => setCity(e.target.value)} required /></label>
                <label className="field"><span>State</span>
                  <select value={state} onChange={(e) => setState(e.target.value)}>
                    {US_STATES.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </label>
              </div>
              <label className="field"><span>ZIP</span><input value={zip} onChange={(e) => setZip(e.target.value)} required inputMode="numeric" /></label>
              <div className="choices stack">
                <button type="button" className={contact.fulfillment === FULFILLMENT.delivery ? "choice active" : "choice"} onClick={() => setContact({ ...contact, fulfillment: FULFILLMENT.delivery })}>Delivery (LTL Freight or Full Truckload)</button>
                <button type="button" className={contact.fulfillment === FULFILLMENT.pickup ? "choice active" : "choice"} onClick={() => setContact({ ...contact, fulfillment: FULFILLMENT.pickup })}>Warehouse Pickup — 136 Judd, Glenarm, IL</button>
              </div>
              <input className="hp" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
              <p className="fine">Submitting sends your contact details and this material takeoff to The Spray Foam Supplier so Dan can prepare a quote with shipping and tax. Job site address is required for each new calculation.</p>
              {error ? <p className="error">{error}</p> : null}
              <div className="actions">
                <button className="primary" disabled={busy} type="submit">{busy ? "Calculating…" : "Reveal Material List"}</button>
                <button className="secondary" type="button" onClick={() => setGateOpen(false)}>Back</button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function ResultCard({ response }: { response: CalcResponse }) {
  const result = response.result || {};
  const lines = Array.isArray(result.lines) ? (result.lines as { name: string; quantity: string; detail: string }[]) : [];
  return (
    <section className="result" id="calc-result">
      <p className="banner">{response.confirmation}</p>
      <div className="usage">{response.label}</div>
      <p className="fine" style={{ marginTop: 8 }}>Job site: {response.jobAddress}</p>
      <div className="metrics" style={{ marginTop: 12 }}>
        {"wallSqFt" in result ? <Metric label="Wall sq ft" value={String(result.wallSqFt)} /> : null}
        {"roofSqFt" in result ? <Metric label="Roof sq ft" value={String(result.roofSqFt)} /> : null}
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
