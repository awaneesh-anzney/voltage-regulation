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
