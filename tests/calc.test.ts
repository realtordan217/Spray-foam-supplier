import assert from "node:assert/strict";
import test from "node:test";
import {
  calculatePoleBarn,
  calculateRoofing,
  calculateWallsAttic,
  calculateWarranty,
  packageGallons,
  pitchSlopeFactor,
} from "../src/lib/calc.ts";
import { buildFormBody, googleFormLive } from "../src/lib/google-form.ts";
import { hashPassword, verifyPassword } from "../src/lib/auth.ts";
import { effectiveProStatus, extendPaidThrough, hasProAccess } from "../src/lib/pro.ts";
import { canUseProFeatures } from "../src/lib/pro-access.ts";
import { clientIp } from "../src/lib/http.ts";
import { normalizePhone } from "../src/lib/normalize.ts";
import { cleanText } from "../src/lib/normalize.ts";
import { parseContact, parseJobSite, runCalculator } from "../src/lib/validate.ts";
import { calculateWholeHouse, defaultWholeHouseInput, wallThicknessFor } from "../src/lib/whole-house.ts";
import { defaultProfile } from "../src/lib/pro-profile.ts";
import { openingsSqFt } from "../src/lib/openings.ts";

test("pole barn geometry matches the worksheet", () => {
  const result = calculatePoleBarn({
    lengthFt: 40,
    widthFt: 30,
    wallHeightFt: 12,
    pitch: 4,
    coverage: "wallsRoof",
    foam: "openCell",
    wallThicknessIn: 3.5,
    roofThicknessIn: 3.5,
    wastePct: 10,
  });
  assert.equal(result.wallSqFt, 1680);
  assert.equal(result.roofFootprintSqFt, 1200);
  assert.equal(result.pitchFactor, 1.054);
  assert.equal(result.roofSqFt, 1264.8);
  assert.equal(result.totalSqFt, 2944.8);
  assert.equal(result.boardFeet, 11337.5);
  assert.equal(result.setsExact, 0.76);
  assert.equal(result.setsWhole, 1);
  assert.equal(result.rValueWall, 12.95);
  assert.equal(result.primaryMaterial, "Open Cell Spray Foam (0.5 lb)");
});

test("split closed-cell thickness uses separate wall and roof inches", () => {
  const result = calculatePoleBarn({
    lengthFt: 40,
    widthFt: 30,
    wallHeightFt: 12,
    pitch: 6,
    coverage: "wallsRoof",
    foam: "closedCell",
    wallThicknessIn: 2,
    roofThicknessIn: 3,
    wastePct: 10,
  });
  assert.equal(result.pitchFactor, 1.118);
  assert.equal(result.roofFootprintSqFt, 1200);
  assert.equal(result.roofSqFt, 1341.6);
  assert.equal(result.boardFeet, 8123.3);
  assert.equal(result.setsWhole, 3);
  assert.equal(result.rValueWall, 14.5);
  assert.equal(result.rValueRoof, 21.75);
  assert.match(result.pitchLabel, /6\/12/);
  assert.equal(result.primaryMaterial, "Closed Cell Spray Foam (2.0 lb HFO)");
});

test("pole barn roof pitch multipliers match Calculator.net slope factors", () => {
  assert.equal(pitchSlopeFactor(0), 1);
  assert.equal(pitchSlopeFactor(1), 1.003);
  assert.equal(pitchSlopeFactor(4), 1.054);
  assert.equal(pitchSlopeFactor(6), 1.118);
  assert.equal(pitchSlopeFactor(12), 1.414);
  assert.equal(pitchSlopeFactor(24), 2.236);

  const flat = calculatePoleBarn({
    lengthFt: 40,
    widthFt: 30,
    wallHeightFt: 12,
    pitch: 0,
    coverage: "roof",
    foam: "closedCell",
    wallThicknessIn: 0,
    roofThicknessIn: 2,
    wastePct: 0,
  });
  const steep = calculatePoleBarn({
    lengthFt: 40,
    widthFt: 30,
    wallHeightFt: 12,
    pitch: 12,
    coverage: "roof",
    foam: "closedCell",
    wallThicknessIn: 0,
    roofThicknessIn: 2,
    wastePct: 0,
  });
  assert.equal(flat.roofFootprintSqFt, 1200);
  assert.equal(flat.roofSqFt, 1200);
  assert.equal(steep.roofSqFt, 1696.8);
  assert.equal(steep.pitchLabel, "12/12");
  assert.equal(flat.pitchLabel, "0/12 (Flat)");
});

