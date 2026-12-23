"use client";

import { pitchLabel } from "@/lib/calc";
import { DEFAULT_EXCLUDED_NOTE } from "@/lib/pro-profile";
import type { OpeningRow } from "@/lib/openings";
import type {
  AtticApplication,
  AtticProduct,
  BasementScope,
  Framing,
  InteriorKind,
  WallRValue,
} from "@/lib/whole-house";
import { wallThicknessFor, wallWarnings } from "@/lib/whole-house";
import { OpeningsEditor } from "./OpeningsEditor";

export type PlanFile = { id: string; filename: string; mime: string; url: string };

export type WholeHouseFormState = {
  lengthFt: string;
  widthFt: string;
  wallHeightFt: string;
  garageSqFt: string;
  basementScope: BasementScope;
  basementHeightFt: string;
  basementPerimeterFt: string;
  finishedBasementSqFt: string;
  rimJoists: boolean;
  rimJoistLf: string;
  foam: "openCell" | "closedCell";
  framing: Framing;
  wallRValue: WallRValue;
  deductOpenings: boolean;
  openings: OpeningRow[];
  interior: InteriorKind;
  interiorSqFt: string;
  atticRemove: boolean;
  atticRemoveSqFt: string;
  atticApplication: AtticApplication;
  atticProduct: AtticProduct;
  atticRValue: string;
  atticFoam: "openCell" | "closedCell";
  atticSqFt: string;
  pitch: number;
  excludedNote: string;
  wastePct: string;
};

export const EMPTY_WHOLE_HOUSE: WholeHouseFormState = {
  lengthFt: "",
  widthFt: "",
  wallHeightFt: "",
  garageSqFt: "",
  basementScope: "none",
  basementHeightFt: "9",
  basementPerimeterFt: "",
  finishedBasementSqFt: "",
  rimJoists: false,
  rimJoistLf: "",
  foam: "closedCell",
  framing: "2x4",
  wallRValue: "21",
  deductOpenings: false,
  openings: [],
  interior: "none",
  interiorSqFt: "",
  atticRemove: false,
  atticRemoveSqFt: "",
  atticApplication: "flat",
  atticProduct: "cellulose",
  atticRValue: "49",
  atticFoam: "closedCell",
  atticSqFt: "",
  pitch: 4,
  excludedNote: DEFAULT_EXCLUDED_NOTE,
  wastePct: "7",
};

export function wholeHouseInputs(state: WholeHouseFormState) {
  return {
    lengthFt: Number(state.lengthFt),
    widthFt: Number(state.widthFt),
    wallHeightFt: Number(state.wallHeightFt),
    garageSqFt: Number(state.garageSqFt || "0"),
    basementScope: state.basementScope,
    basementHeightFt: Number(state.basementHeightFt || "9"),
    basementPerimeterFt: Number(state.basementPerimeterFt || "0"),
    finishedBasementSqFt: Number(state.finishedBasementSqFt || "0"),
    rimJoists: state.rimJoists,
    rimJoistLf: Number(state.rimJoistLf || "0"),
    foam: state.foam,
    framing: state.framing,
    wallRValue: state.wallRValue,
    deductOpenings: state.deductOpenings,
    openings: state.openings,
    interior: state.interior,
    interiorSqFt: Number(state.interiorSqFt || "0"),
    atticRemove: state.atticRemove,
    atticRemoveSqFt: Number(state.atticRemoveSqFt || "0"),
    atticApplication: state.atticApplication,
    atticProduct: state.atticProduct,
    atticRValue: state.atticRValue,
    atticFoam: state.atticFoam,
    atticSqFt: Number(state.atticSqFt || "0"),
    pitch: state.pitch,
    excludedNote: state.excludedNote,
    wastePct: Number(state.wastePct || "7"),
  };
}

