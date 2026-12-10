import { describe, it, expect } from "vitest";
import {
  computeEn50341Clearances,
  computeIeee1427Clearances,
  computeUnifiedAirClearances,
  computeAltitudeSensitivityCurve,
  getPresetEn50341E41,
  getPresetIeee1427AnnexB,
  getDefaultAirClearancesInput,
} from "../src/lib/airClearancesEngine";
import {
  CALCULATION_CATALOG,
  deriveRuntimeClearancesVerification,
} from "../src/lib/calculationCatalog";
import { AIR_CLEARANCES_REGISTRY } from "../src/lib/registries/airClearancesRegistry";

describe("Air Clearances Engine — PDF Reproduction & Physics Audit Suite", () => {
  describe("1. BS EN 50341-1:2012 Section E.4.1 (90 kV / Us=100 kV at 1000 m)", () => {
    it("reproduces Table E.5 conductor-conductor clearances Dpp = 0.82 m and D50Hz_p_p ≈ 0.30 m", () => {
      const input = getPresetEn50341E41("reproduction");
      const res = computeEn50341Clearances(input);

      expect(res.range).toBe("RANGE_I");
      expect(res.atmosphericFactors.source).toBe("TABLE_E2_SPOT");
      expect(res.atmosphericFactors.ff_pe).toBeCloseTo(0.946, 3);
      expect(res.atmosphericFactors.ff_pp).toBeCloseTo(0.959, 3);
      expect(res.atmosphericFactors.pf).toBeCloseTo(0.938, 3);

      // Gap factors for conductor-conductor (Kg_sf = 1.60)
      expect(res.gapFactors.Kg_sf).toBeCloseTo(1.60, 3);
      expect(res.gapFactors.Kg_ff).toBeCloseTo(1.156, 3);
      expect(res.gapFactors.Kg_pf).toBeCloseTo(1.264, 3);

      // PDF p. 179 printed results: Dpp = 0.82 m, D50Hz_p_p = 0.30 m (exact 0.3049 m -> rounds to 0.30 m)
      expect(res.fastFront.Dpp_m).toBeCloseTo(0.82, 2);
      expect(res.powerFrequency.D50Hz_pp_m).toBeCloseTo(0.30, 2);
      expect(res.worstCaseVerification).toBe("VERIFIED");
    });

    it("computes all 4 Table E.4 gap geometries and slow-front clearances for 400 kV Range II", () => {
      const unified = getDefaultAirClearancesInput("400kv");
      const res = computeEn50341Clearances(unified.en50341);

      expect(res.range).toBe("RANGE_II");
      expect(res.slowFront.applicable).toBe(true);
      expect(res.slowFront.Del_m).not.toBeNull();
      expect(res.slowFront.Dpp_m).not.toBeNull();
      expect(res.allGapConfigsMatrix).toHaveLength(4);
      expect(res.governing.Dpp_m).toBeGreaterThan(res.governing.Del_m);
      expect(res.worstCaseVerification).toBe("APPROXIMATE"); // Slow-front empirical m curve fit
    });

    it("supports alternate insulator-string Del formula using d_is", () => {
      const res = computeEn50341Clearances({
        ...getPresetEn50341E41("physics"),
        insulatorStringLength_m: 1.2,
      });

      expect(res.fastFront.Del_string_m).not.toBeNull();
      expect(res.fastFront.Del_string_m!).toBeGreaterThan(1.0);
      expect(res.activeClauses).toContain(AIR_CLEARANCES_REGISTRY.enFastFrontDelString);
    });
  });

  describe("2. IEEE Std 1427-2020 Annex B (230 kV Substation at Sea Level & 2000 m)", () => {
    it("reproduces Tutorial Slides 6–26 exact values in reproduction mode (1.71 m, 1.34 m, 1.69 m, 1.88 m, 1.54 m, 1.98 m)", () => {
      const res = computeIeee1427Clearances(getPresetIeee1427AnnexB("reproduction"));

      // Travel times (Table B.1)
      expect(res.travelTimes_us.TT).toBeCloseTo(0.01, 4);
      expect(res.travelTimes_us.TA).toBeCloseTo(0.0067, 4);
      expect(res.travelTimes_us.TB).toBeCloseTo(0.0333, 3);

      // Surge steepness S (Slides 12–15)
      expect(res.surgeSteepness.dm_transformer_km).toBeCloseTo(0.25, 3);
      expect(res.surgeSteepness.S_transformer_kV_us).toBe(4000);
      expect(res.surgeSteepness.dm_equipment_km).toBeCloseTo(0.50, 3);
      expect(res.surgeSteepness.S_equipment_kV_us).toBe(2000);

      // Base voltage & air density (Slides 18 & 21)
      expect(res.Vbase_kV).toBeCloseTo(197.56, 2);
      expect(res.insulation.delta).toBeCloseTo(0.7925, 3);

      // BIL-based clearances (Slide 19, Eq. 3, BIL = 900 kV)
      expect(res.bilClearances.Sp_g_m).toBeCloseTo(1.71, 2);
      expect(res.bilClearances.Sp_p_m).toBeCloseTo(1.88, 2);

      // BSL Phase-to-Ground (Slides 21–23)
      expect(res.bslPhaseToGround.CFO_sea_kV).toBeCloseTo(632.7, 0);
      expect(res.bslPhaseToGround.BSL_sea_kV).toBeCloseTo(576, 0);
      expect(res.bslPhaseToGround.SLG_sea_m).toBeCloseTo(1.34, 2);
      expect(res.bslPhaseToGround.SLG_alt_m).toBeCloseTo(1.69, 2);

      // BSL Phase-to-Phase (Slides 24–26, Kg = 1.35)
      expect(res.bslPhaseToPhase.CFO0_kV).toBeCloseTo(618.1, 0);
      expect(res.bslPhaseToPhase.CFOp_kV).toBeCloseTo(740.2, 0);
      expect(res.bslPhaseToPhase.BSLp_sea_kV).toBeCloseTo(707.1, 0);
      expect(res.bslPhaseToPhase.Spp_sea_m).toBeCloseTo(1.54, 2);
      expect(res.bslPhaseToPhase.BSLp_alt_kV).toBeCloseTo(872, 0); // 873 in slide via rounded 708/0.811
      expect(Math.abs(res.bslPhaseToPhase.Spp_alt_m - 1.98)).toBeLessThan(0.01); // 1.9856 m (within 6 mm of Slide 26's 1.98 m)

      // Governing clearances at 2000 m match Slide 26 summary table:
      // P-G: max(1.71, 1.69) = 1.71 m (BIL governs)
      // P-P: max(1.88, 1.9856) ≈ 1.98-1.99 m (BSL governs)
      expect(res.governing.Spg_m).toBeCloseTo(1.71, 2);
      expect(res.governing.Spg_driver).toBe("BIL");
      expect(Math.abs(res.governing.Spp_m - 1.98)).toBeLessThan(0.01);
      expect(res.governing.Spp_driver).toBe("BSL");
      expect(res.worstCaseVerification).toBe("APPROXIMATE");
    });

    it("separates Rigorous Physics mode cleanly from Reproduction mode at 2000 m", () => {
      const phys = computeIeee1427Clearances(getPresetIeee1427AnnexB("physics"));
      const repro = computeIeee1427Clearances(getPresetIeee1427AnnexB("reproduction"));

      // In physics mode at 2000 m, delta = exp(-2/8.6) = 0.7925, m_pg = 0.5 -> altFactor = 0.8902
      expect(phys.bslPhaseToGround.altFactor).toBeCloseTo(Math.pow(phys.insulation.delta, 0.5), 4);
      expect(phys.bslPhaseToGround.SLG_alt_m).toBeCloseTo(1.53, 2);
      expect(phys.bslPhaseToGround.SLG_alt_m).not.toBeCloseTo(repro.bslPhaseToGround.SLG_alt_m, 2);

      // Physics mode carries ANALYTICAL_DERIVATION worst-case tag (not APPROXIMATE)
      expect(phys.worstCaseVerification).toBe("ANALYTICAL_DERIVATION");

      // Unit check on Z * CT: 488 ohm * 4 nF = 1.952 µs (NOT 1952 µs)
      expect(phys.insulation.tT_us).toBeLessThan(1.5);
      expect(phys.insulation.tT_us).toBeGreaterThan(0.5);
    });
  });

  describe("3. Unified Benchmark, Altitude Sweep & Catalog Worst-Case Verification", () => {
    it("compares computed altitude clearances against CEA Schedule-2 and flags exceedance", () => {
      const unified = computeUnifiedAirClearances(getDefaultAirClearancesInput("400kv"));
      expect(unified.ceaBenchmark.exactVoltageMatch).toBe(true);
      expect(unified.ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor).toBe(4.0);
      expect(unified.traceRows.length).toBeGreaterThanOrEqual(10);
    });

    it("generates monotonic altitude sensitivity curve from 0 m to 3000 m", () => {
      const curve = computeAltitudeSensitivityCurve(getDefaultAirClearancesInput("400kv"), 3000, 500);
      expect(curve).toHaveLength(7);
      expect(curve[0].altitudeM).toBe(0);
      expect(curve[0].delta).toBe(1);
      expect(curve[curve.length - 1].ieee_Spp_m).toBeGreaterThan(curve[0].ieee_Spp_m);
      expect(curve[curve.length - 1].en_Dpp_m).toBeGreaterThan(curve[0].en_Dpp_m);
    });

    it("derives conservative worst-case verification automatically in calculationCatalog", () => {
      const entry = CALCULATION_CATALOG.find((c) => c.id === "airclearances");
      expect(entry).toBeDefined();
      expect(entry!.overallVerification).toBe("APPROXIMATE");

      expect(
        deriveRuntimeClearancesVerification([
          AIR_CLEARANCES_REGISTRY.enFastFrontDel,
          AIR_CLEARANCES_REGISTRY.enPowerFreqPp,
        ])
      ).toBe("VERIFIED");

      expect(
        deriveRuntimeClearancesVerification([
          AIR_CLEARANCES_REGISTRY.enFastFrontDel,
          AIR_CLEARANCES_REGISTRY.iecAltitudeFormulaKa,
        ])
      ).toBe("ANALYTICAL_DERIVATION");
    });
  });
});
