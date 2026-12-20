export const FREE_LIMIT = 5;

export const YIELD_BOARD_FEET = {
  openCell: 17000,
  closedCell: 4500,
  roofing: 3200,
} as const;

export const R_VALUE_PER_INCH = {
  openCell: 3.7,
  closedCell: 7.25,
} as const;

export const PRIMARY_MATERIAL = {
  openCell: "Open Cell Spray Foam (0.5 lb)",
  closedCell: "Closed Cell Spray Foam (2.0 lb HFO)",
  roofing28: "2.8 lb Roofing Foam",
  roofing30: "3.0 lb Roofing Foam",
} as const;

export const FULFILLMENT = {
  delivery: "Delivery (LTL Freight or Full Truckload)",
  pickup: "Pickup available in Illinois and Texas — LTL loads shipped daily",
} as const;

export type FoamKind = "openCell" | "closedCell";
export type RoofDensity = "2.8" | "3.0";
export type CoatingKind = "silicone" | "acrylic" | "polyurea";
export type PrimerKind = "gp" | "metal";
export type Coverage = "wallsRoof" | "walls" | "roof";
export type Pitch = number;
export const DEFAULT_POLE_BARN_PITCH = 4;
export const DEFAULT_FLAT_ROOF_PITCH = 0;
export const POLE_BARN_ROOF_OVERHANG_FT = 2;
export type WarrantyYears = "10" | "15" | "20";
export type CalculatorId = "poleBarn" | "roofing" | "warranty" | "wallsAttic" | "wholeHouse";

export const CALCULATOR_NAMES: Record<CalculatorId, string> = {
  poleBarn: "Pole Barn Foam Calculator",
  roofing: "SPF Roofing & Coating Takeoff",
  warranty: "Roof Warranty-Spec Builder",
  wallsAttic: "Wall & Attic Foam Yield Estimator",
  wholeHouse: "Whole House & Commercial Bid",
};

export const WARRANTY_SPECS: Record<
  WarrantyYears,
  { foamInches: number; coatingMils: number; label: string }
> = {
  "10": { foamInches: 1.5, coatingMils: 20, label: "10-Year" },
  "15": { foamInches: 1.5, coatingMils: 25, label: "15-Year" },
  "20": { foamInches: 2.0, coatingMils: 30, label: "20-Year" },
};

export type PackageBreakdown = {
  gallons: number;
  drums: number;
  pails: number;
  purchaseGallons: number;
};

export type MaterialLine = {
  name: string;
  quantity: string;
  detail: string;
};

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function wasteMultiplier(wastePct: number): number {
  return 1 + wastePct / 100;
}

export function pitchSlopeFactor(rise: number): number {
  return round(Math.sqrt(1 + (rise / 12) ** 2), 3);
}

export function pitchLabel(rise: number): string {
  const factor = pitchSlopeFactor(rise).toFixed(3);
  return rise === 0 ? `0/12 Flat — ${factor}×` : `${rise}/12 · ${factor}×`;
}

export function isRoofPitch(value: unknown): value is Pitch {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 24;
}

export const isPoleBarnPitch = isRoofPitch;

export function boardFeet(sqFt: number, thicknessIn: number, wastePct: number): number {
  return sqFt * thicknessIn * wasteMultiplier(wastePct);
}

export function setsFromBoardFeet(totalBoardFeet: number, yieldPerSet: number) {
  const exact = totalBoardFeet / yieldPerSet;
  const whole = totalBoardFeet <= 0 ? 0 : Math.ceil(exact - 1e-9);
  return { exact: round(exact, 2), whole, exactRaw: exact };
}

export function packageGallons(gallons: number): PackageBreakdown {
  const safe = Math.max(0, gallons);
  let drums = Math.floor((safe + 1e-9) / 55);
  const remainder = safe - drums * 55;
  let pails = remainder <= 1e-9 ? 0 : Math.ceil(remainder / 5 - 1e-9);
  if (pails >= 11) {
    drums += 1;
    pails = 0;
  }
  return {
    gallons: round(safe, 2),
    drums,
    pails,
    purchaseGallons: drums * 55 + pails * 5,
  };
}

