import { describe, it, expect } from "vitest";
import {
  calculateEarthmat,
  computeSequenceFaultCurrent,
  getEarthmatPreset,
  type EarthmatInput,
  type EarthmatSequenceFaultInput,
} from "../src/lib/earthmatEngine";
import {
  CURRENT_WORKSPACE_SCHEMA_VERSION,
  migrateWorkspaceSchema,
  getInitialProjectState,
} from "../src/lib/workspaceTypes";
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

describe("P0-4: HV->LV transfer wiring, DLG X/R, unambiguous aliases, and schemaVersion migration", () => {
  it("produces identical output for legacy txSecondary/txPrimary and new hvSide/lvSide names, with new winning when both exist", () => {
    const legacyFault: EarthmatSequenceFaultInput = {
      faultMode: "sequence_lg",
      lineToLineVoltage_V: 220000,
      Rf_ohm: 0,
      R1_ohm: 4.0,
      R2_ohm: 4.0,
      R0_ohm: 10.0,
      X1_ohm: 10.0,
      X2_ohm: 10.0,
      X0_ohm: 40.0,
      enableLvSideTransfer: true,
      txSecondaryVoltage_V: 220000,
      txPrimaryVoltage_V: 3450,
      RT_ohm: 0.034,
      XT_ohm: 1.014,
    };

    const newFault: EarthmatSequenceFaultInput = {
      ...legacyFault,
      txSecondaryVoltage_V: undefined,
      txPrimaryVoltage_V: undefined,
      hvSideVoltage_V: 220000,
      lvSideVoltage_V: 3450,
    };

    const resOld = computeSequenceFaultCurrent(legacyFault, false);
    const resNew = computeSequenceFaultCurrent(newFault, false);
    expect(resNew.lvRatioSquared).toBeCloseTo(resOld.lvRatioSquared!, 10);
    expect(resNew.I0_lv_A).toBeCloseTo(resOld.I0_lv_A!, 8);
    expect(resNew.If_lv_A).toBeCloseTo(resOld.If_lv_A!, 8);
    expect(resNew.XR_lv).toBeCloseTo(resOld.XR_lv!, 8);

    // When both old and new fields coexist, new hvSideVoltage_V / lvSideVoltage_V MUST win
    const bothFault: EarthmatSequenceFaultInput = {
      ...legacyFault,
      hvSideVoltage_V: 132000,
      lvSideVoltage_V: 11000,
    };
    const expectedNew = computeSequenceFaultCurrent({
      ...legacyFault,
      txSecondaryVoltage_V: undefined,
      txPrimaryVoltage_V: undefined,
      hvSideVoltage_V: 132000,
      lvSideVoltage_V: 11000,
    }, false);
    const resBoth = computeSequenceFaultCurrent(bothFault, false);
    expect(resBoth.If_lv_A).toBeCloseTo(expectedNew.If_lv_A!, 6);
    expect(resBoth.lvRatioSquared).toBeCloseTo(expectedNew.lvRatioSquared!, 8);
  });

  it("wires If_lv_A + XR_lv when LV transfer is enabled, and XR_llg when DLG fault mode is linked", () => {
    const base = getEarthmatPreset("ieee80_excel_70kg", "physics");

    const lvLinked = calculateEarthmat({
      ...base,
      faultSource: {
        ...base.faultSource!,
        faultMode: "sequence_lg",
        enableLvSideTransfer: true,
        hvSideVoltage_V: 220000,
        lvSideVoltage_V: 3450,
        applyCalculatedToGrid: true,
      },
    });
    expect(lvLinked.step1Fault!.If_lv_A).toBeCloseTo(1960.05, 1);
    expect(lvLinked.step6.baseCurrentUsed_A).toBeCloseTo(lvLinked.step1Fault!.If_lv_A!, 2);
    expect(lvLinked.step6.Ig).toBeCloseTo(lvLinked.step1Fault!.If_lv_A! * base.Sf, 1);

    const dlgLinked = calculateEarthmat({
      ...base,
      Df_override: undefined,
      faultSource: {
        ...base.faultSource!,
        faultMode: "sequence_llg",
        enableLvSideTransfer: false,
        applyCalculatedToGrid: true,
      },
    });
    expect(dlgLinked.step1Fault!.XR_llg).toBeCloseTo(3.75, 2);
    expect(dlgLinked.step1Fault!.XR_llg).not.toBeCloseTo(dlgLinked.step1Fault!.XR_lg, 1);
    expect(dlgLinked.step6.baseCurrentUsed_A).toBeCloseTo(dlgLinked.step1Fault!.If_llg_A, 2);
    expect(dlgLinked.step6.tau_s).toBeCloseTo(
      dlgLinked.step1Fault!.XR_llg / (2 * Math.PI * (base.frequency ?? 50)),
      4
    );
  });

  it("migrates legacy workspace schemaVersion to v2 and upgrades txSecondary/txPrimary fields", () => {
    const legacyState = getInitialProjectState("Legacy Sub");
    legacyState.earthmatInputs = {
      ...getEarthmatPreset("220kv_substation", "physics"),
      faultSource: {
        faultMode: "sequence_lg",
        lineToLineVoltage_V: 220000,
        Rf_ohm: 0,
        R1_ohm: 4,
        R2_ohm: 4,
        R0_ohm: 10,
        X1_ohm: 10,
        X2_ohm: 10,
        X0_ohm: 40,
        enableLvSideTransfer: true,
        txSecondaryVoltage_V: 220000,
        txPrimaryVoltage_V: 3450,
      },
    };
    const legacyWorkspace = {
      activeProjectId: "p1",
      projects: [
        {
          id: "p1",
          name: "Legacy",
          description: "",
          activeCaseId: "c1",
          cases: [
            {
              id: "c1",
              name: "Base",
              description: "",
              createdAt: 1,
              updatedAt: 1,
              state: legacyState,
            },
          ],
        },
      ],
    };

    const migrated = migrateWorkspaceSchema(legacyWorkspace);
    expect(migrated.schemaVersion).toBe(CURRENT_WORKSPACE_SCHEMA_VERSION);
    const fs = migrated.projects[0].studies[0].cases[0].state.earthmatInputs!.faultSource!;
    expect(fs.hvSideVoltage_V).toBe(220000);
    expect(fs.lvSideVoltage_V).toBe(3450);
  });
});

