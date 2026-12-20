import assert from "node:assert/strict";
import test from "node:test";
import {
  calculatePoleBarn,
  calculateRoofing,
  calculateWallsAttic,
  calculateWarranty,
  packageGallons,
} from "../src/lib/calc.ts";
import { buildFormBody, googleFormLive } from "../src/lib/google-form.ts";
import { clientIp } from "../src/lib/http.ts";
import { normalizePhone } from "../src/lib/normalize.ts";
import { parseContact } from "../src/lib/validate.ts";

test("pole barn geometry matches the worksheet", () => {
  const result = calculatePoleBarn({
    lengthFt: 40,
    widthFt: 30,
    wallHeightFt: 12,
    pitch: "low",
    coverage: "wallsRoof",
    foam: "openCell",
    wallThicknessIn: 3.5,
    roofThicknessIn: 3.5,
    wastePct: 10,
  });
  assert.equal(result.wallSqFt, 1680);
  assert.equal(result.roofSqFt, 1280);
  assert.equal(result.totalSqFt, 2960);
  assert.equal(result.boardFeet, 11396);
  assert.equal(result.setsExact, 0.67);
  assert.equal(result.setsWhole, 1);
  assert.equal(result.rValueWall, 12.95);
  assert.equal(result.primaryMaterial, "Open Cell Spray Foam (0.5 lb)");
});

test("split closed-cell thickness uses separate wall and roof inches", () => {
  const result = calculatePoleBarn({
    lengthFt: 40,
    widthFt: 30,
    wallHeightFt: 12,
    pitch: "steep",
    coverage: "wallsRoof",
    foam: "closedCell",
    wallThicknessIn: 2,
    roofThicknessIn: 3,
    wastePct: 10,
  });
  assert.equal(result.boardFeet, 7920);
  assert.equal(result.setsWhole, 2);
  assert.equal(result.rValueWall, 14.5);
  assert.equal(result.rValueRoof, 21.75);
  assert.match(result.pitchNote || "", /custom roof check/);
  assert.equal(result.primaryMaterial, "Closed Cell Spray Foam (2.0 lb HFO)");
});

test("roofing takeoff packages silicone and primer", () => {
  const result = calculateRoofing({
    roofSqFt: 2000,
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
  assert.equal(result.coatingPack.gallons, 33);
  assert.equal(result.coatingPack.drums, 0);
  assert.equal(result.coatingPack.pails, 7);
  assert.equal(result.primerPack?.gallons, 11);
  assert.equal(result.secondaryMaterial, "GreenSil 100 Silicone (5 gal pail)");
});

test("warranty builder applies the 20-year spec", () => {
  const result = calculateWarranty({
    warranty: "20",
    roofSqFt: 2000,
    coating: "silicone",
    density: "2.8",
    primerNeeded: false,
    primer: "gp",
    wastePct: 10,
  });
  assert.equal(result.thicknessIn, 2);
  assert.equal(result.coatingMils, 30);
  assert.equal(result.boardFeet, 4400);
  assert.equal(result.setsWhole, 2);
  assert.equal(result.coatingPack.gallons, 49.5);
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
  assert.equal(result.setsWhole, 1);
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

test("rate limit uses the proxy hop instead of a visitor-supplied forwarded IP", () => {
  const request = new Request("http://localhost/api/calculate", {
    headers: { "x-forwarded-for": "1.1.1.1, 203.0.113.9" },
  });
  assert.equal(clientIp(request), "203.0.113.9");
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