export function coatingGallons(
  sqFt: number,
  kind: CoatingKind,
  mils: number,
  wastePct: number,
): number {
  const squares = sqFt / 100;
  const basePer20 =
    kind === "acrylic" ? 3.0 : 1.5;
  return squares * basePer20 * (mils / 20) * wasteMultiplier(wastePct);
}

export function primerGallons(sqFt: number, wastePct: number): number {
  return (sqFt / 100) * 0.5 * wasteMultiplier(wastePct);
}

export function coatingLabel(kind: CoatingKind): string {
  if (kind === "silicone") return "GreenSil 100 Silicone";
  if (kind === "acrylic") return "GreenCoat Acrylic";
  return "GreenTuff Polyurea";
}

export function primerLabel(kind: PrimerKind): string {
  return kind === "metal" ? "GreenPrime Metal" : "GreenPrime GP";
}

export function coatingFormName(kind: CoatingKind, pack: "drum" | "pail"): string | null {
  if (kind === "silicone") {
    return pack === "drum" ? "GreenSil 100 Silicone (55 gal drum)" : "GreenSil 100 Silicone (5 gal pail)";
  }
  if (kind === "acrylic") {
    return pack === "drum"
      ? "GreenCoat Acrylic Coating (55 gal drum)"
      : "GreenCoat Acrylic Coating (5 gal pail)";
  }
  return null;
}

export function primerFormName(kind: PrimerKind, pack: "drum" | "pail"): string {
  if (kind === "metal") {
    return pack === "drum" ? "GreenPrime Metal Primer (55 gal drum)" : "GreenPrime Metal Primer (5 gal pail)";
  }
  return pack === "drum" ? "GreenPrime GP Primer (55 gal drum)" : "GreenPrime GP Primer (5 gal pail)";
}

function packageQuantity(pack: PackageBreakdown): string {
  const parts: string[] = [];
  if (pack.drums > 0) parts.push(`${pack.drums} drum${pack.drums === 1 ? "" : "s"}`);
  if (pack.pails > 0) parts.push(`${pack.pails} pail${pack.pails === 1 ? "" : "s"}`);
  if (parts.length === 0) return "0 pails";
  return parts.join(" + ");
}

export type PoleBarnInput = {
  lengthFt: number;
  widthFt: number;
  wallHeightFt: number;
  pitch: Pitch;
  coverage: Coverage;
  foam: FoamKind;
  wallThicknessIn: number;
  roofThicknessIn: number;
  wastePct: number;
  openingSqFt?: number;
};

export type PoleBarnResult = {
  calculator: "poleBarn";
  wallSqFt: number;
  grossWallSqFt: number;
  openingSqFt: number;
  roofSqFt: number;
  roofFootprintSqFt: number;
  pitchRise: number;
  pitchFactor: number;
  pitchLabel: string;
  totalSqFt: number;
  wallThicknessIn: number;
  roofThicknessIn: number;
  boardFeet: number;
  setsExact: number;
  setsWhole: number;
  rValueWall: number | null;
  rValueRoof: number | null;
  yieldPerSet: number;
  primaryMaterial: string;
  primaryQuantity: string;
  pitchNote: string | null;
  lines: MaterialLine[];
  specs: string;
  breakdown: string;
};