describe("P0-5: Unified Kii helper across legacy_compat & rodComparison and no overrideRg leak", () => {
  it("keeps step8 and active rodComparison row identical in both ieee80_2000 and legacy_compat modes", () => {
    const legacyNoRods: EarthmatInput = {
      ...getEarthmatPreset("33kv_substation", "physics"),
      standardMode: undefined,
      Neb: 0,
      Leb: 0,
    };
    const rNo = calculateEarthmat(legacyNoRods);
    expect(rNo.step8.Kii).toBeCloseTo(rNo.rodComparison.withoutRods.Kii, 10);
    expect(rNo.step8.Km).toBeCloseTo(rNo.rodComparison.withoutRods.Km, 10);
    expect(rNo.step8.Em).toBeCloseTo(rNo.rodComparison.withoutRods.Em_V, 8);

    const legacyWithRods: EarthmatInput = {
      ...legacyNoRods,
      Neb: 40,
      Leb: 3.0,
    };
    const rWith = calculateEarthmat(legacyWithRods);
    expect(rWith.step8.Kii).toBeCloseTo(rWith.rodComparison.withRods.Kii, 10);
    expect(rWith.step8.Km).toBeCloseTo(rWith.rodComparison.withRods.Km, 10);
    expect(rWith.step8.Em).toBeCloseTo(rWith.rodComparison.withRods.Em_V, 8);
  });

  it("does not leak with-rods overrideRg onto withoutRods in reproduction mode", () => {
    const repro70 = calculateEarthmat(getEarthmatPreset("ieee80_excel_70kg", "reproduction"));
    expect(repro70.rodComparison.withRods.Rg_ohm).toBeCloseTo(0.51725, 5);
    expect(repro70.rodComparison.withoutRods.Rg_ohm).toBeGreaterThan(repro70.rodComparison.withRods.Rg_ohm);
  });
});
