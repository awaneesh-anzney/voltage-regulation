import { describe, it, expect } from "vitest";
import {
  computeReactorClearances,
  computeReactorFieldSweep,
  computeFlagLossThicknessSweep,
  getPresetReactorEddyBenchmark,
  getPresetReactorTcrCaseStudy,
  getDefaultReactorInput,
} from "../src/lib/reactorClearanceEngine";
import {
  CALCULATION_CATALOG,
  deriveRuntimeReactorVerification,
  REACTOR_CLEARANCES_REGISTRY,
} from "../src/lib/calculationCatalog";

describe("Air Core Reactors Engine — Audit & Reproduction Suite", () => {
  describe("1. Skin Depth & Specific Eddy Losses (Paper Page 5)", () => {
    it("matches Aluminum @ 100°C skin depth (14.8 mm @ 50 Hz, 13.5 mm @ 60 Hz) and 95 W/m loss example", () => {
      const res50 = computeReactorClearances(getPresetReactorEddyBenchmark("physics"));
      expect(res50.eddyLoss.skinDepth_mm).toBeCloseTo(14.8, 1);
      expect(res50.eddyLoss.isThinPlateValid).toBe(true);
      expect(res50.eddyLoss.specificEddyLoss_W_m).toBeCloseTo(95.0, 0);

      const res60 = computeReactorClearances({
        ...getPresetReactorEddyBenchmark("physics"),
        frequency_Hz: 60,
      });
      expect(res60.eddyLoss.skinDepth_mm).toBeCloseTo(13.5, 1);
    });

    it("warns when plate thickness >= skin depth or material is ferromagnetic", () => {
      const thick = computeReactorClearances({
        ...getPresetReactorEddyBenchmark("physics"),
        plateThickness_mm: 20,
      });
      expect(thick.eddyLoss.isThinPlateValid).toBe(false);
      expect(thick.warnings.some((w) => w.includes("skin depth"))).toBe(true);

      const steel = computeReactorClearances({
        ...getPresetReactorEddyBenchmark("physics"),
        plateMaterial: "CARBON_STEEL",
      });
      expect(steel.eddyLoss.isFerromagnetic).toBe(true);
      expect(steel.warnings.some((w) => w.includes("ferromagnetic"))).toBe(true);
    });
  });

  describe("2. Far-Field Dipole Validity Guard (Paper Page 4, Eq. 2–4)", () => {
    it("marks far-field valid when Lw < 3D and r > 3D, and triggers NEAR_FIELD_APPROXIMATION at MC1/MC2", () => {
      const far = computeReactorClearances(getPresetReactorEddyBenchmark("physics"));
      expect(far.strayField.isFarFieldValid).toBe(true);
      expect(far.strayField.dipoleValidityStatus).toBe("FAR_FIELD_VALID");
      expect(far.strayField.f_theta).toBeCloseTo(0.5, 5);

      const near = computeReactorClearances({
        ...getPresetReactorEddyBenchmark("physics"),
        fieldCheckSurfaceDistance_m: 1.5, // r_center = 1.38 + 1.5 = 2.88 m < 3 * 2.56 = 7.68 m
      });
      expect(near.strayField.isFarFieldValid).toBe(false);
      expect(near.strayField.dipoleValidityStatus).toBe("NEAR_FIELD_APPROXIMATION");
      expect(near.warnings.some((w) => w.includes("Near-Field Approximation"))).toBe(true);
      expect(near.worstCaseVerification).toBe("APPROXIMATE");
    });
  });

  describe("3. Clearances & Heat-Sink Ampacity Rules (Paper Pages 8–15)", () => {
    it("computes MC1 = 0.5*OD, MC2 = 1.0*OD, Ventilation = 1.5*T, and Page 15 2000 A heat-sink sizes", () => {
      const res = computeReactorClearances(getDefaultReactorInput("400kv_shunt"));

      // OD=3.10, ID=2.30 -> T=0.40 m -> Vent=0.60 m, MC1=1.55 m, MC2=3.10 m
      expect(res.clearances.MC1_m).toBeCloseTo(1.55, 3);
      expect(res.clearances.MC2_m).toBeCloseTo(3.10, 3);
      expect(res.clearances.ventilation_1_5T_m).toBeCloseTo(0.60, 3);

      // 400 kV CEA P-E = 3.50 m > MC2 (3.10 m) -> Electrical governs!
      expect(res.clearances.electricalPg_m).toBe(3.5);
      expect(res.clearances.governingDriver).toBe("ELECTRICAL");
      expect(res.clearances.governingRadialLoop_m).toBe(3.5);

      // 2000 A heat-sink checks (Page 15): 4000 MCM / 2027 mm², 4 in² / 2580 mm²
      expect(res.connection.requiredCable_MCM).toBe(4000);
      expect(res.connection.requiredCable_mm2).toBeCloseTo(2027, 0);
      expect(res.connection.requiredBusbar_in2).toBe(4);
      expect(res.connection.requiredBusbar_mm2).toBeCloseTo(2580.6, 0);
      expect(res.connection.terminalMaxTemp_C).toBe(90);
    });
  });

  describe("4. TCR Case Study Closed-Loop Induced Current & Audit (Paper Pages 20–24)", () => {
    it("computes ~4.6–4.8 kA analytical loop current in physics mode and matches 4523 A mock-up in reproduction mode", () => {
      const phys = computeReactorClearances(getPresetReactorTcrCaseStudy("physics"));
      expect(phys.loopCurrent.inducedEmf_V_rms).toBeCloseTo(1.725, 2);
      expect(phys.loopCurrent.L_loop_uH).toBeCloseTo(0.95, 2);
      expect(phys.loopCurrent.X_loop_ohm).toBeCloseTo(0.000358, 5); // 0.358 mΩ
      expect(phys.loopCurrent.analyticalLoopCurrent_A_rms).toBeGreaterThan(4400);
      expect(phys.loopCurrent.analyticalLoopCurrent_A_rms).toBeLessThan(5000);
      expect(phys.loopCurrent.mechanicalVibrationFreq_Hz).toBe(120);
      expect(phys.overallStatus).toBe("FAIL"); // tangential loop routing flagged

      const repro = computeReactorClearances(getPresetReactorTcrCaseStudy("reproduction"));
      expect(repro.loopCurrent.mockupTangentialBenchmark_A_rms).toBe(4523);
      expect(repro.loopCurrent.mockupRadialBenchmark_A_rms).toBe(23.5);
      expect(repro.loopCurrent.effectiveCurrentForSelectedRouting_A_rms).toBe(4523);

      // Switching to radial routing drops induced current dramatically
      const radial = computeReactorClearances({
        ...getPresetReactorTcrCaseStudy("reproduction"),
        leadRouting: "radial_axial_stack",
      });
      expect(radial.loopCurrent.effectiveCurrentForSelectedRouting_A_rms).toBe(23.5);
    });
  });

  describe("5. Sweeps & Catalog Verification", () => {
    it("generates monotonic 1/r^3 field decay sweep, flag thickness U-curve, and derives catalog verification", () => {
      const input = getDefaultReactorInput("400kv_shunt");
      const fieldSweep = computeReactorFieldSweep(input, 10);
      expect(fieldSweep).toHaveLength(11);
      expect(fieldSweep[0].B_rms_mT).toBeGreaterThan(fieldSweep[fieldSweep.length - 1].B_rms_mT);

      const flagSweep = computeFlagLossThicknessSweep(input);
      const minPoint = flagSweep.reduce((a, b) => (b.totalLoss_W < a.totalLoss_W ? b : a));
      expect(minPoint.thickness_mm).toBeGreaterThanOrEqual(10);
      expect(minPoint.thickness_mm).toBeLessThanOrEqual(20);

      const catEntry = CALCULATION_CATALOG.find((c) => c.id === "reactorclearances");
      expect(catEntry).toBeDefined();
      expect(catEntry!.overallVerification).toBe("APPROXIMATE");

      expect(
        deriveRuntimeReactorVerification([
          REACTOR_CLEARANCES_REGISTRY.reactorSkinDepth,
          REACTOR_CLEARANCES_REGISTRY.reactorEddyLossThinPlate,
        ])
      ).toBe("VERIFIED");

      expect(
        deriveRuntimeReactorVerification([
          REACTOR_CLEARANCES_REGISTRY.reactorFaradayLoopEmf,
          REACTOR_CLEARANCES_REGISTRY.reactorLoopInductanceModel,
        ])
      ).toBe("ANALYTICAL_DERIVATION");
    });
  });
});