export function WholeHouseForm({
  state,
  onChange,
  plans,
  onUploadPlan,
}: {
  state: WholeHouseFormState;
  onChange: (next: WholeHouseFormState) => void;
  plans: PlanFile[];
  onUploadPlan: (file: File) => void;
}) {
  const warnings = wallWarnings(state.foam, state.framing, state.wallRValue);
  const thickness = wallThicknessFor(state.foam, state.wallRValue);
  const set = (patch: Partial<WholeHouseFormState>) => onChange({ ...state, ...patch });

  return (
    <>
      <h2>Whole House & Commercial Bid</h2>
      <p className="lede">Upload plans, answer the applicator questionnaire, then review material sets and your client retail quote.</p>
      <div className="grid">
        <label className="field">
          <span>Plan upload (PDF or image)</span>
          <input type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => { const file = e.target.files?.[0]; if (file) onUploadPlan(file); }} />
        </label>
        {plans.length ? (
          <div className="plan-list">
            {plans.map((plan) => (
              <div className="plan-item" key={plan.id}>
                {plan.mime.startsWith("image/") ? <img src={plan.url} alt={plan.filename} /> : <span className="showcase-icon">PDF</span>}
                <a href={plan.url} target="_blank" rel="noopener noreferrer">{plan.filename}</a>
              </div>
            ))}
          </div>
        ) : null}

        <div className="two">
          <label className="field"><span>Length (ft)</span><input inputMode="decimal" value={state.lengthFt} onChange={(e) => set({ lengthFt: e.target.value })} /></label>
          <label className="field"><span>Width (ft)</span><input inputMode="decimal" value={state.widthFt} onChange={(e) => set({ widthFt: e.target.value })} /></label>
        </div>
        <div className="two">
          <label className="field"><span>Wall height (ft)</span><input inputMode="decimal" value={state.wallHeightFt} onChange={(e) => set({ wallHeightFt: e.target.value })} /></label>
          <label className="field"><span>Garage wall sq ft</span><input inputMode="decimal" value={state.garageSqFt} onChange={(e) => set({ garageSqFt: e.target.value })} /></label>
        </div>
        <label className="field"><span>Attic / footprint sq ft (optional)</span><input inputMode="decimal" value={state.atticSqFt} onChange={(e) => set({ atticSqFt: e.target.value })} /></label>
        {state.atticApplication === "roofDeck" ? (
          <label className="field">
            <span>Roof Pitch</span>
            <select value={state.pitch} onChange={(e) => set({ pitch: Number(e.target.value) })}>
              {Array.from({ length: 25 }, (_, rise) => (
                <option key={rise} value={rise}>{pitchLabel(rise)}</option>
              ))}
            </select>
          </label>
        ) : (
          <p className="note">Roof pitch is used when attic foam is sprayed on the underside of the roof deck.</p>
        )}

        <h3>1. Exterior Wall Foam Type</h3>
        <div className="choices">
          <button type="button" className={state.foam === "openCell" ? "choice active" : "choice"} onClick={() => set({ foam: "openCell" })}>0.5 lb Open Cell (UltraTite 500-435)</button>
          <button type="button" className={state.foam === "closedCell" ? "choice active" : "choice"} onClick={() => set({ foam: "closedCell" })}>2.0 lb Closed Cell (UltraTite 2000 HFO)</button>
        </div>

        <h3>2. Exterior Wall Framing</h3>
        <div className="choices">
          <button type="button" className={state.framing === "2x4" ? "choice active" : "choice"} onClick={() => set({ framing: "2x4" })}>2×4 (3.5&quot; cavity)</button>
          <button type="button" className={state.framing === "2x6" ? "choice active" : "choice"} onClick={() => set({ framing: "2x6" })}>2×6 (5.5&quot; cavity)</button>
        </div>

        <h3>3. Exterior Wall R-Value</h3>
        <label className="field">
          <span>Target R-value</span>
          <select value={state.wallRValue} onChange={(e) => set({ wallRValue: e.target.value as WallRValue })}>
            <option value="14">R-14</option>
            <option value="21">R-21</option>
            <option value="28">R-28</option>
          </select>
        </label>
        <p className="note">
          {state.foam === "closedCell"
            ? `UltraTite 2000 (R-7.1/in): R-14 = 2.0", R-21 = 3.0", R-28 = 4.25". Selected thickness ${thickness}".`
            : `UltraTite 500-435 (R-3.8/in): R-14 / R-13 = 3.5", R-21 = 5.5", R-28 = 7.25". Selected thickness ${thickness}".`}
        </p>
        {warnings.map((warning) => <p className="error" key={warning}>{warning}</p>)}

        <h3>4. Deduct Windows & Doors?</h3>
        <div className="choices">
          <button type="button" className={!state.deductOpenings ? "choice active" : "choice"} onClick={() => set({ deductOpenings: false })}>No</button>
          <button type="button" className={state.deductOpenings ? "choice active" : "choice"} onClick={() => set({ deductOpenings: true })}>Yes</button>
        </div>
        {state.deductOpenings ? <OpeningsEditor rows={state.openings} onChange={(openings) => set({ openings })} /> : null}

        <h3>5. Basement Scope</h3>
        <div className="choices stack">
          <button type="button" className={state.basementScope === "none" ? "choice active" : "choice"} onClick={() => set({ basementScope: "none" })}>None</button>
          <button type="button" className={state.basementScope === "framed" ? "choice active" : "choice"} onClick={() => set({ basementScope: "framed" })}>Framed exterior walls only</button>
          <button type="button" className={state.basementScope === "finished" ? "choice active" : "choice"} onClick={() => set({ basementScope: "finished" })}>Finished living-area exterior framed walls</button>
        </div>
        {state.basementScope !== "none" ? (
          <>
            <div className="two">
              <label className="field"><span>Basement wall height (ft)</span><input inputMode="decimal" value={state.basementHeightFt} onChange={(e) => set({ basementHeightFt: e.target.value })} /></label>
              <label className="field"><span>Basement perimeter (ft)</span><input inputMode="decimal" value={state.basementPerimeterFt} onChange={(e) => set({ basementPerimeterFt: e.target.value })} /></label>
            </div>
            {state.basementScope === "finished" ? (
              <label className="field"><span>Finished living-area wall sq ft</span><input inputMode="decimal" value={state.finishedBasementSqFt} onChange={(e) => set({ finishedBasementSqFt: e.target.value })} /></label>
            ) : null}
            <div className="choices">
              <button type="button" className={!state.rimJoists ? "choice active" : "choice"} onClick={() => set({ rimJoists: false })}>No rim joists</button>
              <button type="button" className={state.rimJoists ? "choice active" : "choice"} onClick={() => set({ rimJoists: true })}>Include rim joists (LF × 1&apos;)</button>
            </div>
            {state.rimJoists ? <label className="field"><span>Rim joist LF</span><input inputMode="decimal" value={state.rimJoistLf} onChange={(e) => set({ rimJoistLf: e.target.value })} /></label> : null}
          </>
        ) : null}

        <h3>6. Interior Wall Insulation Requested?</h3>
        <label className="field">
          <span>Interior walls</span>
          <select value={state.interior} onChange={(e) => set({ interior: e.target.value as InteriorKind })}>
            <option value="none">None</option>
            <option value="fiberglass13">3.5&quot; Fiberglass Batts (R-13)</option>
            <option value="fiberglass21">5.5&quot; Fiberglass Batts (R-21)</option>
            <option value="wool13">3.5&quot; Rockwool / Mineral Wool (R-13)</option>
            <option value="wool21">5.5&quot; Rockwool / Mineral Wool (R-21)</option>
            <option value="openCell35">3.5&quot; Open Cell Spray Foam</option>
            <option value="openCell55">5.5&quot; Open Cell Spray Foam</option>
          </select>
        </label>
        {state.interior !== "none" ? <label className="field"><span>Interior wall sq ft</span><input inputMode="decimal" value={state.interiorSqFt} onChange={(e) => set({ interiorSqFt: e.target.value })} /></label> : null}

        <h3>7. Attic Questions</h3>
        <p className="fine">Does existing attic insulation need to be removed?</p>
        <div className="choices">
          <button type="button" className={!state.atticRemove ? "choice active" : "choice"} onClick={() => set({ atticRemove: false })}>No</button>
          <button type="button" className={state.atticRemove ? "choice active" : "choice"} onClick={() => set({ atticRemove: true })}>Yes</button>
        </div>
        {state.atticRemove ? <label className="field"><span>Removal sq ft</span><input inputMode="decimal" value={state.atticRemoveSqFt} onChange={(e) => set({ atticRemoveSqFt: e.target.value })} /></label> : null}
        <div className="choices stack">
          <button type="button" className={state.atticApplication === "flat" ? "choice active" : "choice"} onClick={() => set({ atticApplication: "flat", atticRValue: "49" })}>Flat ceiling on top of drywall</button>
          <button type="button" className={state.atticApplication === "roofDeck" ? "choice active" : "choice"} onClick={() => set({ atticApplication: "roofDeck", atticProduct: "foam", atticRValue: state.atticFoam === "openCell" ? "38" : "30" })}>Underside of roof deck</button>
        </div>
        {state.atticApplication === "flat" ? (
          <>
            <div className="choices stack">
              <button type="button" className={state.atticProduct === "cellulose" ? "choice active" : "choice"} onClick={() => set({ atticProduct: "cellulose" })}>Greenfiber INSSANC Cellulose</button>
              <button type="button" className={state.atticProduct === "atticat" ? "choice active" : "choice"} onClick={() => set({ atticProduct: "atticat" })}>Owens Corning AttiCat AC01 Fiberglass</button>
              <button type="button" className={state.atticProduct === "foam" ? "choice active" : "choice"} onClick={() => set({ atticProduct: "foam" })}>Spray Foam</button>
            </div>
            <label className="field">
              <span>Target R-value</span>
              <select value={state.atticRValue} onChange={(e) => set({ atticRValue: e.target.value })}>
                {["19", "30", "38", "49", "60"].map((value) => <option key={value} value={value}>R-{value}</option>)}
              </select>
            </label>
          </>
        ) : (
          <>
            <div className="choices">
              <button type="button" className={state.atticFoam === "closedCell" ? "choice active" : "choice"} onClick={() => set({ atticFoam: "closedCell", atticRValue: "30" })}>UltraTite 2000</button>
              <button type="button" className={state.atticFoam === "openCell" ? "choice active" : "choice"} onClick={() => set({ atticFoam: "openCell", atticRValue: "38" })}>UltraTite 500-435</button>
            </div>
            <label className="field">
              <span>Roof deck R-value</span>
              <select value={state.atticRValue} onChange={(e) => set({ atticRValue: e.target.value })}>
                {state.atticFoam === "closedCell" ? (
                  <>
                    <option value="30">R-30 = 4.5&quot;</option>
                    <option value="37">R-37 = 5.5&quot;</option>
                    <option value="47">R-47 = 7.0&quot;</option>
                    <option value="60">R-60 = 9.0&quot;</option>
                  </>
                ) : (
                  <>
                    <option value="38">R-38 = 10.0&quot;</option>
                    <option value="49">R-49 = 13.0&quot;</option>
                  </>
                )}
              </select>
            </label>
          </>
        )}
        {state.atticApplication === "flat" && state.atticProduct === "foam" ? (
          <div className="choices">
            <button type="button" className={state.atticFoam === "closedCell" ? "choice active" : "choice"} onClick={() => set({ atticFoam: "closedCell" })}>Closed cell attic foam</button>
            <button type="button" className={state.atticFoam === "openCell" ? "choice active" : "choice"} onClick={() => set({ atticFoam: "openCell" })}>Open cell attic foam</button>
          </div>
        ) : null}

        <h3>8. Excluded Exterior Areas</h3>
        <label className="field"><span>Always shown on takeoff and quote</span><textarea value={state.excludedNote} onChange={(e) => set({ excludedNote: e.target.value })} /></label>

        <h3>9. Waste Factor Line Item</h3>
        <label className="field"><span>Waste % asked of every client</span><input inputMode="decimal" value={state.wastePct} onChange={(e) => set({ wastePct: e.target.value })} /></label>
        <p className="note">Default waste is 7%. It applies to board feet, sets, bags, and the retail quote total.</p>
      </div>
    </>
  );
}