export function calculatePoleBarn(input: PoleBarnInput): PoleBarnResult {
  const grossWallSqFt = (2 * input.lengthFt + 2 * input.widthFt) * input.wallHeightFt;
  const openingSqFt = Math.max(0, input.openingSqFt ?? 0);
  const wallSqFt = Math.max(0, grossWallSqFt - (input.coverage === "roof" ? 0 : openingSqFt));
  const roofFootprintSqFt = (input.widthFt + POLE_BARN_ROOF_OVERHANG_FT) * input.lengthFt;
  const pitchFactor = pitchSlopeFactor(input.pitch);
  const roofSqFt = roofFootprintSqFt * pitchFactor;
  const useWalls = input.coverage !== "roof";
  const useRoof = input.coverage !== "walls";
  const totalSqFt = (useWalls ? wallSqFt : 0) + (useRoof ? roofSqFt : 0);
  const rawBoardFeet =
    (useWalls ? wallSqFt * input.wallThicknessIn : 0) +
    (useRoof ? roofSqFt * input.roofThicknessIn : 0);
  const totalBoardFeet = rawBoardFeet * wasteMultiplier(input.wastePct);
  const yieldPerSet = input.foam === "openCell" ? YIELD_BOARD_FEET.openCell : YIELD_BOARD_FEET.closedCell;
  const sets = setsFromBoardFeet(totalBoardFeet, yieldPerSet);
  const rPerInch = input.foam === "openCell" ? R_VALUE_PER_INCH.openCell : R_VALUE_PER_INCH.closedCell;
  const primaryMaterial = input.foam === "openCell" ? PRIMARY_MATERIAL.openCell : PRIMARY_MATERIAL.closedCell;
  const coverageLabel =
    input.coverage === "wallsRoof" ? "Walls & Roof Deck" : input.coverage === "walls" ? "Walls Only" : "Roof Deck Only";
  const selectedPitch = pitchLabel(input.pitch);
  const pitchNote = `Roof deck area = horizontal footprint × ${pitchFactor.toFixed(3)} slope factor for ${input.pitch}/12 pitch.`;
  const specs = [
    `${input.lengthFt} ft L x ${input.widthFt} ft W x ${input.wallHeightFt} ft walls`,
    `Pitch: ${selectedPitch}`,
    `Coverage: ${coverageLabel}`,
    useWalls ? `Wall thickness: ${input.wallThicknessIn} in` : null,
    useRoof ? `Roof thickness: ${input.roofThicknessIn} in` : null,
    useWalls && openingSqFt > 0 ? `Window/door deductions: ${round(openingSqFt, 1)} sq ft` : null,
    `Waste: ${input.wastePct}%`,
  ]
    .filter(Boolean)
    .join(" | ");
  const breakdown = [
    `Wall sq ft: ${round(wallSqFt, 1)}`,
    openingSqFt > 0 ? `Openings deducted: ${round(openingSqFt, 1)} sq ft` : null,
    `Roof pitch: ${selectedPitch}`,
    `Roof deck sq ft: ${round(roofSqFt, 1)}`,
    `Covered sq ft: ${round(totalSqFt, 1)}`,
    `Board feet with waste: ${round(totalBoardFeet, 1)}`,
    `Sets: ${sets.exact} exact, ${sets.whole} whole`,
  ]
    .filter(Boolean)
    .join("; ");

  return {
    calculator: "poleBarn",
    wallSqFt: round(wallSqFt, 1),
    grossWallSqFt: round(grossWallSqFt, 1),
    openingSqFt: round(useWalls ? openingSqFt : 0, 1),
    roofSqFt: round(roofSqFt, 1),
    roofFootprintSqFt: round(roofFootprintSqFt, 1),
    pitchRise: input.pitch,
    pitchFactor,
    pitchLabel: selectedPitch,
    totalSqFt: round(totalSqFt, 1),
    wallThicknessIn: input.wallThicknessIn,
    roofThicknessIn: input.roofThicknessIn,
    boardFeet: round(totalBoardFeet, 1),
    setsExact: sets.exact,
    setsWhole: sets.whole,
    rValueWall: useWalls ? round(input.wallThicknessIn * rPerInch, 2) : null,
    rValueRoof: useRoof ? round(input.roofThicknessIn * rPerInch, 2) : null,
    yieldPerSet,
    primaryMaterial,
    primaryQuantity: `${sets.whole} sets`,
    pitchNote,
    lines: [
      {
        name: primaryMaterial,
        quantity: `${sets.whole} sets`,
        detail: `${round(totalBoardFeet, 1)} board feet with ${input.wastePct}% waste (${sets.exact} sets exact)`,
      },
    ],
    specs,
    breakdown,
  };
}

