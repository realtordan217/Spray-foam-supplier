import {
  PRIMARY_MATERIAL,
  YIELD_BOARD_FEET,
  boardFeet,
  isRoofPitch,
  pitchLabel,
  pitchSlopeFactor,
  setsFromBoardFeet,
  type FoamKind,
  type MaterialLine,
  type Pitch,
} from "./calc";
import { openingsSqFt, parseOpenings, type OpeningRow } from "./openings";
import {
  ATTICAT_BAGS_PER_1000,
  CELLULOSE_BAGS_PER_1000,
  DEFAULT_EXCLUDED_NOTE,
  bagPrice,
  bagsNeeded,
  battBags,
  pricePerSqFt,
  type ProProfile,
} from "./pro-profile";

export type Framing = "2x4" | "2x6";
export type WallRValue = "14" | "21" | "28";
export type BasementScope = "none" | "framed" | "finished";
export type InteriorKind = "none" | "fiberglass13" | "fiberglass21" | "wool13" | "wool21" | "openCell35" | "openCell55";
export type AtticApplication = "flat" | "roofDeck";
export type AtticProduct = "cellulose" | "atticat" | "foam";

export const ULTRATITE_R_PER_INCH = {
  openCell: 3.8,
  closedCell: 7.1,
} as const;

export const CLOSED_WALL_THICKNESS: Record<WallRValue, number> = {
  "14": 2,
  "21": 3,
  "28": 4.25,
};

export const OPEN_WALL_THICKNESS: Record<WallRValue, number> = {
  "14": 3.5,
  "21": 5.5,
  "28": 7.25,
};

export const CLOSED_ROOF_THICKNESS: Record<string, number> = {
  "30": 4.5,
  "37": 5.5,
  "47": 7,
  "60": 9,
};

export const OPEN_ROOF_THICKNESS: Record<string, number> = {
  "38": 10,
  "49": 13,
};

export type WholeHouseInput = {
  lengthFt: number;
  widthFt: number;
  wallHeightFt: number;
  garageSqFt: number;
  basementScope: BasementScope;
  basementHeightFt: number;
  basementPerimeterFt: number;
  finishedBasementSqFt: number;
  rimJoists: boolean;
  rimJoistLf: number;
  foam: FoamKind;
  framing: Framing;
  wallRValue: WallRValue;
  deductOpenings: boolean;
  openings: OpeningRow[];
  interior: InteriorKind;
  interiorSqFt: number;
  atticRemove: boolean;
  atticRemoveSqFt: number;
  atticApplication: AtticApplication;
  atticProduct: AtticProduct;
  atticRValue: string;
  atticFoam: FoamKind;
  atticSqFt: number;
  pitch: Pitch;
  excludedNote: string;
  wastePct: number;
};

export type RetailLine = {
  name: string;
  detail: string;
  amount: number;
};

export type WholeHouseResult = {
  calculator: "wholeHouse";
  wallSqFt: number;
  openingSqFt: number;
  basementSqFt: number;
  rimJoistSqFt: number;
  atticSqFt: number;
  roofSqFt: number;
  atticApplication: AtticApplication;
  pitchLabel: string;
  wallThicknessIn: number;
  wallRLabel: string;
  boardFeet: number;
  openCellBoardFeet: number;
  closedCellBoardFeet: number;
  setsExact: number;
  setsWhole: number;
  primaryMaterial: string;
  primaryQuantity: string;
  warnings: string[];
  excludedNote: string;
  wastePct: number;
  lines: MaterialLine[];
  retailLines: RetailLine[];
  retailSubtotal: number;
  specs: string;
  breakdown: string;
};

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function wallThicknessFor(foam: FoamKind, rValue: WallRValue): number {
  return foam === "closedCell" ? CLOSED_WALL_THICKNESS[rValue] : OPEN_WALL_THICKNESS[rValue];
}

