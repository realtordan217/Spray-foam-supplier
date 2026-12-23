import {
  calculatePoleBarn,
  calculateRoofing,
  calculateWallsAttic,
  calculateWarranty,
  FULFILLMENT,
  isRoofPitch,
  type CalcResult,
  type CalculatorId,
  type CoatingKind,
  type Coverage,
  type FoamKind,
  type PrimerKind,
  type RoofDensity,
  type RoofSystem,
  type WarrantyYears,
  warrantyCoatingMils,
} from "./calc";
import { cleanText, isEmail, normalizeEmail, normalizePhone, US_STATES } from "./normalize";
import { openingsSqFt, parseOpenings } from "./openings";
import { defaultProfile, type ProProfile } from "./pro-profile";
import { calculateWholeHouse, parseWholeHouseInput } from "./whole-house";

export type ContactInput = {
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  emailNorm: string;
  phoneNorm: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  jobAddress: string;
  fulfillment: string;
};

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function inRange(value: number | null, min: number, max: number): value is number {
  return value !== null && value >= min && value <= max;
}

export function parseJobSite(body: Record<string, unknown>): { jobAddress?: string; fulfillment?: string; error?: string } {
  const street = cleanText(body.street, 120);
  const city = cleanText(body.city, 60);
  const state = cleanText(body.state, 2).toUpperCase();
  const zip = cleanText(body.zip, 10);
  const jobSiteAddress = cleanText(body.jobSiteAddress ?? body.jobAddress, 200);
  const fulfillmentRaw = cleanText(body.fulfillment, 80);
  const structuredAddress =
    street.length >= 3 &&
    city.length >= 2 &&
    US_STATES.includes(state as (typeof US_STATES)[number]) &&
    /^\d{5}(-\d{4})?$/.test(zip);
  if (!structuredAddress && jobSiteAddress.length < 8) {
    return { error: "Enter the job site address." };
  }
  return {
    jobAddress: structuredAddress ? `${street}, ${city}, ${state} ${zip}` : jobSiteAddress,
    fulfillment: fulfillmentRaw === FULFILLMENT.pickup ? FULFILLMENT.pickup : FULFILLMENT.delivery,
  };
}

export function parseContact(body: Record<string, unknown>): { contact?: ContactInput; error?: string } {
  const fullName = cleanText(body.fullName, 80);
  const companyName = cleanText(body.companyName, 80);
  const email = cleanText(body.email, 120);
  const phone = cleanText(body.phone, 30);
  const street = cleanText(body.street, 120);
  const city = cleanText(body.city, 60);
  const state = cleanText(body.state, 2).toUpperCase();
  const zip = cleanText(body.zip, 10);
  const jobSiteAddress = cleanText(body.jobSiteAddress ?? body.jobAddress, 200);
  const fulfillmentRaw = cleanText(body.fulfillment, 80);
  if (fullName.length < 2) return { error: "Enter your full name." };
  if (!isEmail(email)) return { error: "Enter a valid email address." };
  const phoneNorm = normalizePhone(phone);
  if (!phoneNorm) return { error: "Enter a 10-digit phone number." };
  const structuredAddress =
    street.length >= 3 &&
    city.length >= 2 &&
    US_STATES.includes(state as (typeof US_STATES)[number]) &&
    /^\d{5}(-\d{4})?$/.test(zip);
  if (!structuredAddress && jobSiteAddress.length < 8) {
    return { error: "Enter the job site address." };
  }
  const fulfillment =
    fulfillmentRaw === FULFILLMENT.pickup ? FULFILLMENT.pickup : FULFILLMENT.delivery;
  const jobAddress = structuredAddress ? `${street}, ${city}, ${state} ${zip}` : jobSiteAddress;
  return {
    contact: {
      fullName,
      companyName,
      email,
      phone,
      emailNorm: normalizeEmail(email),
      phoneNorm,
      street: structuredAddress ? street : jobAddress,
      city: structuredAddress ? city : "",
      state: structuredAddress ? state : "",
      zip: structuredAddress ? zip : "",
      jobAddress,
      fulfillment,
    },
  };
}

function foamKind(value: unknown): FoamKind | null {
  return value === "openCell" || value === "closedCell" ? value : null;
}