test("roofing takeoff packages silicone and primer", () => {
  const result = calculateRoofing({
    roofSqFt: 2000,
    pitch: 0,
    density: "2.8",
    thicknessIn: 1.5,
    coating: "silicone",
    coatingMils: 20,
    primerNeeded: true,
    primer: "gp",
    wastePct: 10,
  });
  assert.equal(result.boardFeet, 3300);
  assert.equal(result.setsWhole, 2);
  assert.equal(result.coatingPack.gallons, 29.18);
  assert.equal(result.coatingPack.drums, 0);
  assert.equal(result.coatingPack.pails, 6);
  assert.equal(result.primerPack?.gallons, 11);
  assert.equal(result.secondaryMaterial, "GreenSil 100 Silicone (5 gal pail)");
  assert.equal(result.roofSqFt, 2000);
  assert.equal(result.pitchFactor, 1);
});

test("roofing pitch multiplies footprint into deck area and materials", () => {
  const result = calculateRoofing({
    roofSqFt: 2000,
    pitch: 4,
    density: "2.8",
    thicknessIn: 1.5,
    coating: "silicone",
    coatingMils: 20,
    primerNeeded: true,
    primer: "gp",
    wastePct: 10,
  });
  assert.equal(result.pitchFactor, 1.054);
  assert.equal(result.roofFootprintSqFt, 2000);
  assert.equal(result.roofSqFt, 2108);
  assert.equal(result.boardFeet, 3478.2);
  assert.equal(result.setsWhole, 2);
  assert.equal(result.coatingPack.gallons, 30.76);
  assert.equal(result.primerPack?.gallons, 11.59);
});

test("warranty builder applies the 20-year SPF spec", () => {
  const result = calculateWarranty({
    warranty: "20",
    roofSystem: "spf",
    roofSqFt: 2000,
    pitch: 0,
    coating: "silicone",
    density: "2.8",
    primerNeeded: false,
    primer: "gp",
    wastePct: 10,
  });
  assert.equal(result.thicknessIn, 1.5);
  assert.equal(result.coatingMils, 30);
  assert.equal(result.boardFeet, 3300);
  assert.equal(result.setsWhole, 2);
  assert.equal(result.coatingPack.gallons, 43.77);
});

test("warranty builder applies 5-year SPF and 20-year acrylic minimums", () => {
  const five = calculateWarranty({
    warranty: "5",
    roofSystem: "spf",
    roofSqFt: 2000,
    pitch: 0,
    coating: "acrylic",
    density: "2.8",
    primerNeeded: false,
    primer: "gp",
    wastePct: 0,
  });
  assert.equal(five.thicknessIn, 1);
  assert.equal(five.coatingMils, 25);
  const acrylic = calculateWarranty({
    warranty: "20",
    roofSystem: "spf",
    roofSqFt: 2000,
    pitch: 0,
    coating: "acrylic",
    density: "2.8",
    primerNeeded: false,
    primer: "gp",
    wastePct: 0,
  });
  assert.equal(acrylic.coatingMils, 40);
  assert.equal(acrylic.coatingPack.gallons, 77.93);
});

test("restoration warranties use coating mils and skip SPF sets", () => {
  const ply = calculateWarranty({
    warranty: "10",
    roofSystem: "singlePly",
    roofSqFt: 1000,
    pitch: 0,
    coating: "silicone",
    density: "2.8",
    primerNeeded: false,
    primer: "gp",
    wastePct: 0,
  });
  assert.equal(ply.coatingMils, 28);
  assert.equal(ply.boardFeet, 0);
  assert.equal(ply.setsWhole, 0);
  assert.equal(ply.coatingPack.gallons, 18.57);
  const bur = calculateWarranty({
    warranty: "5",
    roofSystem: "bur",
    roofSqFt: 1000,
    pitch: 0,
    coating: "silicone",
    density: "2.8",
    primerNeeded: false,
    primer: "gp",
    wastePct: 0,
  });
  assert.equal(bur.lines.some((line) => line.name === "GreenCoat BB" && line.quantity === "10 gal"), true);
  assert.match(bur.estimateNote, /adhesion test/);
});