export function wallWarnings(foam: FoamKind, framing: Framing, rValue: WallRValue): string[] {
  const warnings: string[] = [];
  const thickness = wallThicknessFor(foam, rValue);
  const cavity = framing === "2x4" ? 3.5 : 5.5;
  if (foam === "closedCell" && framing === "2x4" && rValue === "28") {
    warnings.push('R-28 closed cell needs 4.25" and will not fit a 2×4 (3.5") cavity.');
  }
  if (foam === "openCell" && rValue === "14" && framing === "2x4") {
    warnings.push('2×4 open cell maxes at R-13 per CCRR-0620. R-14 / R-13 uses 3.5" in a 2×4 cavity.');
  }
  if (foam === "openCell" && rValue === "28") {
    warnings.push('R-28 open cell needs 7.25" and exceeds a 2×6 (5.5") cavity.');
  }
  if (thickness > cavity + 1e-9 && !warnings.length) {
    warnings.push(`Selected thickness ${thickness}" exceeds the ${framing} cavity.`);
  }
  return warnings;
}

export function roofDeckThickness(foam: FoamKind, rValue: string): number | null {
  if (foam === "closedCell") return CLOSED_ROOF_THICKNESS[rValue] ?? null;
  return OPEN_ROOF_THICKNESS[rValue] ?? null;
}

export function flatFoamThickness(foam: FoamKind, rValue: string): number {
  const r = Number(rValue);
  const perInch = foam === "closedCell" ? ULTRATITE_R_PER_INCH.closedCell : ULTRATITE_R_PER_INCH.openCell;
  return round(r / perInch, 2);
}

function foamSets(totalBoardFeet: number, foam: FoamKind) {
  const yieldPerSet = foam === "openCell" ? YIELD_BOARD_FEET.openCell : YIELD_BOARD_FEET.closedCell;
  return setsFromBoardFeet(totalBoardFeet, yieldPerSet);
}

