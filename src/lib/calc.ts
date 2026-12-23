export const FREE_LIMIT = 5;

export const YIELD_BOARD_FEET = {
  openCell: 15000,
  closedCell: 4000,
  roofing: 3000,
} as const;

export const RATED_YIELD_BOARD_FEET = {
  openCell: 16000,
  closedCell: 4500,
} as const;

export const COATING_SOLIDS = {
  silicone: 0.94,
  acrylic: 0.64,
  polyurea: 1,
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
export type WarrantyYears = "5" | "10" | "15" | "20";
export type RoofSystem = "spf" | "singlePly" | "bur" | "metal";
export type CalculatorId = "poleBarn" | "roofing" | "warranty" | "wallsAttic" | "wholeHouse";

export const CALCULATOR_NAMES: Record<CalculatorId, string> = {
  poleBarn: "Pole Barn Foam Calculator",
  roofing: "SPF Roofing & Coating Takeoff",
  warranty: "Roof Warranty-Spec Builder",
  wallsAttic: "Wall & Attic Foam Yield Estimator",
  wholeHouse: "Whole House & Commercial Bid",
};

export const WARRANTY_LABELS: Record<WarrantyYears, string> = {
  "5": "5-Year",
  "10": "10-Year",
  "15": "15-Year",
  "20": "20-Year",
};

export const SPF_WARRANTY_SPECS: Record<
  WarrantyYears,
  { foamInches: number; silicone: number; polyurea: number; acrylic: number }
> = {
  "5": { foamInches: 1, silicone: 20, polyurea: 20, acrylic: 25 },
  "10": { foamInches: 1, silicone: 20, polyurea: 20, acrylic: 25 },
  "15": { foamInches: 1.5, silicone: 25, polyurea: 25, acrylic: 30 },
  "20": { foamInches: 1.5, silicone: 30, polyurea: 30, acrylic: 40 },
};

export const RESTORATION_WARRANTY_SPECS: Record<
  Exclude<RoofSystem, "spf">,
  Partial<Record<WarrantyYears, { silicone: number; polyurea: number; acrylic: number }>>
> = {
  singlePly: {
    "5": { silicone: 21, polyurea: 21, acrylic: 28 },
    "10": { silicone: 28, polyurea: 28, acrylic: 32 },
    "15": { silicone: 35, polyurea: 35, acrylic: 40 },
    "20": { silicone: 42, polyurea: 42, acrylic: 48 },
  },
  bur: {
    "5": { silicone: 21, polyurea: 21, acrylic: 28 },
    "10": { silicone: 28, polyurea: 28, acrylic: 32 },
    "15": { silicone: 35, polyurea: 35, acrylic: 40 },
    "20": { silicone: 42, polyurea: 42, acrylic: 48 },
  },
  metal: {
    "10": { silicone: 21, polyurea: 21, acrylic: 24 },
    "15": { silicone: 28, polyurea: 28, acrylic: 28 },
    "20": { silicone: 35, polyurea: 35, acrylic: 36 },
  },
};

export function warrantyYearsFor(system: RoofSystem): WarrantyYears[] {
  return system === "metal" ? ["10", "15", "20"] : ["5", "10", "15", "20"];
}

export function warrantyCoatingMils(system: RoofSystem, years: WarrantyYears, coating: CoatingKind): number | null {
  if (system === "spf") return SPF_WARRANTY_SPECS[years][coating];
  const row = RESTORATION_WARRANTY_SPECS[system][years];
  return row ? row[coating] : null;
}

export function warrantyFoamInches(system: RoofSystem, years: WarrantyYears): number {
  return system === "spf" ? SPF_WARRANTY_SPECS[years].foamInches : 0;
}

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
  return rise === 0 ? "0/12 (Flat)" : `${rise}/12`;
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

export function theoreticalGallonsPerSquare(kind: CoatingKind, mils: number): number {
  return (mils * 100) / (1604 * COATING_SOLIDS[kind]);
}

export function coatingGallons(
  sqFt: number,
  kind: CoatingKind,
  mils: number,
  wastePct: number,
): number {
  const squares = sqFt / 100;
  return squares * theoreticalGallonsPerSquare(kind, mils) * wasteMultiplier(wastePct);
}

export function primerGallons(sqFt: number, wastePct: number): number {
  return (sqFt / 100) * 0.5 * wasteMultiplier(wastePct);
}

export function coatingLabel(kind: CoatingKind): string {
  if (kind === "silicone") return "GreenSil 100 Silicone";
  if (kind === "acrylic") return "GreenCoat HB-BB Acrylic";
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
      ? "GreenCoat HB-BB Acrylic Coating (55 gal drum)"
      : "GreenCoat HB-BB Acrylic Coating (5 gal pail)";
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
  const roofFootprintSqFt = input.lengthFt * input.widthFt;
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
  const pitchNote = `Roof deck area is adjusted for ${pitchLabel(input.pitch)} pitch.`;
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
  warrantyNotes?: string[];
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
    "Coating gallons start from UltraTite theoretical coverage: dry mils × 100 / (1604 × solids by volume). GreenSil 100 is 94% solids, GreenTuff is 100%, and GreenCoat HB-BB is 64%. The waste factor adds material for texture, overspray, container residue, and applicator technique, especially over SPF. Primer gallons, when selected, remain a planning estimate of about 0.5 gal per 100 sq ft. Drum and pail counts are rounded up so the job has enough material.";

  return {
    calculator: warrantyLabel ? "warranty" : "roofing",
    roofSqFt: round(roofDeckSqFt, 1),
    roofFootprintSqFt: round(input.roofSqFt, 1),
    pitchRise: input.pitch,
    pitchFactor,
    pitchLabel: selectedPitch,
    pitchNote: `Roof deck area is adjusted for ${pitchLabel(input.pitch)} pitch.`,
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
  roofSystem: RoofSystem;
  roofSqFt: number;
  pitch: Pitch;
  coating: CoatingKind;
  density: RoofDensity;
  primerNeeded: boolean;
  primer: PrimerKind;
  wastePct: number;
};

export function warrantyNotes(system: RoofSystem, coating: CoatingKind): string[] {
  const notes = ["All systems require an adhesion test. Consult UltraTite for details."];
  if (coating === "polyurea") {
    notes.push("GreenTuff Poly: seam and fastener treatment is not required.");
  } else {
    notes.push("Seams and penetrations: 16 dm GreenCoat FG in a 4-inch-wide strip. This seam treatment applies to silicone and acrylic only.");
  }
  if (system === "spf") {
    notes.push("SPF primer: see the full specification. Contact a local representative or 832-827-2925.");
  } else if (system === "singlePly") {
    notes.push("Single ply primer: GreenPrime SP is optional or TBD based on the adhesion test.");
  } else if (system === "bur") {
    notes.push("BUR/Asphaltic: silicone over BUR requires a minimum of 1 gal/square of GreenCoat BB in addition to the required silicone dry mils.");
  } else {
    notes.push("Metal: primer is required on rusted areas. See the full specification for more details.");
  }
  notes.push("Coating gallons are theoretical coverage plus the waste factor for texture, overspray, and job-site loss.");
  return notes;
}

export function calculateWarranty(input: WarrantyInput): RoofingResult {
  const mils = warrantyCoatingMils(input.roofSystem, input.warranty, input.coating);
  if (mils == null) {
    throw new Error("That warranty term is not listed for this roof system.");
  }
  const label = `${WARRANTY_LABELS[input.warranty]} ${input.roofSystem === "spf" ? "SPF" : input.roofSystem === "singlePly" ? "Single Ply" : input.roofSystem === "bur" ? "BUR/Asphaltic" : "Metal"}`;
  const foamInches = warrantyFoamInches(input.roofSystem, input.warranty);
  const result = calculateRoofing(
    {
      roofSqFt: input.roofSqFt,
      pitch: input.pitch,
      density: input.density,
      thicknessIn: foamInches || 1,
      coating: input.coating,
      coatingMils: mils,
      primerNeeded: false,
      primer: input.primer,
      wastePct: input.wastePct,
    },
    label,
  );
  const notes = warrantyNotes(input.roofSystem, input.coating);
  if (input.roofSystem !== "spf") {
    const coatingOnlyLines = result.lines.filter((line) => line.name !== result.primaryMaterial);
    result.boardFeet = 0;
    result.setsExact = 0;
    result.setsWhole = 0;
    result.thicknessIn = 0;
    result.primaryMaterial = coatingLabel(input.coating);
    result.primaryQuantity = `${result.coatingPack.gallons} gal`;
    result.lines = coatingOnlyLines.length ? coatingOnlyLines : result.lines;
    result.specs = [
      `Warranty target: ${label}`,
      `Roof footprint: ${input.roofSqFt} sq ft`,
      `Pitch: ${result.pitchLabel}`,
      `Roof deck: ${result.roofSqFt} sq ft`,
      `Coating: ${coatingLabel(input.coating)} at ${mils} mils DFT`,
      `Waste: ${input.wastePct}%`,
    ].join(" | ");
    result.breakdown = result.lines.map((line) => `${line.name}: ${line.quantity} (${line.detail})`).join("; ");
  }
  if (input.roofSystem === "bur" && input.coating === "silicone") {
    const squares = result.roofSqFt / 100;
    const gallons = round(squares * 1 * wasteMultiplier(input.wastePct), 2);
    const pack = packageGallons(gallons);
    result.lines.push({
      name: "GreenCoat BB",
      quantity: `${pack.gallons} gal`,
      detail: `Minimum 1 gal/square over BUR for silicone systems, plus ${input.wastePct}% waste (${packageQuantity(pack)})`,
    });
    result.extraMaterials = [...result.extraMaterials, { name: "GreenCoat BB", quantity: `${pack.gallons} gal` }];
    result.breakdown = result.lines.map((line) => `${line.name}: ${line.quantity} (${line.detail})`).join("; ");
  }
  result.estimateNote = notes.join(" ");
  result.warrantyNotes = notes;
  return result;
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