test("warranty pitch increases roof deck area and coating quantity", () => {
  const result = calculateWarranty({
    warranty: "20",
    roofSystem: "spf",
    roofSqFt: 2000,
    pitch: 6,
    coating: "silicone",
    density: "2.8",
    primerNeeded: false,
    primer: "gp",
    wastePct: 10,
  });
  assert.equal(result.pitchFactor, 1.118);
  assert.equal(result.roofSqFt, 2236);
  assert.equal(result.boardFeet, 3689.4);
  assert.equal(result.coatingPack.gallons, 48.94);
});

test("wall and attic yield uses the selected foam set size", () => {
  const result = calculateWallsAttic({
    wallSqFt: 1200,
    atticSqFt: 800,
    foam: "closedCell",
    thicknessIn: 2,
    wastePct: 10,
  });
  assert.equal(result.totalSqFt, 2000);
  assert.equal(result.boardFeet, 4400);
  assert.equal(result.rValue, 14.5);
  assert.equal(result.setsWhole, 2);
});

test("package rounding fills drums before pails", () => {
  assert.deepEqual(packageGallons(62), { gallons: 62, drums: 1, pails: 2, purchaseGallons: 65 });
});

test("phone numbers normalize to 10 digits", () => {
  assert.equal(normalizePhone("(217) 555-0100"), "2175550100");
  assert.equal(normalizePhone("1-217-555-0100"), "2175550100");
  assert.equal(normalizePhone("555-0100"), null);
});

test("job site address can be a single required field", () => {
  const parsed = parseContact({
    fullName: "Test Contractor",
    email: "crew@example.com",
    phone: "2175550100",
    jobSiteAddress: "100 Main St, Springfield, IL 62701",
  });
  assert.equal(parsed.contact?.jobAddress, "100 Main St, Springfield, IL 62701");
});

test("job site addresses drop control characters before saving", () => {
  assert.equal(cleanText("100 Main St\u0000 Springfield", 200), "100 Main St Springfield");
  const parsed = parseJobSite({ jobSiteAddress: "100 Main St\u0000, Springfield, IL 62701" });
  assert.equal(parsed.jobAddress, "100 Main St, Springfield, IL 62701");
});

test("pro access stays active through the 3-day grace period", () => {
  const account = { pro_plan: "monthly", pro_status: "active", pro_paid_through: "2026-01-10" };
  assert.equal(hasProAccess(account, "2026-01-10"), true);
  assert.equal(hasProAccess(account, "2026-01-13"), true);
  assert.equal(effectiveProStatus(account, "2026-01-14"), "paused");
  assert.equal(extendPaidThrough("2026-01-10", "monthly", "2026-01-01"), "2026-02-09");
  assert.equal(extendPaidThrough(null, "annual", "2026-01-01"), "2027-01-01");
});

test("preview Pro headers do not unlock Pro unless the account is allowlisted", () => {
  const user = {
    id: "user-1",
    full_name: "Test Contractor",
    company_name: "Test Co",
    email: "crew@example.com",
    phone: "3125550100",
    email_norm: "crew@example.com",
    phone_norm: "3125550100",
    session_version: 1,
    pro_plan: "free",
    pro_status: "free",
    pro_paid_through: null,
  };
  const request = new Request("http://localhost/api/pro/profile", {
    headers: { "x-pro-preview": "1" },
  });
  const previous = process.env.PRO_PREVIEW_EMAILS;
  process.env.PRO_PREVIEW_EMAILS = "";
  assert.equal(canUseProFeatures(user, request, { previewPro: true }), false);
  process.env.PRO_PREVIEW_EMAILS = "owner@example.com";
  assert.equal(canUseProFeatures(user, request, { previewPro: true }), false);
  process.env.PRO_PREVIEW_EMAILS = "crew@example.com";
  assert.equal(canUseProFeatures(user, request, { previewPro: true }), true);
  process.env.PRO_PREVIEW_EMAILS = previous;
});

test("contractor passwords hash with a per-user salt", () => {
  const first = hashPassword("correct horse");
  const second = hashPassword("correct horse");
  assert.notEqual(first.salt, second.salt);
  assert.equal(verifyPassword("correct horse", first.salt, first.hash), true);
  assert.equal(verifyPassword("wrong horse", first.salt, first.hash), false);
});