export type RoofingInput = {
  roofSqFt: number;
  pitch: Pitch;
  density: RoofDensity;
  thicknessIn: number;
  coating: CoatingKind;
  coatingMils: number;
  primerNeeded: boolean;
  primer: PrimerKind;
  wastePct: number;
};

export type RoofingResult = {
  calculator: "roofing" | "warranty";
  roofSqFt: number;
  roofFootprintSqFt: number;
  pitchRise: number;
  pitchFactor: number;
  pitchLabel: string;
  pitchNote: string;
  density: RoofDensity;
  thicknessIn: number;
  coating: CoatingKind;
  coatingMils: number;
  boardFeet: number;
  setsExact: number;
  setsWhole: number;
  coatingPack: PackageBreakdown;
  primerPack: PackageBreakdown | null;
  primaryMaterial: string;
  primaryQuantity: string;
  secondaryMaterial: string | null;
  secondaryQuantity: string | null;
  extraMaterials: { name: string; quantity: string }[];
  lines: MaterialLine[];
  specs: string;
  breakdown: string;
  warrantyLabel: string | null;
  estimateNote: string;
};

function roofingPrimary(density: RoofDensity): string {
  return density === "3.0" ? PRIMARY_MATERIAL.roofing30 : PRIMARY_MATERIAL.roofing28;
}

function coatingLines(kind: CoatingKind, pack: PackageBreakdown): MaterialLine[] {
  const label = coatingLabel(kind);
  return [
    {
      name: label,
      quantity: `${pack.gallons} gal`,
      detail: `${packageQuantity(pack)} planning package (${pack.purchaseGallons} gal purchased)`,
    },
  ];
}

function formExtras(
  coating: CoatingKind,
  coatingPack: PackageBreakdown,
  primerNeeded: boolean,
  primer: PrimerKind,
  primerPack: PackageBreakdown | null,
): {
  secondaryMaterial: string | null;
  secondaryQuantity: string | null;
  extraMaterials: { name: string; quantity: string }[];
} {
  const extras: { name: string; quantity: string }[] = [];
  let secondaryMaterial: string | null = null;
  let secondaryQuantity: string | null = null;

  const coatingDrumName = coatingFormName(coating, "drum");
  const coatingPailName = coatingFormName(coating, "pail");
  if (coatingDrumName && coatingPailName) {
    if (coatingPack.drums > 0) {
      secondaryMaterial = coatingDrumName;
      secondaryQuantity = `${coatingPack.drums} drum${coatingPack.drums === 1 ? "" : "s"}`;
      if (coatingPack.pails > 0) {
        extras.push({
          name: coatingPailName,
          quantity: `${coatingPack.pails} pail${coatingPack.pails === 1 ? "" : "s"}`,
        });
      }
    } else {
      secondaryMaterial = coatingPailName;
      secondaryQuantity = `${coatingPack.pails} pail${coatingPack.pails === 1 ? "" : "s"}`;
    }
  }

  if (primerNeeded && primerPack) {
    const primerPackChoice = primerPack.drums > 0 ? "drum" : "pail";
    const primerName = primerFormName(primer, primerPackChoice);
    const primerQty =
      primerPackChoice === "drum"
        ? `${primerPack.drums} drum${primerPack.drums === 1 ? "" : "s"}${primerPack.pails ? ` + ${primerPack.pails} pail${primerPack.pails === 1 ? "" : "s"}` : ""}`
        : `${primerPack.pails} pail${primerPack.pails === 1 ? "" : "s"}`;
    if (!secondaryMaterial) {
      secondaryMaterial = primerName;
      secondaryQuantity = primerQty;
    } else {
      extras.push({ name: primerName, quantity: primerQty });
    }
    if (primerPack.drums > 0 && primerPack.pails > 0) {
      extras.push({
        name: primerFormName(primer, "pail"),
        quantity: `${primerPack.pails} pail${primerPack.pails === 1 ? "" : "s"}`,
      });
    }
  }

  return { secondaryMaterial, secondaryQuantity, extraMaterials: extras };
}

