"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_FLAT_ROOF_PITCH, DEFAULT_POLE_BARN_PITCH, FULFILLMENT, WARRANTY_LABELS, pitchLabel, warrantyCoatingMils, warrantyFoamInches, warrantyYearsFor, type CalculatorId, type CoatingKind, type RoofSystem, type WarrantyYears } from "@/lib/calc";
import { openingsSqFt, type OpeningRow } from "@/lib/openings";
import { defaultProfile, type ProProfile } from "@/lib/pro-profile";
import { runCalculator } from "@/lib/validate";
import { OpeningsEditor } from "./OpeningsEditor";
import { ProSetup } from "./ProSetup";
import { QuoteBuilder, type QuoteDraft } from "./QuoteBuilder";
import { EMPTY_WHOLE_HOUSE, WholeHouseForm, wholeHouseInputs, type PlanFile, type WholeHouseFormState } from "./WholeHouseForm";

type Account = {
  id: string;
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  proPlan?: string;
  proStatus?: string;
};

type ContactMemory = {
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  jobSiteAddress: string;
  fulfillment: string;
};

const PRO_PLANS = {
  monthly: {
    id: "monthly" as const,
    label: "Monthly ($29/mo)",
    price: "$29 / month",
    subscribe: "Subscribe Monthly — $29/mo",
    pay: "Complete Payment ($29.00)",
    href: "https://connect.intuit.com/portal/app/CommerceNetwork/view/scs-v1-d1e7e3f357f84305b1fc37bb5bc55ab54dd75257caba40d0af77156ca368115d44db230d9aef4f03ba3e0793821a00a1-0?locale=EN_US",
  },
  annual: {
    id: "annual" as const,
    label: "Annual ($299/yr — Save $49)",
    price: "$299 / year",
    subscribe: "Subscribe Annual — $299/yr",
    pay: "Complete Payment ($299.00)",
    href: "https://connect.intuit.com/portal/app/CommerceNetwork/view/scs-v1-47829945f58d48c58cd91d85cf7a179339ace61026c04c0f9150d586f6c73e40a301b88fb95f493ca6072256c8701503-0?locale=EN_US",
  },
};

const SOCIAL_LINKS = [
  { label: "YouTube", href: "https://www.youtube.com/@TheLegacyBusinessGroup?sub_confirmation=1" },
  { label: "TikTok", href: "https://www.tiktok.com/@thelegacybusinessgroup" },
  { label: "Facebook", href: "https://www.facebook.com/104248918628198" },
  { label: "TheSprayFoamSupplier.com", href: "https://thesprayfoamsupplier.com" },
  { label: "Contractor Video Marketing", href: "https://legacycontentcreators.com/spray-foam-roofing" },
] as const;

type CalcResponse = {
  ok?: boolean;
  paywalled?: boolean;
  error?: string;
  warning?: string;
  label?: string;
  remaining?: number;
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
  { id: "wholeHouse", label: "Whole House / Commercial Bid", short: "House" },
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
  if (contact.jobSiteAddress.trim().length < 8) return "Enter the job site address.";
  return null;
}

function FollowConnect() {
  return (
    <section className="follow" aria-label="Follow and Connect">
      <h2>Follow & Connect</h2>
      <div className="follow-links">
        {SOCIAL_LINKS.map((item) => (
          <a key={item.href} className="follow-link" href={item.href} target="_blank" rel="noopener noreferrer">
            {item.label}
          </a>
        ))}
      </div>
    </section>
  );
}