test("rate limit uses the proxy hop instead of a visitor-supplied forwarded IP", () => {
  const request = new Request("http://localhost/api/calculate", {
    headers: { "x-real-ip": "9.9.9.9", "x-forwarded-for": "1.1.1.1, 203.0.113.9" },
  });
  assert.equal(clientIp(request), "203.0.113.9");
});

test("pole barn deductions subtract opening area before board feet", () => {
  const openings = openingsSqFt([
    { kind: "overhead12", widthFt: 12, heightFt: 12, qty: 1 },
    { kind: "walkDoor", widthFt: 3, heightFt: 7, qty: 1 },
  ]);
  assert.equal(openings, 165);
  const result = calculatePoleBarn({
    lengthFt: 40,
    widthFt: 30,
    wallHeightFt: 12,
    pitch: 4,
    coverage: "walls",
    foam: "closedCell",
    wallThicknessIn: 2,
    roofThicknessIn: 2,
    wastePct: 0,
    openingSqFt: openings,
  });
  assert.equal(result.grossWallSqFt, 1680);
  assert.equal(result.wallSqFt, 1515);
  assert.equal(result.boardFeet, 3030);
});

test("whole house maps UltraTite wall R-values and warns on cavity overflow", () => {
  assert.equal(wallThicknessFor("closedCell", "21"), 3);
  assert.equal(wallThicknessFor("openCell", "28"), 7.25);
  const input = {
    ...defaultWholeHouseInput(),
    lengthFt: 40,
    widthFt: 30,
    wallHeightFt: 9,
    foam: "closedCell" as const,
    framing: "2x4" as const,
    wallRValue: "28" as const,
    atticProduct: "cellulose" as const,
    atticRValue: "49",
    wastePct: 7,
  };
  const result = calculateWholeHouse(input, defaultProfile());
  assert.equal(result.wallThicknessIn, 4.25);
  assert.match(result.warnings.join(" "), /2×4/);
  assert.equal(result.wallSqFt, 1260);
  assert.ok(result.boardFeet > 0);
  assert.ok(result.retailSubtotal > 0);
  assert.match(result.excludedNote, /Front porch/);
});

test("whole house cellulose attic uses the Chicago bag chart with waste", () => {
  const result = calculateWholeHouse(
    {
      ...defaultWholeHouseInput(),
      lengthFt: 40,
      widthFt: 25,
      wallHeightFt: 8,
      atticSqFt: 1000,
      atticApplication: "flat",
      atticProduct: "cellulose",
      atticRValue: "49",
      wastePct: 0,
    },
    defaultProfile(),
  );
  const cellulose = result.lines.find((line) => line.name.includes("Cellulose"));
  assert.equal(cellulose?.quantity, "71 bags");
});

test("runCalculator accepts a whole house takeoff", () => {
  const calculated = runCalculator("wholeHouse", {
    ...defaultWholeHouseInput(),
    lengthFt: 36,
    widthFt: 28,
    wallHeightFt: 9,
    wastePct: 7,
  });
  assert.equal("error" in calculated, false);
  if (!("error" in calculated)) assert.equal(calculated.calculator, "wholeHouse");
});

test("google form payload uses the verified entry ids and stays mocked in tests", () => {
  process.env.GOOGLE_FORM_LIVE = "0";
  assert.equal(googleFormLive(), false);
  const body = buildFormBody({
    fullName: "Test Contractor",
    companyName: "Test Co",
    email: "crew@example.com",
    phone: "2175550100",
    fulfillment: "Delivery (LTL Freight or Full Truckload)",
    jobAddress: "100 Main St, Springfield, IL 62701",
    primaryMaterial: "2.8 lb Roofing Foam",
    primaryQuantity: "2 sets",
    secondaryMaterial: "GreenSil 100 Silicone (5 gal pail)",
    secondaryQuantity: "7 pails",
    extraMaterials: [],
    notes: "[Calculator App — Free Use 1/5] Calculator: SPF Roofing & Coating Takeoff",
  });
  assert.equal(body.get("fvv"), "1");
  assert.equal(body.get("pageHistory"), "0");
  assert.equal(body.get("entry.1184543220"), "Test Contractor");
  assert.equal(body.get("entry.556536520"), "2.8 lb Roofing Foam");
  assert.equal(body.get("entry.1853193105"), "Delivery (LTL Freight or Full Truckload)");
  assert.equal(body.get("entry.902374729"), "100 Main St, Springfield, IL 62701");
});