export function calculateRoofing(input: RoofingInput, warrantyLabel: string | null = null): RoofingResult {
  const pitchFactor = pitchSlopeFactor(input.pitch);
  const roofDeckSqFt = input.roofSqFt * pitchFactor;
  const selectedPitch = pitchLabel(input.pitch);
  const totalBoardFeet = boardFeet(roofDeckSqFt, input.thicknessIn, input.wastePct);
  const sets = setsFromBoardFeet(totalBoardFeet, YIELD_BOARD_FEET.roofing);
  const coatingPack = packageGallons(coatingGallons(roofDeckSqFt, input.coating, input.coatingMils, input.wastePct));
  const primerPack = input.primerNeeded ? packageGallons(primerGallons(roofDeckSqFt, input.wastePct)) : null;
  const primaryMaterial = roofingPrimary(input.density);
  const mapped = formExtras(input.coating, coatingPack, input.primerNeeded, input.primer, primerPack);
  const lines: MaterialLine[] = [
    {
      name: primaryMaterial,
      quantity: `${sets.whole} sets`,
      detail: `${round(totalBoardFeet, 1)} board feet at ${input.thicknessIn} in with ${input.wastePct}% waste (${sets.exact} sets exact)`,
    },
    ...coatingLines(input.coating, coatingPack),
  ];
  if (primerPack) {
    lines.push({
      name: primerLabel(input.primer),
      quantity: `${primerPack.gallons} gal`,
      detail: `${packageQuantity(primerPack)} planning package (${primerPack.purchaseGallons} gal purchased)`,
    });
  }
  const specs = [
    warrantyLabel ? `Warranty target: ${warrantyLabel}` : null,
    `Roof footprint: ${input.roofSqFt} sq ft`,
    `Pitch: ${selectedPitch}`,
    `Roof deck: ${round(roofDeckSqFt, 1)} sq ft`,
    `Foam: ${primaryMaterial} at ${input.thicknessIn} in`,
    `Coating: ${coatingLabel(input.coating)} at ${input.coatingMils} mils DFT`,
    input.primerNeeded ? `Primer: ${primerLabel(input.primer)}` : "Primer: none",
    `Waste: ${input.wastePct}%`,
  ]
    .filter(Boolean)
    .join(" | ");
  const breakdown = lines.map((line) => `${line.name}: ${line.quantity} (${line.detail})`).join("; ");
  const estimateNote =
    "Coating and primer gallons are planning estimates: about 1.5 gal per 100 sq ft per 20 mils of silicone, about 3.0 gal per 100 sq ft for a two-coat acrylic system at 20 mils, about 1.5 gal per 100 sq ft per 20 mils of polyurea, and about 0.5 gal per 100 sq ft for primer. Waste is included. Drum and pail counts are rounded up so the job has enough material.";

  return {
    calculator: warrantyLabel ? "warranty" : "roofing",
    roofSqFt: round(roofDeckSqFt, 1),
    roofFootprintSqFt: round(input.roofSqFt, 1),
    pitchRise: input.pitch,
    pitchFactor,
    pitchLabel: selectedPitch,
    pitchNote: `Roof deck area = horizontal footprint × ${pitchFactor.toFixed(3)} slope factor for ${input.pitch}/12 pitch.`,
    density: input.density,
    thicknessIn: input.thicknessIn,
    coating: input.coating,
    coatingMils: input.coatingMils,
    boardFeet: round(totalBoardFeet, 1),
    setsExact: sets.exact,
    setsWhole: sets.whole,
    coatingPack,
    primerPack,
    primaryMaterial,
    primaryQuantity: `${sets.whole} sets`,
    secondaryMaterial: mapped.secondaryMaterial,
    secondaryQuantity: mapped.secondaryQuantity,
    extraMaterials: mapped.extraMaterials,
    lines,
    specs,
    breakdown,
    warrantyLabel,
    estimateNote,
  };
}