export function CalculatorApp() {
  const [tab, setTab] = useState<CalculatorId>("poleBarn");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [usageLabel, setUsageLabel] = useState("5 of 5 Free Uses Left");
  const [paywalled, setPaywalled] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [proOpen, setProOpen] = useState(false);
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  const [proPlan, setProPlan] = useState<"monthly" | "annual">("annual");
  const [paymentReady, setPaymentReady] = useState(false);
  const [proPaused, setProPaused] = useState(false);
  const [proActive, setProActive] = useState(false);
  const [previewPro, setPreviewPro] = useState(false);
  const [canPreviewPro, setCanPreviewPro] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [profile, setProfile] = useState<ProProfile>(defaultProfile());
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [plans, setPlans] = useState<PlanFile[]>([]);
  const [wholeHouse, setWholeHouse] = useState<WholeHouseFormState>(EMPTY_WHOLE_HOUSE);
  const [deductOpenings, setDeductOpenings] = useState(false);
  const [openings, setOpenings] = useState<OpeningRow[]>([]);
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

  const [warranty, setWarranty] = useState<WarrantyYears>("10");
  const [warrantySystem, setWarrantySystem] = useState<RoofSystem>("spf");
  const [warrantyCoating, setWarrantyCoating] = useState<CoatingKind>("silicone");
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
  const proUnlocked = proActive || (previewPro && canPreviewPro);

  useEffect(() => {
    const remembered = loadContact();
    setContact((current) => ({ ...current, jobSiteAddress: remembered.jobSiteAddress, fulfillment: remembered.fulfillment }));
    const rememberedPreview = sessionStorage.getItem("sfs-preview-pro") === "1";
    if (rememberedPreview) setPreviewPro(true);
    void refreshSession(rememberedPreview);
  }, []);

  async function refreshSession(preview = previewPro) {
    try {
      const res = await fetch("/api/auth/me");
      const data = (await res.json()) as {
        user?: Account | null;
        remaining?: number;
        paywalled?: boolean;
        label?: string;
        proActive?: boolean;
        proStatus?: string;
        canPreviewPro?: boolean;
      };
      if (data.user) {
        setAccount(data.user);
        setContact((current) => ({
          ...current,
          fullName: data.user?.fullName || "",
          companyName: data.user?.companyName || "",
          email: data.user?.email || "",
          phone: data.user?.phone || "",
        }));
        if (data.label) setUsageLabel(data.label);
        setPaywalled(Boolean(data.paywalled));
        setProActive(Boolean(data.proActive));
        setProPaused(data.proStatus === "paused");
        const allowedPreview = Boolean(data.canPreviewPro);
        setCanPreviewPro(allowedPreview);
        const previewOn = allowedPreview && preview;
        if (!allowedPreview) {
          setPreviewPro(false);
          sessionStorage.removeItem("sfs-preview-pro");
        }
        if (data.proActive || previewOn) {
          void loadProfile(Boolean(data.proActive) ? false : previewOn);
        }
      } else {
        setAccount(null);
        setProPaused(false);
        setProActive(false);
        setPreviewPro(false);
        setCanPreviewPro(false);
      }
    } catch {
      setAccount(null);
      setProPaused(false);
      setProActive(false);
      setCanPreviewPro(false);
    } finally {
      setAuthReady(true);
    }
  }

  async function loadProfile(preview: boolean) {
    try {
      const res = await fetch("/api/pro/profile", { headers: preview ? { "x-pro-preview": "1" } : undefined });
      const data = (await res.json()) as { profile?: ProProfile };
      if (data.profile) setProfile(data.profile);
    } catch {
      /* keep defaults */
    }
  }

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
        deductOpenings: proUnlocked && deductOpenings,
        openings: proUnlocked && deductOpenings ? openings : [],
        openingSqFt: proUnlocked && deductOpenings ? openingsSqFt(openings) : 0,
      };
    }
    if (tab === "wholeHouse") {
      return wholeHouseInputs(wholeHouse);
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
        roofSystem: warrantySystem,
        density: warrantyDensity,
        primerNeeded: false,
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
    coatingMils, primerNeeded, primer, warranty, warrantySystem, warrantySqFt, warrantyPitch, warrantyCoating, warrantyDensity,
    warrantyPrimer, warrantyPrimerKind, warrantyWaste, wallSqFt, atticSqFt, atticFoam, atticThickness, atticWaste,
    proUnlocked, deductOpenings, openings, wholeHouse,
  ]);

  const preview = useMemo(() => {
    if (tab === "wholeHouse" && !proUnlocked) return null;
    const calculated = runCalculator(tab, inputs, profile);
    return "error" in calculated ? null : calculated.result;
  }, [tab, inputs, profile, proUnlocked]);
  function scrollTo(node: HTMLElement | null) {
    node?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function switchTab(next: CalculatorId) {
    setTab(next);
    setResponse(null);
    setError("");
    setPaywalled(false);
    window.setTimeout(() => scrollTo(measureRef.current), 40);
  }

  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    setAuthError("");
    setBusy(true);
    try {
      const res = await fetch(authMode === "signup" ? "/api/auth/signup" : "/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fullName: contact.fullName,
          companyName: contact.companyName,
          email: contact.email,
          phone: contact.phone,
          password,
        }),
      });
      const data = (await res.json()) as { error?: string; user?: Account };
      if (!res.ok || !data.user) {
        setAuthError(data.error || "Could not sign in.");
        return;
      }
      setPassword("");
      await refreshSession();
    } catch {
      setAuthError("Network problem. Call (877) 362-6552.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    localStorage.removeItem(CONTACT_KEY);
    setContact(EMPTY_CONTACT);
    setAccount(null);
    setPaywalled(false);
    setProOpen(false);
    setShowcaseOpen(false);
    setPaymentReady(false);
    setProPaused(false);
    setProActive(false);
    setPreviewPro(false);
    setCanPreviewPro(false);
    sessionStorage.removeItem("sfs-preview-pro");
    setSetupOpen(false);
    setQuoteOpen(false);
    setPlans([]);
    setResponse(null);
    setUsageLabel("5 of 5 Free Uses Left");
  }

  function openSubscribe(plan: "monthly" | "annual") {
    setProPlan(plan);
    setPaymentReady(false);
    setShowcaseOpen(false);
    setProOpen(true);
  }

  function localResult(jobAddress: string, warning?: string): CalcResponse | null {
    const calculated = runCalculator(tab, inputs, profile);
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

    if (tab === "wholeHouse" && !proUnlocked) {
      setShowcaseOpen(true);
      setError("Whole House & Commercial Bid is included with Pro.");
      return;
    }
    const calculated = runCalculator(tab, inputs, profile);
    if ("error" in calculated) {
      setError(calculated.error);
      scrollTo(measureRef.current);
      return;
    }

    if (!account) {
      setError("Create a free account or sign in before calculating.");
      return;
    }
    if (paywalled && !proActive) {
      setProOpen(true);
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
        headers: {
          "content-type": "application/json",
          ...(previewPro ? { "x-pro-preview": "1" } : {}),
        },
        body: JSON.stringify({
          requestId: crypto.randomUUID(),
          calculator: tab,
          inputs,
          ...contact,
          jobSiteAddress: contact.jobSiteAddress,
          website,
          previewPro,
        }),
      });
      const data = (await res.json()) as CalcResponse;
      if (res.status === 402 || data.paywalled) {
        if (tab === "wholeHouse" && !proActive) {
          setShowcaseOpen(true);
          setError(data.error || "Whole House & Commercial Bid is included with Pro.");
          return;
        }
        setPaywalled(true);
        setUsageLabel("0 of 5 Free Uses Left");
        setProOpen(true);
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
      localStorage.setItem(CONTACT_KEY, JSON.stringify({ ...contact, jobSiteAddress: contact.jobSiteAddress }));
      if (typeof data.remaining === "number") {
        setUsageLabel(`${data.remaining} of 5 Free Uses Left`);
      } else {
        setUsageLabel(data.label || usageLabel);
      }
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
      const res = await fetch("/api/pro-request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ note: proNote, website, plan: proPlan }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setProMessage(data.error || "Could not save the Pro request.");
        return;
      }
      setProMessage(data.message || "Pro request saved.");
      setPaymentReady(true);
    } catch {
      setProMessage("Network problem. Call (877) 362-6552.");
    } finally {
      setBusy(false);
    }
  }

  const warrantyMils = warrantyCoatingMils(warrantySystem, warranty, warrantyCoating);
  const warrantyFoam = warrantyFoamInches(warrantySystem, warranty);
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
        <div className="account-bar">
          <span className="free-badge">{proActive ? "PRO VERSION" : previewPro ? "PREVIEW PRO MODE" : "FREE VERSION"}</span>
          <div className="pro-actions">
            <button className="subscribe" type="button" onClick={() => setProOpen(true)}>Subscribe to Pro ($29/mo)</button>
            <button className="showcase-btn" type="button" onClick={() => setShowcaseOpen(true)}>See What You Get in Pro</button>
            {account ? (
              <button className="showcase-btn" type="button" onClick={() => {
                if (!proUnlocked) {
                  setShowcaseOpen(true);
                  return;
                }
                setSetupOpen(true);
                void loadProfile(previewPro && !proActive);
              }}>Pro Setup</button>
            ) : null}
            {account && !proActive && canPreviewPro ? (
              <button
                className={previewPro ? "subscribe" : "showcase-btn"}
                type="button"
                onClick={() => {
                  const next = !previewPro;
                  setPreviewPro(next);
                  sessionStorage.setItem("sfs-preview-pro", next ? "1" : "0");
                  if (next) void loadProfile(true);
                }}
              >
                {previewPro ? "Preview Pro Mode On" : "Preview Pro Mode"}
              </button>
            ) : null}
          </div>
          {account ? <span className="usage">{proActive ? "Pro access active" : usageLabel}</span> : null}
          {account ? <button className="signout" type="button" onClick={() => void signOut()}>Sign Out</button> : null}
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
          Enter the job measurements to see the materials needed.
          {proUnlocked
            ? " Pro shows your own retail quote totals. Wholesale material prices stay hidden."
            : " No material prices are shown here."}
          {account
            ? " Your account details are already saved. Enter the job site address, then tap Calculate Materials to send the takeoff to The Spray Foam Supplier."
            : " Create a free contractor account or sign in before using the calculators."}
        </p>
        {account ? <div className="usage">{usageLabel}</div> : null}
      </section>

      {proPaused ? (
        <section className="note pro-paused" role="status">
          <p>Pro subscription paused — renew via QuickBooks to restore Pro access</p>
          <div className="pro-actions">
            <a className="subscribe pay-button" href={PRO_PLANS.monthly.href} target="_blank" rel="noopener noreferrer">Subscribe Monthly — $29/mo</a>
            <a className="subscribe pay-button" href={PRO_PLANS.annual.href} target="_blank" rel="noopener noreferrer">Subscribe Annual — $299/yr</a>
          </div>
        </section>
      ) : null}

      {!authReady ? <p className="note">Loading your contractor account…</p> : null}

      {authReady && !account ? (
        <section className="card auth-card">
          <h2>{authMode === "signup" ? "Create Free Account" : "Sign In"}</h2>
          <p className="lede">A free contractor account is required before using the calculators. The 5 free calculations stay with this account.</p>
          <div className="choices">
            <button type="button" className={authMode === "signup" ? "choice active" : "choice"} onClick={() => setAuthMode("signup")}>Create Free Account</button>
            <button type="button" className={authMode === "signin" ? "choice active" : "choice"} onClick={() => setAuthMode("signin")}>Sign In</button>
          </div>
          <form className="grid" onSubmit={submitAuth} style={{ marginTop: 12 }}>
            {authMode === "signup" ? (
              <>
                <label className="field"><span>Full Name</span><input value={contact.fullName} onChange={(e) => setContact({ ...contact, fullName: e.target.value })} autoComplete="name" /></label>
                <label className="field"><span>Company Name</span><input value={contact.companyName} onChange={(e) => setContact({ ...contact, companyName: e.target.value })} autoComplete="organization" /></label>
                <label className="field"><span>Phone Number</span><input value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} autoComplete="tel" inputMode="tel" /></label>
              </>
            ) : null}
            <label className="field"><span>Email Address</span><input type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} autoComplete="email" /></label>
            <label className="field"><span>Password</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={authMode === "signup" ? "new-password" : "current-password"} /></label>
            {authError ? <p className="error" role="alert">{authError}</p> : null}
            <button className="primary" disabled={busy} type="submit">{busy ? "Please wait…" : authMode === "signup" ? "Create Free Account" : "Sign In"}</button>
          </form>
        </section>
      ) : null}

      {account ? (
        <>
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

        <section className="card" ref={measureRef} id="measurements">
          {tab === "poleBarn" ? (
            <>
              <h2>Pole Barn Foam Calculator</h2>
              <p className="lede">Wall sq ft uses the full perimeter. Roof deck uses the enclosed length × width, adjusted for roof pitch. Bidding yields: open cell 15,000 board feet per set, closed cell 4,000.</p>
              <div className="grid">
                <div className="two">
                  <label className="field"><span>Length (ft)</span><input inputMode="decimal" value={lengthFt} onChange={(e) => setLengthFt(e.target.value)} /></label>
                  <label className="field"><span>Width (ft)</span><input inputMode="decimal" value={widthFt} onChange={(e) => setWidthFt(e.target.value)} /></label>
                </div>
                <label className="field"><span>Exterior Wall Height (ft)</span><input inputMode="decimal" value={wallHeightFt} onChange={(e) => setWallHeightFt(e.target.value)} /></label>
                <PitchSelect value={pitch} onChange={setPitch} />
                <p className="note">Roof deck sq ft = length × width, adjusted for {pitchLabel(pitch)} pitch.</p>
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
                {coverage !== "roof" ? (
                  <div className="grid">
                    <h3>Window & Door Deductions</h3>
                    {proUnlocked ? (
                      <>
                        <div className="choices">
                          <button type="button" className={!deductOpenings ? "choice active" : "choice"} onClick={() => setDeductOpenings(false)}>No deductions</button>
                          <button type="button" className={deductOpenings ? "choice active" : "choice"} onClick={() => setDeductOpenings(true)}>Deduct openings</button>
                        </div>
                        {deductOpenings ? <OpeningsEditor rows={openings} onChange={setOpenings} /> : null}
                      </>
                    ) : (
                      <p className="note">Pro subtracts overhead doors, walk doors, and windows from wall foam area before board feet and sets. <button className="showcase-link" type="button" onClick={() => setShowcaseOpen(true)}>See What You Get in Pro</button></p>
                    )}
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

          {tab === "roofing" ? (
            <>
              <h2>SPF Roofing & Coating Takeoff</h2>
              <p className="lede">Enter the enclosed roof footprint. Pitch adjusts that area for the roof slope. GreenSeal 2.8 roofing foam is bid at 3,000 board feet per set.</p>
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
                  <button type="button" className={coating === "acrylic" ? "choice active" : "choice"} onClick={() => setCoating("acrylic")}>GreenCoat HB-BB</button>
                  <button type="button" className={coating === "polyurea" ? "choice active" : "choice"} onClick={() => setCoating("polyurea")}>GreenTuff</button>
                </div>
                <label className="field"><span>Target Dry Film Thickness (mils)</span><input inputMode="decimal" value={coatingMils} onChange={(e) => setCoatingMils(e.target.value)} /></label>
                <div className="choices">
                  {["20", "25", "30", "40"].map((mils) => (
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
              <p className="lede">Pick the roof system, warranty term, and coating. Foam thickness and dry mils fill in from the UltraTite warranty table.</p>
              <div className="grid">
                <div className="choices">
                  {([
                    ["spf", "SPF Roof"],
                    ["singlePly", "Single Ply"],
                    ["bur", "BUR / Asphaltic"],
                    ["metal", "Metal"],
                  ] as const).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={warrantySystem === id ? "choice active" : "choice"}
                      onClick={() => {
                        setWarrantySystem(id);
                        if (id === "metal" && warranty === "5") setWarranty("10");
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="choices">
                  {warrantyYearsFor(warrantySystem).map((years) => (
                    <button key={years} type="button" className={warranty === years ? "choice active" : "choice"} onClick={() => setWarranty(years)}>{years}-Year</button>
                  ))}
                </div>
                <p className="note">
                  {WARRANTY_LABELS[warranty]}: {warrantySystem === "spf" ? `${warrantyFoam}" minimum SPF + ` : ""}{warrantyMils} dm {warrantyCoating === "silicone" ? "GreenSil 100" : warrantyCoating === "acrylic" ? "GreenCoat HB-BB" : "GreenTuff"}.
                </p>
                <label className="field"><span>Roof footprint (sq ft)</span><input inputMode="decimal" value={warrantySqFt} onChange={(e) => setWarrantySqFt(e.target.value)} /></label>
                <PitchSelect value={warrantyPitch} onChange={setWarrantyPitch} />
                <div className="choices">
                  <button type="button" className={warrantyCoating === "silicone" ? "choice active" : "choice"} onClick={() => setWarrantyCoating("silicone")}>GreenSil 100</button>
                  <button type="button" className={warrantyCoating === "polyurea" ? "choice active" : "choice"} onClick={() => setWarrantyCoating("polyurea")}>GreenTuff</button>
                  <button type="button" className={warrantyCoating === "acrylic" ? "choice active" : "choice"} onClick={() => setWarrantyCoating("acrylic")}>GreenCoat HB-BB</button>
                </div>
                {warrantySystem === "spf" ? (
                  <div className="choices">
                    <button type="button" className={warrantyDensity === "2.8" ? "choice active" : "choice"} onClick={() => setWarrantyDensity("2.8")}>2.8 lb Roofing Foam</button>
                    <button type="button" className={warrantyDensity === "3.0" ? "choice active" : "choice"} onClick={() => setWarrantyDensity("3.0")}>3.0 lb Roofing Foam</button>
                  </div>
                ) : null}
                <p className="note">All systems require an adhesion test. Silicone and acrylic seams need 16 dm GreenCoat FG in a 4-inch strip. GreenTuff needs no seam or fastener treatment.</p>
                <label className="field"><span>Waste %</span><input inputMode="decimal" value={warrantyWaste} onChange={(e) => setWarrantyWaste(e.target.value)} /></label>
              </div>
            </>
          ) : null}

          {tab === "wallsAttic" ? (
            <>
              <h2>Wall & Attic Foam Yield Estimator</h2>
              <p className="lede">Enter measured square footage. Bidding yields: open cell 15,000 board feet per set (rated 16,000). Closed cell 4,000 board feet per set (rated 4,500).</p>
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

          {tab === "wholeHouse" ? (
            proUnlocked ? (
              <WholeHouseForm
                state={wholeHouse}
                onChange={setWholeHouse}
                plans={plans}
                onUploadPlan={(file) => {
                  void (async () => {
                    const body = new FormData();
                    body.set("kind", "plan");
                    body.set("file", file);
                    const res = await fetch("/api/pro/files", {
                      method: "POST",
                      headers: previewPro && !proActive ? { "x-pro-preview": "1" } : undefined,
                      body,
                    });
                    const data = (await res.json()) as { file?: PlanFile; error?: string };
                    if (data.file) setPlans((current) => [...current, data.file!]);
                    else setError(data.error || "Could not upload the plan.");
                  })();
                }}
              />
            ) : (
              <>
                <h2>Whole House / Commercial Bid</h2>
                <p className="lede">Pro unlocks plan uploads, the applicator questionnaire, material sets, and a client-ready retail quote.</p>
                <button className="primary" type="button" onClick={() => setShowcaseOpen(true)}>See What You Get in Pro</button>
              </>
            )
          ) : null}
        </section>

      {shownResult?.result ? (
        <div ref={resultRef}>
          <ResultCard response={shownResult} proUnlocked={proUnlocked} profile={profile} />
          {proUnlocked && shownResult.result ? (
            <button className="primary" type="button" style={{ marginTop: 10 }} onClick={() => setQuoteOpen(true)}>
              Build Client Retail Quote
            </button>
          ) : (
            <button className="showcase-banner" type="button" onClick={() => setShowcaseOpen(true)}>
              See What You Get in Pro
            </button>
          )}
        </div>
      ) : null}

      {!paywalled ? (
        <section className="card contact-card" ref={contactRef} id="contact-fields">
          <h2>Job site</h2>
          <p className="lede">Signed in as {account.fullName}. Enter the job site address for this takeoff.</p>
          <form className="grid" onSubmit={submitCalculation}>
            <label className="field"><span>Job Site Address</span><input value={contact.jobSiteAddress} onChange={(e) => setContact({ ...contact, jobSiteAddress: e.target.value })} autoComplete="street-address" /></label>
            <div className="choices stack">
              <button type="button" className={contact.fulfillment === FULFILLMENT.delivery ? "choice active" : "choice"} onClick={() => setContact({ ...contact, fulfillment: FULFILLMENT.delivery })}>Delivery (LTL Freight or Full Truckload)</button>
              <button type="button" className={contact.fulfillment === FULFILLMENT.pickup ? "choice active" : "choice"} onClick={() => setContact({ ...contact, fulfillment: FULFILLMENT.pickup })}>{FULFILLMENT.pickup}</button>
            </div>
            <input className="hp" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
            <p className="fine">Submitting sends your saved account details and this material takeoff to The Spray Foam Supplier so they can prepare a quote with shipping and tax.</p>
            <button className="primary" disabled={busy} type="submit">{busy ? "Calculating…" : "Calculate Materials"}</button>
          </form>
        </section>
      ) : null}

      {!paywalled ? (
        <div className="calc-bar">
          {error ? <p className="error" role="alert">{error}</p> : null}
          {preview ? (
            <button className="materials-jump" type="button" onClick={() => scrollTo(resultRef.current)}>
              Materials needed: {preview.primaryQuantity.replace(/\b1 sets\b/, "1 set")}{preview.boardFeet > 0 ? ` · ${preview.boardFeet} board feet` : ""}
            </button>
          ) : (
            <p className="fine">Enter measurements to see materials needed.</p>
          )}
          <button className="primary" disabled={busy} type="button" onClick={() => void submitCalculation()}>
            {busy ? "Calculating…" : "Calculate Materials"}
          </button>
        </div>
      ) : null}
        </>
      ) : null}

      <footer className="footer">
        <FollowConnect />
        <p>The Spray Foam Supplier · TheSprayFoamSupplier.com · Call (877) 362-6552</p>
        <p>Pickup available in Illinois and Texas — LTL loads shipped daily. Quantities are planning takeoffs. The Spray Foam Supplier will confirm the material quote, shipping, and tax.</p>
      </footer>

      {account ? (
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
      ) : null}

      {setupOpen ? (
        <ProSetup
          previewPro={previewPro && !proActive}
          onClose={() => setSetupOpen(false)}
          onSaved={setProfile}
        />
      ) : null}

      {quoteOpen && shownResult?.result ? (
        <QuoteBuilder
          profile={profile}
          previewPro={previewPro && !proActive}
          draft={quoteDraft(tab, shownResult.result, profile, wholeHouse.wastePct, wholeHouse.excludedNote)}
          onClose={() => setQuoteOpen(false)}
        />
      ) : null}

      {showcaseOpen ? (
        <div className="gate-backdrop">
          <section className="gate showcase" aria-labelledby="pro-showcase-title">
            <h2 id="pro-showcase-title">What You Get in Pro</h2>
            <p className="lede">Built for contractors who need faster takeoffs and customer-ready quotes from the job site.</p>
            <div className="showcase-grid">
              <article className="showcase-card">
                <span className="showcase-icon" aria-hidden="true">PDF</span>
                <h3>Full House & Commercial Plan Uploads</h3>
                <p>Upload full blueprint PDFs or plan images for whole-house and commercial takeoffs. Automatic wall, ceiling, and roof area extraction into an editable material takeoff.</p>
              </article>
              <article className="showcase-card">
                <span className="showcase-icon" aria-hidden="true">−</span>
                <h3>Pole Barn Window & Door Deductions</h3>
                <p>Quickly subtract overhead doors, walk doors, and windows from wall measurements so your material counts stay spot-on.</p>
              </article>
              <article className="showcase-card">
                <span className="showcase-icon" aria-hidden="true">QT</span>
                <h3>Job-Site Client-Ready Retail Quotes</h3>
                <p>Enter your own private retail install pricing for board foot, sq ft, prep, coatings, and tax, then generate a clean customer-ready quote right from the job site.</p>
              </article>
              <article className="showcase-card">
                <span className="showcase-icon" aria-hidden="true">LG</span>
                <h3>Your Company Logo + Logo Design Service</h3>
                <p>Upload your own company logo onto every client quote.</p>
                <a className="showcase-link" href="https://legacycontentcreators.com" target="_blank" rel="noopener noreferrer">
                  Need a Logo? Let Legacy Content Creators Design One
                </a>
              </article>
              <article className="showcase-card">
                <span className="showcase-icon" aria-hidden="true">PH</span>
                <h3>Job-Site Photos on Quotes</h3>
                <p>Snap or upload photos from your phone and embed them directly onto your customer&apos;s branded quote.</p>
              </article>
              <article className="showcase-card">
                <span className="showcase-icon" aria-hidden="true">∞</span>
                <h3>Unlimited Calculations & Faster Field Measuring</h3>
                <p>Unlimited projects with no 5-calculation limit, plus voice-to-dimensions and scan import support. Live iPhone Pro LiDAR scanning is on the Pro mobile roadmap.</p>
              </article>
            </div>
            <div className="plan-grid">
              <article className="plan-card">
                <h3>Monthly Plan — $29 / month</h3>
                <button className="subscribe" type="button" onClick={() => openSubscribe("monthly")}>Subscribe Monthly — $29/mo</button>
                <a className="pay-link" href={PRO_PLANS.monthly.href} target="_blank" rel="noopener noreferrer">Pay Monthly now</a>
              </article>
              <article className="plan-card featured">
                <span className="best-value">Best Value · Save $49</span>
                <h3>Annual Plan — $299 / year</h3>
                <button className="subscribe" type="button" onClick={() => openSubscribe("annual")}>Subscribe Annual — $299/yr</button>
                <a className="pay-link" href={PRO_PLANS.annual.href} target="_blank" rel="noopener noreferrer">Pay Annual now</a>
              </article>
            </div>
            <div className="showcase-cta">
              <button className="primary" type="button" onClick={() => openSubscribe(proPlan)}>
                Subscribe to Pro / Request Pro Access
              </button>
              <button className="secondary" type="button" onClick={() => setShowcaseOpen(false)}>Close</button>
            </div>
          </section>
        </div>
      ) : null}

      {proOpen ? (
        <div className="gate-backdrop">
          <section className="gate">
            <h2>Subscribe to Pro</h2>
            <p className="lede">Unlimited job-site calculations. Your account details are filled in below.</p>
            <div className="choices">
              <button type="button" className={proPlan === "monthly" ? "choice active" : "choice"} onClick={() => setProPlan("monthly")}>Monthly ($29/mo)</button>
              <button type="button" className={proPlan === "annual" ? "choice active" : "choice"} onClick={() => setProPlan("annual")}>Annual ($299/yr — Save $49)</button>
            </div>
            <form className="grid" onSubmit={requestPro} style={{ marginTop: 12 }}>
              <label className="field"><span>Full Name</span><input value={account?.fullName || contact.fullName} readOnly /></label>
              <label className="field"><span>Company Name</span><input value={account?.companyName || contact.companyName} readOnly /></label>
              <label className="field"><span>Phone Number</span><input value={account?.phone || contact.phone} readOnly /></label>
              <label className="field"><span>Email Address</span><input value={account?.email || contact.email} readOnly /></label>
              <label className="field"><span>Note (optional)</span><textarea value={proNote} onChange={(e) => setProNote(e.target.value)} /></label>
              <button className="primary" disabled={busy || !account} type="submit">{account ? "Proceed to Secure Payment" : "Sign in to subscribe"}</button>
              <button className="secondary" type="button" onClick={() => setProOpen(false)}>Close</button>
            </form>
            {proMessage ? <p className="note" style={{ marginTop: 12 }}>{proMessage}</p> : null}
            {paymentReady ? (
              <div className="pay-box">
                <a className="subscribe pay-button" href={PRO_PLANS[proPlan].href} target="_blank" rel="noopener noreferrer">
                  {PRO_PLANS[proPlan].pay}
                </a>
                <p className="fine">Secure checkout powered by QuickBooks Payments (Credit Card or ACH). Once paid, your Pro account is activated.</p>
              </div>
            ) : (
              <p className="fine" style={{ marginTop: 12 }}>
                Or pay now:{" "}
                <a href={PRO_PLANS[proPlan].href} target="_blank" rel="noopener noreferrer">{PRO_PLANS[proPlan].pay}</a>
              </p>
            )}
            <FollowConnect />
          </section>
        </div>
      ) : null}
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

function quoteDraft(
  tab: CalculatorId,
  result: Record<string, unknown>,
  profile: ProProfile,
  wastePct: string,
  excludedNote: string,
): QuoteDraft {
  if (tab === "wholeHouse" && Array.isArray(result.retailLines)) {
    return {
      title: "Whole House & Commercial Bid",
      excludedNote: typeof result.excludedNote === "string" ? result.excludedNote : excludedNote,
      wastePct: typeof result.wastePct === "number" ? result.wastePct : Number(wastePct) || 7,
      lines: result.retailLines as QuoteDraft["lines"],
    };
  }
  const boardFeet = Number(result.boardFeet) || 0;
  const foam = String(result.primaryMaterial || "");
  const rate = tab === "roofing" || tab === "warranty"
    ? profile.roofingRate
    : foam.toLowerCase().includes("open")
      ? profile.openCellRate
      : profile.closedCellRate;
  return {
    title: tab === "poleBarn" ? "Pole Barn Foam Quote" : tab === "wallsAttic" ? "Walls & Attic Foam Quote" : "Roofing Quote",
    wastePct: Number(result.wastePct) || 10,
    lines: [
      {
        name: foam || "Installed spray foam",
        detail: `${boardFeet} bd ft × $${rate.toFixed(2)}`,
        amount: Math.round(boardFeet * rate * 100) / 100,
      },
    ],
  };
}

function ResultCard({ response, proUnlocked, profile }: { response: CalcResponse; proUnlocked: boolean; profile: ProProfile }) {
  const result = response.result || {};
  const lines = Array.isArray(result.lines) ? (result.lines as { name: string; quantity: string; detail: string }[]) : [];
  const warnings = Array.isArray(result.warnings) ? (result.warnings as string[]) : [];
  const retailLines = Array.isArray(result.retailLines)
    ? (result.retailLines as { name: string; detail: string; amount: number }[])
    : proUnlocked && typeof result.boardFeet === "number"
      ? quoteDraft(
          (result.calculator as CalculatorId) || "poleBarn",
          result,
          profile,
          "7",
          "",
        ).lines
      : [];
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
        {"openingSqFt" in result && Number(result.openingSqFt) > 0 ? <Metric label="Openings deducted" value={String(result.openingSqFt)} /> : null}
        {"wallThicknessIn" in result && result.calculator === "wholeHouse" ? <Metric label="Wall thickness" value={`${result.wallThicknessIn}"`} /> : null}
        {"retailSubtotal" in result && proUnlocked ? <Metric label="Client retail total" value={`$${Number(result.retailSubtotal).toFixed(2)}`} /> : null}
        {"pitchLabel" in result && result.calculator !== "wholeHouse" ? <Metric label="Roof pitch" value={String(result.pitchLabel)} /> : null}
        {result.calculator === "wholeHouse" && result.atticApplication === "roofDeck" ? <Metric label="Roof pitch" value={String(result.pitchLabel)} /> : null}
        {"roofFootprintSqFt" in result ? <Metric label="Roof footprint sq ft" value={String(result.roofFootprintSqFt)} /> : null}
        {"roofSqFt" in result && result.calculator !== "wholeHouse" ? <Metric label={"pitchLabel" in result ? "Roof deck sq ft" : "Roof sq ft"} value={String(result.roofSqFt)} /> : null}
        {result.calculator === "wholeHouse" ? <Metric label={result.atticApplication === "roofDeck" ? "Roof deck sq ft" : "Attic sq ft"} value={String(result.roofSqFt)} /> : null}
        {"atticSqFt" in result && result.calculator !== "wholeHouse" ? <Metric label="Attic sq ft" value={String(result.atticSqFt)} /> : null}
        {"totalSqFt" in result ? <Metric label="Total sq ft" value={String(result.totalSqFt)} /> : null}
        {"boardFeet" in result && Number(result.boardFeet) > 0 ? <Metric label="Board feet with waste" value={String(result.boardFeet)} /> : null}
        {"setsExact" in result && Number(result.setsWhole) > 0 ? <Metric label="Exact sets" value={String(result.setsExact)} /> : null}
        {"setsWhole" in result && Number(result.setsWhole) > 0 ? <Metric label="Whole sets" value={String(result.setsWhole)} /> : null}
        {"rValue" in result ? <Metric label="Est. R-value" value={`R-${result.rValue}`} /> : null}
        {"rValueWall" in result && result.rValueWall != null ? <Metric label="Wall R-value" value={`R-${result.rValueWall}`} /> : null}
        {"rValueRoof" in result && result.rValueRoof != null ? <Metric label="Roof R-value" value={`R-${result.rValueRoof}`} /> : null}
        {"thicknessIn" in result && Number(result.thicknessIn) > 0 ? <Metric label="Foam thickness" value={`${result.thicknessIn}"`} /> : null}
        {"coatingMils" in result ? <Metric label="Coating DFT" value={`${result.coatingMils} mils`} /> : null}
      </div>
      {typeof result.pitchNote === "string" ? <p className="note" style={{ marginTop: 12 }}>{result.pitchNote}</p> : null}
      {typeof result.estimateNote === "string" ? <p className="note" style={{ marginTop: 12 }}>{result.estimateNote}</p> : null}
      {warnings.map((warning) => <p className="error" key={warning}>{warning}</p>)}
      {typeof result.excludedNote === "string" ? <p className="note" style={{ marginTop: 12 }}>{result.excludedNote}</p> : null}
      {typeof result.wastePct === "number" && result.calculator === "wholeHouse" ? (
        <p className="note" style={{ marginTop: 12 }}>Waste factor line item: {result.wastePct}% applied to board feet, sets, bags, and the retail quote.</p>
      ) : null}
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
      {proUnlocked && retailLines.length ? (
        <div className="lines">
          <h3>Client-Ready Retail Quote</h3>
          {retailLines.map((line) => (
            <div className="line" key={line.name + line.detail}>
              <strong>{line.name}: ${line.amount.toFixed(2)}</strong>
              <span>{line.detail}</span>
            </div>
          ))}
        </div>
      ) : null}
      {proUnlocked ? (
        <p className="fine" style={{ marginTop: 12 }}>Request Wholesale Material Quote from The Spray Foam Supplier with Calculate Materials. Wholesale dollar prices are never shown.</p>
      ) : null}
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
