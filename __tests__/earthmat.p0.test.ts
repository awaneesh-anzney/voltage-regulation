import { describe, it, expect } from "vitest";
import {
  calculateEarthmat,
  getEarthmatPreset,
  type EarthmatInput,
} from "../src/lib/earthmatEngine";
import { buildHomeDashboardRollup, type HomeSummaryInputBundle } from "../src/lib/homeSummaryEngine";
import { computeUnifiedAirClearances, getDefaultAirClearancesInput } from "../src/lib/airClearancesEngine";
import { computeUnifiedLightningProtection, getDefaultLightningInput } from "../src/lib/lightningProtectionEngine";
import { computeReactorClearances, getDefaultReactorInput } from "../src/lib/reactorClearanceEngine";
import { getDefaultConductorSizingState } from "../src/lib/conductorSizingEngine";
import { computeSagTension, getDefaultSagTensionInputs } from "../src/lib/sagTensionEngine";
import { computeSCForces, getDefaultInputs as getDefaultScInputs } from "../src/lib/scForcesEngine";
import { getDefaultCTSizingInputs } from "../src/lib/ctSizingEngine";
import { getDefaultProtectionInputs } from "../src/lib/protectionEngine";
import { type Bus, type Branch } from "../src/lib/loadFlowSolver";

function makeBundle(earthmatInput: EarthmatInput): HomeSummaryInputBundle {
  const scInputs = getDefaultScInputs();
  const lfBuses: Bus[] = [
    { id: 1, name: "Grid Slack", type: "Slack", v: 1.02, theta: 0, pGen: 0, qGen: 0, pLoad: 0, qLoad: 0, baseKv: 220 },
  ];
  const lfBranches: Branch[] = [];
  return {
    faultInputs: {
      voltageKv: 220,
      sourceMva: 1000,
      lineLengthKm: 15,
      lineRPerKm: 0.0687,
      lineXPerKm: 0.32,
      zeroSeqRMultiplier: 3,
      zeroSeqXMultiplier: 3,
      cFactor: 1.1,
      sourceGroundingType: "solid",
      sourceR0Mult: 2,
      sourceX0Mult: 2,
      faultLocationKm: 15,
      includeTransformer: false,
      transformerMva: 100,
      transformerReactancePct: 12.5,
      tk1: 1,
    },
    faultResults: null,
    lfBuses,
    lfBranches,
    lfBaseMva: 100,
    lfResult: null,
    lossesInputs: {
      segments: [{ km: 12, mva: 18, df: 1.0, label: "S1" }],
      voltageKv: 132,
      conductor: "panther",
      powerFactor: 0.92,
      regLimit: 5,
      oltcPct: 0,
      statcomEnabled: false,
      statcomBus: "0",
      statcomMvar: 0,
      energyRate_Rs_kWh: 5.5,
      operatingHours_yr: 8000,
    },
    ctInputs: getDefaultCTSizingInputs(),
    protectionInputs: getDefaultProtectionInputs(),
    conductorSizingInputs: getDefaultConductorSizingState(),
    sagResults: computeSagTension(getDefaultSagTensionInputs()),
    scInputs,
    scResults: computeSCForces(scInputs),
    scValidationErrors: [],
    airClearancesResults: computeUnifiedAirClearances(getDefaultAirClearancesInput("220kv")),
    lightningResults: computeUnifiedLightningProtection(getDefaultLightningInput("400kv_gilgel")),
    reactorResults: computeReactorClearances(getDefaultReactorInput("400kv_shunt")),
    earthmatResults: calculateEarthmat(earthmatInput),
    hasLinkedFault: false,
    hasLinkedSag: false,
  };
}

describe("P0-1: Single bodyWeight source of truth across engine verdict, optimizer, and home rollup", () => {
  it("drives verdict.summaryStatus, reasons, optimizer, and Home summary from 50 kg when bodyWeight = 50", () => {
    const preset50 = getEarthmatPreset("ieee80_excel_50kg", "physics");
    expect(preset50.bodyWeight).toBe(50);

    const res50 = calculateEarthmat(preset50);
    // In physics mode: Em = 806.4 V exceeds Etouch50 = 643.4 V even though < Etouch70 = 870.81 V
    expect(res50.verdict.touchSafe50).toBe(false);
    expect(res50.verdict.touchSafe70).toBe(true);
    expect(res50.verdict.bodyWeight).toBe(50);
    expect(res50.verdict.overallSafe).toBe(false);
    expect(res50.verdict.summaryStatus).toBe("NOT_SAFE");
    expect(res50.verdict.reasons.some((r) => r.includes("50"))).toBe(true);
    expect(res50.recommendations && res50.recommendations.length).toBeGreaterThan(0);
    expect(res50.recommendations!.some((rec) => rec.result.isSafeForWeight)).toBe(true);

    // Home dashboard rollup must reflect FAIL for 50 kg instead of false-safe PASS
    const rollup = buildHomeDashboardRollup(makeBundle(preset50));
    const earthSummary = rollup.summaries.find((s) => s.id === "earthmat")!;
    expect(earthSummary.status).toBe("FAIL");
    expect(earthSummary.subline).toContain("50kg");

    // And 70 kg remains SAFE for the identical grid geometry
    const preset70 = getEarthmatPreset("ieee80_excel_70kg", "physics");
    expect(preset70.bodyWeight).toBe(70);
    const res70 = calculateEarthmat(preset70);
    expect(res70.verdict.summaryStatus).toBe("SAFE");
    expect(res70.verdict.overallSafe).toBe(true);
  });
});