export function runCalculator(
  calculator: unknown,
  inputs: unknown,
  profile: ProProfile = defaultProfile(),
): { calculator: CalculatorId; result: CalcResult; inputs: Record<string, unknown> } | { error: string } {
  if (!inputs || typeof inputs !== "object") return { error: "Enter the calculator measurements." };
  const raw = inputs as Record<string, unknown>;
  const waste = num(raw.wastePct);
  if (!inRange(waste, 0, 40)) return { error: "Waste factor must be between 0 and 40%." };

  if (calculator === "poleBarn") {
    const lengthFt = num(raw.lengthFt);
    const widthFt = num(raw.widthFt);
    const wallHeightFt = num(raw.wallHeightFt);
    const wallThicknessIn = num(raw.wallThicknessIn);
    const roofThicknessIn = num(raw.roofThicknessIn);
    const pitch = isRoofPitch(raw.pitch) ? raw.pitch : isRoofPitch(num(raw.pitch)) ? num(raw.pitch) : null;
    const coverage =
      raw.coverage === "wallsRoof" || raw.coverage === "walls" || raw.coverage === "roof"
        ? (raw.coverage as Coverage)
        : null;
    const foam = foamKind(raw.foam);
    if (!inRange(lengthFt, 4, 600) || !inRange(widthFt, 4, 300) || !inRange(wallHeightFt, 4, 60)) {
      return { error: "Enter pole barn length, width, and wall height in feet." };
    }
    if (pitch === null || !coverage || !foam) return { error: "Choose pitch, coverage, and foam type." };
    if (coverage !== "roof" && !inRange(wallThicknessIn, 0.25, 12)) {
      return { error: "Enter a wall foam thickness between 0.25 and 12 inches." };
    }
    if (coverage !== "walls" && !inRange(roofThicknessIn, 0.25, 12)) {
      return { error: "Enter a roof foam thickness between 0.25 and 12 inches." };
    }
    const openings = parseOpenings(raw.openings);
    const openingSqFt = raw.deductOpenings === true || raw.deductOpenings === "yes" ? openingsSqFt(openings) : Math.max(0, num(raw.openingSqFt) ?? 0);
    const parsed = {
      lengthFt,
      widthFt,
      wallHeightFt,
      pitch,
      coverage,
      foam,
      wallThicknessIn: wallThicknessIn ?? 0,
      roofThicknessIn: roofThicknessIn ?? 0,
      wastePct: waste,
      openingSqFt,
      openings,
      deductOpenings: openingSqFt > 0,
    };
    return { calculator: "poleBarn", result: calculatePoleBarn(parsed), inputs: parsed };
  }

  if (calculator === "roofing" || calculator === "warranty") {
    const roofSqFt = num(raw.roofSqFt);
    const pitch = isRoofPitch(raw.pitch) ? raw.pitch : isRoofPitch(num(raw.pitch)) ? num(raw.pitch) : null;
    const density: RoofDensity | null = raw.density === "3.0" || raw.density === "2.8" ? raw.density : null;
    const primerNeeded = raw.primerNeeded === true || raw.primerNeeded === "yes";
    const primer: PrimerKind = raw.primer === "metal" ? "metal" : "gp";
    if (!inRange(roofSqFt, 10, 500000)) return { error: "Enter the roof area in square feet." };
    if (pitch === null) return { error: "Choose a roof pitch from 0/12 to 24/12." };
    if (!density) return { error: "Choose 2.8 lb or 3.0 lb roofing foam." };

    if (calculator === "warranty") {
      const warranty: WarrantyYears | null =
        raw.warranty === "5" || raw.warranty === "10" || raw.warranty === "15" || raw.warranty === "20" ? raw.warranty : null;
      const coating: CoatingKind | null =
        raw.coating === "acrylic" || raw.coating === "silicone" || raw.coating === "polyurea" ? raw.coating : null;
      const roofSystem: RoofSystem =
        raw.roofSystem === "singlePly" || raw.roofSystem === "bur" || raw.roofSystem === "metal" ? raw.roofSystem : "spf";
      if (!warranty || !coating) return { error: "Choose a warranty term and coating." };
      if (warrantyCoatingMils(roofSystem, warranty, coating) == null) {
        return { error: "That warranty term is not listed for this roof system." };
      }
      const parsed = { warranty, roofSystem, roofSqFt, pitch, coating, density, primerNeeded, primer, wastePct: waste };
      return { calculator: "warranty" as const, result: calculateWarranty(parsed), inputs: parsed };
    }

    const thicknessIn = num(raw.thicknessIn);
    const coatingMils = num(raw.coatingMils);
    const coating: CoatingKind | null =
      raw.coating === "silicone" || raw.coating === "acrylic" || raw.coating === "polyurea" ? raw.coating : null;
    if (!inRange(thicknessIn, 0.25, 6)) return { error: "Enter foam thickness between 0.25 and 6 inches." };
    if (!coating) return { error: "Choose a coating system." };
    if (!inRange(coatingMils, 10, 60)) return { error: "Enter a dry film thickness between 10 and 60 mils." };
    const parsed = {
      roofSqFt,
      pitch,
      density,
      thicknessIn,
      coating,
      coatingMils,
      primerNeeded,
      primer,
      wastePct: waste,
    };
    return { calculator: "roofing", result: calculateRoofing(parsed), inputs: parsed };
  }

  if (calculator === "wallsAttic") {
    const wallSqFt = num(raw.wallSqFt);
    const atticSqFt = num(raw.atticSqFt);
    const thicknessIn = num(raw.thicknessIn);
    const foam = foamKind(raw.foam);
    if (!inRange(wallSqFt, 0, 500000) || !inRange(atticSqFt, 0, 500000) || wallSqFt + atticSqFt < 10) {
      return { error: "Enter wall and ceiling/attic square footage." };
    }
    if (!foam) return { error: "Choose open cell or closed cell foam." };
    if (!inRange(thicknessIn, 0.25, 12)) return { error: "Enter foam thickness between 0.25 and 12 inches." };
    const parsed = { wallSqFt, atticSqFt, foam, thicknessIn, wastePct: waste };
    return { calculator: "wallsAttic", result: calculateWallsAttic(parsed), inputs: parsed };
  }

  if (calculator === "wholeHouse") {
    const parsed = parseWholeHouseInput(raw);
    if (!parsed.input) return { error: parsed.error || "Enter the whole-house takeoff." };
    return {
      calculator: "wholeHouse",
      result: calculateWholeHouse(parsed.input, profile),
      inputs: parsed.input as unknown as Record<string, unknown>,
    };
  }

  return { error: "Choose a calculator." };
}