export function calculateWholeHouse(input: WholeHouseInput, profile: ProProfile): WholeHouseResult {
  const perimeter = 2 * (input.lengthFt + input.widthFt);
  const grossWall = perimeter * input.wallHeightFt + Math.max(0, input.garageSqFt);
  const openingSqFt = input.deductOpenings ? openingsSqFt(input.openings) : 0;
  const basementPerimeter = input.basementPerimeterFt > 0 ? input.basementPerimeterFt : perimeter;
  let basementSqFt = 0;
  if (input.basementScope === "framed") basementSqFt = basementPerimeter * input.basementHeightFt;
  if (input.basementScope === "finished") {
    basementSqFt = input.finishedBasementSqFt > 0 ? input.finishedBasementSqFt : basementPerimeter * input.basementHeightFt;
  }
  const rimJoistSqFt = input.rimJoists ? (input.rimJoistLf > 0 ? input.rimJoistLf : basementPerimeter) : 0;
  const wallSqFt = Math.max(0, grossWall + basementSqFt + rimJoistSqFt - openingSqFt);
  const wallThicknessIn = wallThicknessFor(input.foam, input.wallRValue);
  const warnings = wallWarnings(input.foam, input.framing, input.wallRValue);
  const wallBoardFeet = boardFeet(wallSqFt, wallThicknessIn, input.wastePct);

  let interiorBoardFeet = 0;
  const lines: MaterialLine[] = [];
  const retailLines: RetailLine[] = [];
  const labor = profile.laborRate;

  const wallSets = foamSets(wallBoardFeet, input.foam);
  const wallMaterial = input.foam === "openCell" ? PRIMARY_MATERIAL.openCell : PRIMARY_MATERIAL.closedCell;
  const wallRate = input.foam === "openCell" ? profile.openCellRate : profile.closedCellRate;
  lines.push({
    name: `${wallMaterial} exterior walls`,
    quantity: `${wallSets.whole} sets`,
    detail: `${round(wallSqFt, 1)} sq ft at ${wallThicknessIn}" · ${round(wallBoardFeet, 1)} board feet with ${input.wastePct}% waste`,
  });
  retailLines.push({
    name: `Exterior wall ${input.foam === "openCell" ? "open cell" : "closed cell"} foam`,
    detail: `${round(wallBoardFeet, 1)} bd ft × $${wallRate.toFixed(2)}`,
    amount: money(wallBoardFeet * wallRate),
  });

  if (input.interior !== "none" && input.interiorSqFt > 0) {
    if (input.interior === "openCell35" || input.interior === "openCell55") {
      const thickness = input.interior === "openCell35" ? 3.5 : 5.5;
      interiorBoardFeet = boardFeet(input.interiorSqFt, thickness, input.wastePct);
      const sets = foamSets(interiorBoardFeet, "openCell");
      lines.push({
        name: `Interior ${PRIMARY_MATERIAL.openCell}`,
        quantity: `${sets.whole} sets`,
        detail: `${round(input.interiorSqFt, 1)} sq ft at ${thickness}" · ${round(interiorBoardFeet, 1)} board feet with waste`,
      });
      retailLines.push({
        name: `Interior open cell ${thickness}"`,
        detail: `${round(interiorBoardFeet, 1)} bd ft × $${profile.openCellRate.toFixed(2)}`,
        amount: money(interiorBoardFeet * profile.openCellRate),
      });
    } else {
      const spec =
        input.interior === "fiberglass13"
          ? { name: '3.5" Fiberglass Batts (R-13)', price: profile.benchmarks.battR13Price, coverage: profile.benchmarks.battR13Coverage }
          : input.interior === "fiberglass21"
            ? { name: '5.5" Fiberglass Batts (R-21)', price: profile.benchmarks.battR21Price, coverage: profile.benchmarks.battR21Coverage }
            : input.interior === "wool13"
              ? { name: '3.5" Rockwool / Mineral Wool (R-13)', price: profile.benchmarks.woolR13Price, coverage: profile.benchmarks.woolR13Coverage }
              : { name: '5.5" Rockwool / Mineral Wool (R-21)', price: profile.benchmarks.woolR21Price, coverage: profile.benchmarks.woolR21Coverage };
      const bags = battBags(input.interiorSqFt, spec.coverage, input.wastePct);
      const unit = pricePerSqFt(spec.price, spec.coverage);
      lines.push({
        name: spec.name,
        quantity: `${bags.whole} bags`,
        detail: `${round(input.interiorSqFt, 1)} sq ft · ${spec.coverage} sq ft per bag · ${bags.exact} bags exact with waste`,
      });
      retailLines.push({
        name: spec.name,
        detail: `${round(input.interiorSqFt, 1)} sq ft × $${unit.toFixed(2)} material${labor ? ` + $${labor.toFixed(2)} labor` : ""}`,
        amount: money(input.interiorSqFt * (1 + input.wastePct / 100) * (unit + labor)),
      });
    }
  }

  const atticFootprint = input.atticSqFt > 0 ? input.atticSqFt : input.lengthFt * input.widthFt;
  const pitchFactor = pitchSlopeFactor(input.pitch);
  const roofSqFt = input.atticApplication === "roofDeck" ? atticFootprint * pitchFactor : atticFootprint;
  let atticBoardFeet = 0;
  let atticFoam: FoamKind | null = null;

  if (input.atticRemove && input.atticRemoveSqFt > 0) {
    retailLines.push({
      name: "Attic insulation removal",
      detail: `${round(input.atticRemoveSqFt, 1)} sq ft × $${profile.removalRate.toFixed(2)}`,
      amount: money(input.atticRemoveSqFt * profile.removalRate),
    });
    lines.push({
      name: "Attic insulation removal",
      quantity: `${round(input.atticRemoveSqFt, 1)} sq ft`,
      detail: "Existing attic insulation removal before new application",
    });
  }

  if (input.atticApplication === "flat" && input.atticProduct === "cellulose") {
    const per = CELLULOSE_BAGS_PER_1000[input.atticRValue] ?? CELLULOSE_BAGS_PER_1000["49"];
    const bags = bagsNeeded(atticFootprint, per, input.wastePct);
    const price = bagPrice(bags.whole, profile.benchmarks.cellulosePrice, profile.benchmarks.celluloseBulkPrice);
    lines.push({
      name: "Greenfiber INSSANC 25 lb Blown-In Cellulose",
      quantity: `${bags.whole} bags`,
      detail: `R-${input.atticRValue} · ${per} bags / 1,000 sq ft · ${bags.exact} bags exact with waste`,
    });
    retailLines.push({
      name: `Attic cellulose R-${input.atticRValue}`,
      detail: `${bags.whole} bags × $${price.toFixed(2)}${labor ? ` + labor $${labor.toFixed(2)}/sq ft` : ""}`,
      amount: money(bags.whole * price + atticFootprint * (1 + input.wastePct / 100) * labor),
    });
  } else if (input.atticApplication === "flat" && input.atticProduct === "atticat") {
    const per = ATTICAT_BAGS_PER_1000[input.atticRValue] ?? ATTICAT_BAGS_PER_1000["49"];
    const bags = bagsNeeded(atticFootprint, per, input.wastePct);
    const price = bagPrice(bags.whole, profile.benchmarks.atticatPrice, profile.benchmarks.atticatBulkPrice);
    lines.push({
      name: "Owens Corning AttiCat AC01 27.5 lb Blown-In Fiberglass",
      quantity: `${bags.whole} bags`,
      detail: `R-${input.atticRValue} · ${per} bags / 1,000 sq ft · ${bags.exact} bags exact with waste`,
    });
    retailLines.push({
      name: `Attic AttiCat R-${input.atticRValue}`,
      detail: `${bags.whole} bags × $${price.toFixed(2)}${labor ? ` + labor $${labor.toFixed(2)}/sq ft` : ""}`,
      amount: money(bags.whole * price + atticFootprint * (1 + input.wastePct / 100) * labor),
    });
  } else {
    atticFoam = input.atticApplication === "roofDeck" ? input.atticFoam : input.atticFoam;
    const thickness =
      input.atticApplication === "roofDeck"
        ? roofDeckThickness(atticFoam, input.atticRValue)
        : flatFoamThickness(atticFoam, input.atticRValue);
    if (thickness == null) {
      warnings.push("Choose a roof-deck R-value that matches the selected foam type.");
    } else {
      atticBoardFeet = boardFeet(roofSqFt, thickness, input.wastePct);
      const sets = foamSets(atticBoardFeet, atticFoam);
      const material = atticFoam === "openCell" ? PRIMARY_MATERIAL.openCell : PRIMARY_MATERIAL.closedCell;
      const rate = atticFoam === "openCell" ? profile.openCellRate : profile.closedCellRate;
      lines.push({
        name: `${material} attic / roof deck`,
        quantity: `${sets.whole} sets`,
        detail: `${round(roofSqFt, 1)} sq ft at ${thickness}" · ${round(atticBoardFeet, 1)} board feet with waste`,
      });
      retailLines.push({
        name: input.atticApplication === "roofDeck" ? "Roof deck spray foam" : "Flat ceiling spray foam",
        detail: `${round(atticBoardFeet, 1)} bd ft × $${rate.toFixed(2)}`,
        amount: money(atticBoardFeet * rate),
      });
    }
  }

  const openCellBoardFeet =
    (input.foam === "openCell" ? wallBoardFeet : 0) +
    interiorBoardFeet +
    (atticFoam === "openCell" ? atticBoardFeet : 0);
  const closedCellBoardFeet =
    (input.foam === "closedCell" ? wallBoardFeet : 0) + (atticFoam === "closedCell" ? atticBoardFeet : 0);
  const totalBoardFeet = openCellBoardFeet + closedCellBoardFeet;
  const primaryFoam: FoamKind = closedCellBoardFeet >= openCellBoardFeet ? "closedCell" : "openCell";
  const primaryBoardFeet = primaryFoam === "closedCell" ? closedCellBoardFeet : openCellBoardFeet;
  const primarySets = foamSets(primaryBoardFeet || totalBoardFeet, primaryFoam);
  const retailSubtotal = money(retailLines.reduce((sum, line) => sum + line.amount, 0));
  const wallRLabel =
    input.foam === "openCell" && input.wallRValue === "14" ? "R-14 / R-13" : `R-${input.wallRValue}`;
  const excludedNote = input.excludedNote.trim() || DEFAULT_EXCLUDED_NOTE;
  const specs = [
    `${input.lengthFt} ft L × ${input.widthFt} ft W × ${input.wallHeightFt} ft walls`,
    `Foam: ${wallMaterial}`,
    `Framing: ${input.framing}`,
    `Wall target: ${wallRLabel} at ${wallThicknessIn}"`,
    `Openings deducted: ${round(openingSqFt, 1)} sq ft`,
    `Attic: ${input.atticApplication === "roofDeck" ? "roof deck underside" : "flat ceiling"} R-${input.atticRValue}`,
    `Waste: ${input.wastePct}%`,
    excludedNote,
  ].join(" | ");
  const breakdown = lines.map((line) => `${line.name}: ${line.quantity} (${line.detail})`).join("; ");

  return {
    calculator: "wholeHouse",
    wallSqFt: round(wallSqFt, 1),
    openingSqFt: round(openingSqFt, 1),
    basementSqFt: round(basementSqFt, 1),
    rimJoistSqFt: round(rimJoistSqFt, 1),
    atticSqFt: round(atticFootprint, 1),
    roofSqFt: round(roofSqFt, 1),
    atticApplication: input.atticApplication,
    pitchLabel: pitchLabel(input.pitch),
    wallThicknessIn,
    wallRLabel,
    boardFeet: round(totalBoardFeet, 1),
    openCellBoardFeet: round(openCellBoardFeet, 1),
    closedCellBoardFeet: round(closedCellBoardFeet, 1),
    setsExact: primarySets.exact,
    setsWhole: primarySets.whole,
    primaryMaterial: primaryFoam === "openCell" ? PRIMARY_MATERIAL.openCell : PRIMARY_MATERIAL.closedCell,
    primaryQuantity: `${primarySets.whole} sets`,
    warnings,
    excludedNote,
    wastePct: input.wastePct,
    lines,
    retailLines,
    retailSubtotal,
    specs,
    breakdown,
  };
}