describe("P0-2: Separate conductor thermal failure, configurable INCREASE_CONDUCTOR, and post-corrosion effective area", () => {
  it("reports thermal failure in verdict.reasons and suggests configurable INCREASE_CONDUCTOR without bogus rod/spacing fixes", () => {
    // Low soil rho = 15 Ω·m ensures mesh/step potentials easily pass, while 16x4mm GI flat fails 15 kA @ 0.5s with 15% corrosion
    const thermalOnlyFailInput: EarthmatInput = {
      ...getEarthmatPreset("33kv_substation", "physics"),
      IF: 15.0,
      I_3I0: 10.0,
      rho: 15.0,
      Neb: 20,
      Leb: 3.0,
      materialKey: "ZINC_COATED_STEEL",
      conductorShape: "flat",
      conductorWidth: 16,
      conductorThickness: 4,
      corrosionAllowancePct: 15,
    };

    const res = calculateEarthmat(thermalOnlyFailInput);
    expect(res.step2.effectiveArea_mm2).toBeCloseTo(64 * 0.85, 2);
    expect(res.step2.isConductorSafe).toBe(false);
    expect(res.verdict.touchSafe70).toBe(true);
    expect(res.verdict.stepSafe70).toBe(true);
    expect(res.verdict.conductorSafe).toBe(false);
    expect(res.verdict.summaryStatus).toBe("NOT_SAFE");
    expect(res.verdict.reasons.some((r) => r.toLowerCase().includes("conductor"))).toBe(true);
    expect(res.verdict.reasons.some((r) => r.toLowerCase().includes("mesh potential"))).toBe(false);

    // Must suggest INCREASE_CONDUCTOR and NOT irrelevant ADD_RODS / REDUCE_SPACING
    const types = (res.recommendations ?? []).map((r) => r.type);
    expect(types).toContain("INCREASE_CONDUCTOR");
    expect(types).not.toContain("ADD_RODS");
    expect(types).not.toContain("REDUCE_SPACING");

    const condRec = res.recommendations!.find((r) => r.type === "INCREASE_CONDUCTOR")!;
    expect(condRec.result.isSafeForWeight).toBe(true);
    expect(condRec.result.effectiveArea_mm2).toBeGreaterThanOrEqual(res.step2.A_req_mm2);

    // Custom approved conductor list must be respected instead of hardcoded defaults
    const customListRes = calculateEarthmat({
      ...thermalOnlyFailInput,
      approvedConductorSizes: {
        flat: [{ width_mm: 50, thickness_mm: 8, label: "50x8 GI (Client Spec)" }],
        round: [20],
      },
    });
    const customRec = customListRes.recommendations!.find((r) => r.type === "INCREASE_CONDUCTOR")!;
    expect(customRec.parameters.conductorWidth).toBe(50);
    expect(customRec.parameters.conductorThickness).toBe(8);
    expect(customRec.description).toContain("50x8 GI (Client Spec)");
  });
});

describe("P0-3: COMBINED and REDUCE_SPACING optimizations preserve existing rods and LcOverride_m", () => {
  it("never shrinks Neb below existing rod count or wipes manual LcOverride_m", () => {
    const base = getEarthmatPreset("220kv_substation", "physics");
    const irregularFailingInput: EarthmatInput = {
      ...base,
      L: 120,
      B: 90,
      D: 8,
      rho: 800,
      Neb: 48,
      Leb: 4.0,
      areaOverride_m2: 9500,
      LcOverride_m: 3100,
    };

    const res = calculateEarthmat(irregularFailingInput);
    expect(res.verdict.overallSafe).toBe(false);

    const spacing = res.recommendations!.find((r) => r.type === "REDUCE_SPACING")!;
    const combined = res.recommendations!.find((r) => r.type === "COMBINED")!;

    expect(combined.parameters.Neb).toBeGreaterThanOrEqual(48);
    expect(combined.parameters.Leb).toBeGreaterThanOrEqual(4.0);
    expect("LcOverride_m" in combined.parameters ? combined.parameters.LcOverride_m : irregularFailingInput.LcOverride_m).toBe(3100);
    expect("LcOverride_m" in spacing.parameters ? spacing.parameters.LcOverride_m : irregularFailingInput.LcOverride_m).toBe(3100);

    // Ensure recommended option does not increase Rg vs current config
    expect(combined.result.Rg).toBeLessThanOrEqual(res.step5.Rg);
  });
});