export type WarrantyInput = {
  warranty: WarrantyYears;
  roofSqFt: number;
  pitch: Pitch;
  coating: "silicone" | "acrylic";
  density: RoofDensity;
  primerNeeded: boolean;
  primer: PrimerKind;
  wastePct: number;
};

export function calculateWarranty(input: WarrantyInput): RoofingResult {
  const spec = WARRANTY_SPECS[input.warranty];
  return calculateRoofing(
    {
      roofSqFt: input.roofSqFt,
      pitch: input.pitch,
      density: input.density,
      thicknessIn: spec.foamInches,
      coating: input.coating,
      coatingMils: spec.coatingMils,
      primerNeeded: input.primerNeeded,
      primer: input.primer,
      wastePct: input.wastePct,
    },
    spec.label,
  );
}

export type WallsAtticInput = {
  wallSqFt: number;
  atticSqFt: number;
  foam: FoamKind;
  thicknessIn: number;
  wastePct: number;
};

export type WallsAtticResult = {
  calculator: "wallsAttic";
  wallSqFt: number;
  atticSqFt: number;
  totalSqFt: number;
  thicknessIn: number;
  boardFeet: number;
  rValue: number;
  setsExact: number;
  setsWhole: number;
  primaryMaterial: string;
  primaryQuantity: string;
  lines: MaterialLine[];
  specs: string;
  breakdown: string;
};

export function calculateWallsAttic(input: WallsAtticInput): WallsAtticResult {
  const totalSqFt = input.wallSqFt + input.atticSqFt;
  const totalBoardFeet = boardFeet(totalSqFt, input.thicknessIn, input.wastePct);
  const yieldPerSet = input.foam === "openCell" ? YIELD_BOARD_FEET.openCell : YIELD_BOARD_FEET.closedCell;
  const sets = setsFromBoardFeet(totalBoardFeet, yieldPerSet);
  const rPerInch = input.foam === "openCell" ? R_VALUE_PER_INCH.openCell : R_VALUE_PER_INCH.closedCell;
  const primaryMaterial = input.foam === "openCell" ? PRIMARY_MATERIAL.openCell : PRIMARY_MATERIAL.closedCell;
  const specs = [
    `Wall sq ft: ${input.wallSqFt}`,
    `Ceiling/attic sq ft: ${input.atticSqFt}`,
    `Foam: ${primaryMaterial}`,
    `Thickness: ${input.thicknessIn} in`,
    `Waste: ${input.wastePct}%`,
  ].join(" | ");
  const breakdown = `Board feet with waste: ${round(totalBoardFeet, 1)}; R-value: ${round(input.thicknessIn * rPerInch, 2)}; Sets: ${sets.exact} exact, ${sets.whole} whole`;
  return {
    calculator: "wallsAttic",
    wallSqFt: input.wallSqFt,
    atticSqFt: input.atticSqFt,
    totalSqFt: round(totalSqFt, 1),
    thicknessIn: input.thicknessIn,
    boardFeet: round(totalBoardFeet, 1),
    rValue: round(input.thicknessIn * rPerInch, 2),
    setsExact: sets.exact,
    setsWhole: sets.whole,
    primaryMaterial,
    primaryQuantity: `${sets.whole} sets`,
    lines: [
      {
        name: primaryMaterial,
        quantity: `${sets.whole} sets`,
        detail: `${round(totalBoardFeet, 1)} board feet with ${input.wastePct}% waste (${sets.exact} sets exact)`,
      },
    ],
    specs,
    breakdown,
  };
}

export type CalcResult = PoleBarnResult | RoofingResult | WallsAtticResult | import("./whole-house").WholeHouseResult;
