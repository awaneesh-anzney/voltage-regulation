import { describe, it, expect } from "vitest";
import {
  calculateEarthmat,
  calculateDf,
  computeSequenceFaultCurrent,
  getEarthmatPreset,
  IEEE80_MATERIAL_DB,
  SURFACE_MATERIAL_DB,
  IEEE80_TABLE10_DF,
} from "../src/lib/earthmatEngine";
import {
  CALCULATION_CATALOG,
  deriveRuntimeEarthmatVerification,
  EARTHMAT_REGISTRY,
} from "../src/lib/calculationCatalog";

describe("Phase 4 — Enhanced Earthmat & Earthing Resistance Audit (19-Page IEEE 80 PDF)", () => {
  describe("1. IEEE 80-2000 Tables (Table 1/2 Materials, Table 7 Surface, Table 10 Df)", () => {
    it("contains all 13 IEEE 80 Table 1 materials with exact rho_r, TCAP, and Kf constants", () => {
      expect(Object.keys(IEEE80_MATERIAL_DB)).toHaveLength(13);
      expect(IEEE80_MATERIAL_DB.ALUMINIUM_EC.Tm).toBe(657);
      expect(IEEE80_MATERIAL_DB.ALUMINIUM_EC.Kf).toBe(12.12);
      expect(IEEE80_MATERIAL_DB.CCS_40.rho_r).toBe(4.4);
      expect(IEEE80_MATERIAL_DB.CCS_30.rho_r).toBe(5.86);
      expect(IEEE80_MATERIAL_DB.CCS_ROD_20.rho_r).toBe(8.62);
      expect(IEEE80_MATERIAL_DB.STAINLESS_CLAD_STEEL.TCAP).toBe(4.44);
    });

    it("contains all 11 IEEE 80 Table 7 surface materials plus CUSTOM", () => {
      expect(Object.keys(SURFACE_MATERIAL_DB)).toHaveLength(12);
      expect(SURFACE_MATERIAL_DB.CRUSHER_GRANITE_FINES.wetDesign_ohm_m).toBe(1300);
      expect(SURFACE_MATERIAL_DB.ASPHALT.wetDesign_ohm_m).toBe(10000);
    });

    it("matches IEEE 80 Table 10 Decrement Factor Df (60 Hz) within 0.002 across 0.05s..1.00s", () => {
      const rowsFrom05 = IEEE80_TABLE10_DF.filter((r) => r.tf_s >= 0.05);
      for (const row of rowsFrom05) {
        expect(calculateDf(10, row.tf_s, 60, true)).toBeCloseTo(row.xr10, 3);
        expect(calculateDf(20, row.tf_s, 60, true)).toBeCloseTo(row.xr20, 3);
        expect(calculateDf(30, row.tf_s, 60, true)).toBeCloseTo(row.xr30, 3);
        expect(calculateDf(40, row.tf_s, 60, true)).toBeCloseTo(row.xr40, 3);
      }
    });
  });

  describe("2. Section C.1 Fault Current & HV->LV Transformer Transfer (PDF p. 3, 8, 12)", () => {
    it("reproduces Page 8 HV SLG fault (2027.73 A, X/R=3.33) and 3.45 kV LV transfer (653.37 A, X/R=29.31)", () => {
      const res = computeSequenceFaultCurrent({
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
      });

      expect(res.phaseToNeutral_V).toBeCloseTo(127017.06, 0);
      expect(res.I0_lg_A).toBeCloseTo(2027.7, 0);
      expect(res.XR_lg).toBeCloseTo(3.33, 2);

      // Delta-Wye HV->LV transfer (Page 8/12)
      expect(res.R11_ohm!).toBeCloseTo(0.035, 3);
      expect(res.X11_ohm!).toBeCloseTo(1.016, 3);
      expect(res.I0_lv_A!).toBeCloseTo(653.4, 0);
      expect(res.If_lv_A!).toBeCloseTo(1960.1, 0);
      expect(res.XR_lv!).toBeCloseTo(29.3, 1);

      // Exact L-L-G DLG zero-sequence current uses X2*X0 product (|E*Z2 / (Z1*(Z2+Z0)+Z2*Z0)|)
      expect(res.I0_llg_A).toBeCloseTo(1363.65, 1);
    });
  });

  describe("3. Worked Excel Benchmarks: 50 kg (pp. 8–10) & 70 kg (pp. 12–19) + Irregular Grid", () => {
    it("reproduces exact 19-page Excel values in reproduction mode & computes strict IEEE 80 physics in physics mode", () => {
      const repro = calculateEarthmat(getEarthmatPreset("ieee80_excel_70kg", "reproduction"));

      // Step 2 Value Engineering (486.51 mm2, 24.89 mm)
      expect(repro.step2.materialTableUsed).toBe("IEEE80_2000");
      expect(repro.step2.valueEngineering).toBeDefined();
      expect(repro.step2.valueEngineering!.A_req_mm2).toBeCloseTo(486.44, 1);
      expect(repro.step2.valueEngineering!.d_calc_mm).toBeCloseTo(24.89, 1);

      // Step 3 (Cs = 0.697, 50 kg & 70 kg limits)
      expect(repro.step3.reflectionK).toBeCloseTo(-0.955, 2);
      expect(repro.step3.Cs).toBeCloseTo(0.697, 3);
      expect(repro.step3.Estep50).toBeCloseTo(2225.6, 0);
      expect(repro.step3.Etouch50).toBeCloseTo(643.4, 0);
      expect(repro.step3.Estep70).toBeCloseTo(3012.2, 0);
      expect(repro.step3.Etouch70).toBeCloseTo(870.8, 0);

      // Step 4–7 Irregular L-shaped grid (111.85x82.5, A=8073, Lc=3564, LT=3741)
      expect(repro.step4.isIrregularArea).toBe(true);
      expect(repro.step4.LT).toBe(3741);
      expect(repro.step5.Rg_theoretical).toBeCloseTo(0.517, 2);
      expect(repro.step6.IG).toBe(31200);
      expect(repro.step7.GPR).toBeCloseTo(16138.15, 0);

      // Step 8 Full nc & nd geometric factors (na=18.34, nb=1.04, nc=1.085, nd=1.00, n=20.70, Ki=3.707)
      expect(repro.step8.na).toBeCloseTo(18.34, 2);
      expect(repro.step8.nb).toBeCloseTo(1.04, 2);
      expect(repro.step8.nc).toBeCloseTo(1.085, 2);
      expect(repro.step8.nd).toBeCloseTo(1.0, 2);
      expect(repro.step8.n).toBeCloseTo(20.7, 1);
      expect(repro.step8.Ki).toBeCloseTo(3.707, 2);
      expect(repro.step8.Lm).toBeCloseTo(3843.01, 1);
      expect(repro.step8.Ls).toBeCloseTo(2823.45, 1);

      // Es = 1777.07 V, Em (without rods) = 1021.50 V (FAIL), Em (with rods) = 631.08 V (PASS)
      expect(repro.step8.Es).toBeCloseTo(1777.07, 0);
      expect(repro.rodComparison.withoutRods.Em_V).toBeCloseTo(1021.5, 0);
      expect(repro.rodComparison.withoutRods.touchSafe50).toBe(false);
      expect(repro.rodComparison.withoutRods.touchSafe70).toBe(false);
      expect(repro.rodComparison.withRods.Em_V).toBeCloseTo(631.08, 0);
      expect(repro.rodComparison.withRods.touchSafe50).toBe(true);
      expect(repro.rodComparison.withRods.touchSafe70).toBe(true);

      // Strict Physics mode checks exact IEEE 80 Km (0.2679 vs reproduction 0.2097)
      const phys = calculateEarthmat(getEarthmatPreset("ieee80_excel_70kg", "physics"));
      expect(phys.step8.Kii).toBe(1.0);
      expect(phys.step8.Km).toBeCloseTo(0.2679, 3);
      expect(phys.rodComparison.withRods.Em_V).toBeLessThan(phys.rodComparison.withoutRods.Em_V);
      expect(phys.verdict.touchSafe70).toBe(true);
      expect(phys.verdict.stepSafe70).toBe(true);
    });
  });

  describe("4. Priority Substation Presets & Registry/Catalog Verification", () => {
    it("computes valid finite IEEE 80-2000 outputs for 33, 132, 220, and 400 kV substation presets", () => {
      for (const id of [
        "33kv_substation",
        "132kv_substation",
        "220kv_substation",
        "400kv_substation",
      ] as const) {
        const res = calculateEarthmat(getEarthmatPreset(id, "physics"));
        expect(res.step2.materialTableUsed).toBe("IEEE80_2000");
        expect(res.step6.dfFormulaUsed).toBe("IEEE80_EQ79_2TF");
        expect(res.traceRows.length).toBeGreaterThanOrEqual(8);
        expect(Number.isFinite(res.step5.Rg)).toBe(true);
        expect(Number.isFinite(res.step8.Em)).toBe(true);
      }
    });

    it("wires earthmat into calculationCatalog with derived verification tags", () => {
      const cat = CALCULATION_CATALOG.find((c) => c.id === "earthmat");
      expect(cat).toBeDefined();
      expect(cat!.phase).toBe(4);
      expect(cat!.overallVerification).toBe("APPROXIMATE"); // includes optional repro/legacy tags in registry metadata

      expect(
        deriveRuntimeEarthmatVerification([
          EARTHMAT_REGISTRY.earthmatSverakRg,
          EARTHMAT_REGISTRY.earthmatDecrementFactor,
          EARTHMAT_REGISTRY.earthmatGeometricFactors,
        ])
      ).toBe("VERIFIED");

      expect(
        deriveRuntimeEarthmatVerification([
          EARTHMAT_REGISTRY.earthmatSverakRg,
          EARTHMAT_REGISTRY.earthmatFaultCurrentLlg,
        ])
      ).toBe("ANALYTICAL_DERIVATION");
    });
  });

  describe("5. Phase 4 Multi-Input & Boundary Stress Checks", () => {
    it("feeds sequence fault current directly into Step 2/6 when applyCalculatedToGrid is enabled", () => {
      const base = getEarthmatPreset("220kv_substation", "physics");
      const linked = calculateEarthmat({
        ...base,
        faultSource: {
          faultMode: "sequence_lg",
          lineToLineVoltage_V: 220000,
          Rf_ohm: 0,
          R1_ohm: 1.5,
          R2_ohm: 1.5,
          R0_ohm: 4.0,
          X1_ohm: 8.0,
          X2_ohm: 8.0,
          X0_ohm: 24.0,
          applyCalculatedToGrid: true,
        },
      });
      expect(linked.step1Fault).toBeDefined();
      expect(linked.step6.baseCurrentUsed_A).toBeCloseTo(linked.step1Fault!.If_lg_A, 1);
      expect(linked.activeClauses).toContain(EARTHMAT_REGISTRY.earthmatFaultCurrentLg);
    });

    it("evaluates all 13 IEEE 80 Table-1 materials and all 11 Table-7 surfaces with finite outputs", () => {
      const base = getEarthmatPreset("132kv_substation", "physics");
      for (const matKey of Object.keys(IEEE80_MATERIAL_DB)) {
        const r = calculateEarthmat({ ...base, materialKey: matKey });
        expect(Number.isFinite(r.step2.A_req_mm2)).toBe(true);
        expect(Number.isFinite(r.step8.Em)).toBe(true);
      }
      for (const surfKey of Object.keys(SURFACE_MATERIAL_DB)) {
        const r = calculateEarthmat({
          ...base,
          surfaceMaterialKey: surfKey,
          rho_s: SURFACE_MATERIAL_DB[surfKey].wetDesign_ohm_m,
        });
        expect(Number.isFinite(r.step3.Cs)).toBe(true);
        expect(Number.isFinite(r.step3.Etouch70)).toBe(true);
      }
    });

    it("keeps nc=1.0 and nd=1.0 for normal rectangles and stays finite on degenerate fault inputs", () => {
      const rect = calculateEarthmat(getEarthmatPreset("400kv_substation", "physics"));
      expect(rect.step4.isIrregularArea).toBe(false);
      expect(rect.step8.nc).toBe(1.0);
      expect(rect.step8.nd).toBe(1.0);

      const zeroFault = computeSequenceFaultCurrent({
        faultMode: "sequence_llg",
        lineToLineVoltage_V: 0,
        Rf_ohm: -5,
        R1_ohm: 0,
        R2_ohm: 0,
        R0_ohm: 0,
        X1_ohm: 0,
        X2_ohm: 0,
        X0_ohm: 0,
      });
      expect(Number.isFinite(zeroFault.I0_lg_A)).toBe(true);
      expect(Number.isFinite(zeroFault.I0_llg_A)).toBe(true);
    });
  });
});