export function defaultWholeHouseInput(): WholeHouseInput {
  return {
    lengthFt: 0,
    widthFt: 0,
    wallHeightFt: 0,
    garageSqFt: 0,
    basementScope: "none",
    basementHeightFt: 9,
    basementPerimeterFt: 0,
    finishedBasementSqFt: 0,
    rimJoists: false,
    rimJoistLf: 0,
    foam: "closedCell",
    framing: "2x4",
    wallRValue: "21",
    deductOpenings: false,
    openings: [],
    interior: "none",
    interiorSqFt: 0,
    atticRemove: false,
    atticRemoveSqFt: 0,
    atticApplication: "flat",
    atticProduct: "cellulose",
    atticRValue: "49",
    atticFoam: "closedCell",
    atticSqFt: 0,
    pitch: 4,
    excludedNote: DEFAULT_EXCLUDED_NOTE,
    wastePct: 7,
  };
}

export function parseWholeHouseInput(raw: Record<string, unknown>): { input?: WholeHouseInput; error?: string } {
  const lengthFt = Number(raw.lengthFt);
  const widthFt = Number(raw.widthFt);
  const wallHeightFt = Number(raw.wallHeightFt);
  if (![lengthFt, widthFt, wallHeightFt].every((value) => Number.isFinite(value))) {
    return { error: "Enter house length, width, and wall height in feet." };
  }
  if (lengthFt < 8 || lengthFt > 400 || widthFt < 8 || widthFt > 400 || wallHeightFt < 6 || wallHeightFt > 40) {
    return { error: "Enter house length, width, and wall height in feet." };
  }
  const foam: FoamKind | null = raw.foam === "openCell" || raw.foam === "closedCell" ? raw.foam : null;
  const framing: Framing | null = raw.framing === "2x4" || raw.framing === "2x6" ? raw.framing : null;
  const wallRValue: WallRValue | null = raw.wallRValue === "14" || raw.wallRValue === "21" || raw.wallRValue === "28" ? raw.wallRValue : null;
  const basementScope: BasementScope | null =
    raw.basementScope === "none" || raw.basementScope === "framed" || raw.basementScope === "finished" ? raw.basementScope : null;
  const interior: InteriorKind | null =
    raw.interior === "none" ||
    raw.interior === "fiberglass13" ||
    raw.interior === "fiberglass21" ||
    raw.interior === "wool13" ||
    raw.interior === "wool21" ||
    raw.interior === "openCell35" ||
    raw.interior === "openCell55"
      ? raw.interior
      : null;
  const atticApplication: AtticApplication | null =
    raw.atticApplication === "flat" || raw.atticApplication === "roofDeck" ? raw.atticApplication : null;
  const atticProduct: AtticProduct | null =
    raw.atticProduct === "cellulose" || raw.atticProduct === "atticat" || raw.atticProduct === "foam" ? raw.atticProduct : null;
  const atticFoam: FoamKind | null = raw.atticFoam === "openCell" || raw.atticFoam === "closedCell" ? raw.atticFoam : "closedCell";
  const pitch = isRoofPitch(raw.pitch) ? raw.pitch : isRoofPitch(Number(raw.pitch)) ? Number(raw.pitch) : null;
  const wastePct = Number(raw.wastePct);
  if (!foam || !framing || !wallRValue) return { error: "Choose exterior wall foam, framing, and R-value." };
  if (!basementScope) return { error: "Choose the basement scope." };
  if (!interior) return { error: "Choose interior wall insulation." };
  if (!atticApplication || !atticProduct) return { error: "Choose the attic application." };
  if (pitch === null) return { error: "Choose a roof pitch from 0/12 to 24/12." };
  if (!Number.isFinite(wastePct) || wastePct < 0 || wastePct > 40) return { error: "Waste factor must be between 0 and 40%." };
  const atticRValue = String(raw.atticRValue ?? "");
  if (atticApplication === "roofDeck") {
    if (roofDeckThickness(atticFoam, atticRValue) == null) {
      return { error: "Choose a roof-deck R-value that matches the attic foam type." };
    }
  } else if (!["19", "30", "38", "49", "60"].includes(atticRValue)) {
    return { error: "Choose a flat-ceiling attic R-value." };
  }
  const num = (value: unknown, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  return {
    input: {
      lengthFt,
      widthFt,
      wallHeightFt,
      garageSqFt: Math.max(0, num(raw.garageSqFt)),
      basementScope,
      basementHeightFt: Math.max(1, num(raw.basementHeightFt, 9)),
      basementPerimeterFt: Math.max(0, num(raw.basementPerimeterFt)),
      finishedBasementSqFt: Math.max(0, num(raw.finishedBasementSqFt)),
      rimJoists: raw.rimJoists === true || raw.rimJoists === "yes",
      rimJoistLf: Math.max(0, num(raw.rimJoistLf)),
      foam,
      framing,
      wallRValue,
      deductOpenings: raw.deductOpenings === true || raw.deductOpenings === "yes",
      openings: parseOpenings(raw.openings),
      interior,
      interiorSqFt: Math.max(0, num(raw.interiorSqFt)),
      atticRemove: raw.atticRemove === true || raw.atticRemove === "yes",
      atticRemoveSqFt: Math.max(0, num(raw.atticRemoveSqFt)),
      atticApplication,
      atticProduct: atticApplication === "roofDeck" ? "foam" : atticProduct,
      atticRValue,
      atticFoam,
      atticSqFt: Math.max(0, num(raw.atticSqFt)),
      pitch,
      excludedNote: typeof raw.excludedNote === "string" ? raw.excludedNote.slice(0, 400) : DEFAULT_EXCLUDED_NOTE,
      wastePct,
    },
  };
}
