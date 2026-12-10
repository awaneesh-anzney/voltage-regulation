import { describe, it, expect } from "vitest";
import {
  computeIeee998Dslp,
  computeIec62305BuildingRisk,
  computeUnifiedLightningProtection,
  solveCoronaRadiusEqC1,
  computeEquivalentBundleRadius,
  getPresetGilgelGibe400kV,
  getPresetAtlApControlBuilding,
  getDefaultLightningInput,
} from "../src/lib/lightningProtectionEngine";
import {
  CALCULATION_CATALOG,
  deriveRuntimeLightningVerification,
  LIGHTNING_PROTECTION_REGISTRY,
} from "../src/lib/calculationCatalog";

describe("Lightning Protection Engine (DSLP) — Audit & Reproduction Suite", () => {
  describe("1. IEEE Std 998-1996 (Gilgel Gibe II 400 kV Switchyard)", () => {
    it("reproduces exact Attachment-1 twin-bundle & tubular bus Rolling Sphere outputs", () => {
      const res = computeIeee998Dslp(getPresetGilgelGibe400kV("reproduction"));

      expect(res.allTargetsProtected).toBe(true);
      expect(res.targetResults).toHaveLength(2);

      // Case 1: Twin bundle 954 MCM ACSR Cardinal at h = 22 m
      const c1 = res.targetResults[0];
      expect(c1.R0_bundle_m).toBeCloseTo(0.082731, 5);
      expect(c1.Rc_corona_m).toBeCloseTo(0.171194, 5);
      expect(c1.R_prime_c_m).toBeCloseTo(0.253925, 5);
      expect(c1.Zs_ohm).toBeCloseTo(341.2832, 2);
      expect(c1.Is_kA).toBeCloseTo(9.1859, 3);
      expect(c1.S_strikeDistance_m).toBeCloseTo(33.8158, 2);
      expect(c1.D_verticalClearance_m).toBeCloseTo(5.75, 2);
      expect(c1.E_sphereOffset_m).toBeCloseTo(28.0658, 2);
      expect(c1.L_halfSpan_m).toBeCloseTo(18.863, 2);
      expect(c1.X_maxAllowableSpacing_m).toBeCloseTo(37.73, 2);
      expect(c1.isInnerSpacingSafe).toBe(true); // 24.0 m <= 37.73 m

      // Case 2: Single Tubular AlMgSi bus OD = 0.25 m at h = 13.125 m
      const c2 = res.targetResults[1];
      expect(c2.Rc_corona_m).toBeCloseTo(0.193255, 5);
      expect(c2.Zs_ohm).toBeCloseTo(307.4778, 2);
      expect(c2.Is_kA).toBeCloseTo(10.1959, 3);
      expect(c2.S_strikeDistance_m).toBeCloseTo(36.1881, 2);
      expect(c2.D_verticalClearance_m).toBeCloseTo(14.625, 3);
      expect(c2.E_sphereOffset_m).toBeCloseTo(21.5631, 2);
      expect(c2.L_halfSpan_m).toBeCloseTo(29.062, 2);
      expect(c2.X_maxAllowableSpacing_m).toBeCloseTo(58.12, 2);
      expect(c2.isInnerSpacingSafe).toBe(true); // 48.0 m <= 58.12 m
    });

    it("solves exact Eq. C.1 corona root in rigorous physics mode (0.193458 m) within <0.02% of PDF", () => {
      const phys = computeIeee998Dslp(getPresetGilgelGibe400kV("physics"));
      const c2 = phys.targetResults[1];
      expect(c2.Rc_corona_m).toBeCloseTo(0.193458, 4);
      expect(c2.X_maxAllowableSpacing_m).toBeCloseTo(58.13, 1);
    });

    it("handles shield wire sag, mast factor k=1.2, 4-mast bay center dip, and quad bundles", () => {
      // Quad bundle R0 check vs twin bundle
      const r0Twin = computeEquivalentBundleRadius(2, 0.015, 0.45);
      const r0Quad = computeEquivalentBundleRadius(4, 0.015, 0.45);
      expect(r0Twin).toBeCloseTo(Math.sqrt(0.015 * 0.45), 6);
      expect(r0Quad).toBeGreaterThan(r0Twin);

      // 4-mast bay center check + sag check
      const res = computeIeee998Dslp({
        ...getPresetGilgelGibe400kV("physics"),
        shieldingType: "lightning_masts",
        shieldMidSpanSag_m: 1.0,
        targets: [
          {
            id: "bay-center",
            name: "4-Mast Bay Equipment",
            nSubConductors: 4,
            diameter_m: 0.03042,
            subConductorSpacing_m: 0.45,
            heightAboveFgl_m: 18.0,
            actualShieldSpacing_m: 30.0,
            isFourMastBay: true,
            mastBayLength_m: 28.0,
            mastBayWidth_m: 24.0,
          },
        ],
      });
      expect(res.kFactorUsed).toBe(1.2);
      expect(res.effectiveShieldHeight_m).toBe(26.75);
      expect(res.targetResults[0].fourMastMaxProtectedHeight_m).not.toBeNull();
      expect(res.targetResults[0].isFourMastCenterSafe).toBe(true);
    });

    it("handles corona solver boundary safely when Vc/E0 >= 2h/e or object > shield height", () => {
      const extreme = solveCoronaRadiusEqC1(1.0, 2500, 1500, 0.02);
      expect(extreme.converged).toBe(false);
      expect(extreme.note).toContain("exceeds maximum");

      const tallObj = computeIeee998Dslp({
        ...getPresetGilgelGibe400kV("physics"),
        shieldHeight_m: 15.0,
        targets: [
          {
            id: "tall",
            name: "Too-tall Equipment",
            nSubConductors: 1,
            diameter_m: 0.25,
            subConductorSpacing_m: 0,
            heightAboveFgl_m: 18.0,
            actualShieldSpacing_m: 10.0,
          },
        ],
      });
      expect(tallObj.targetResults[0].status).toBe("UNPROTECTED");
      expect(tallObj.allTargetsProtected).toBe(false);
    });
  });

  describe("2. IEC 62305-2 / 62305-3 (ATL AP 132 kV Control Building)", () => {
    it("reproduces exact 23-page report risk calculations (AD=7248 m², ND=0.006523, R1=3.9140e-6, 7 down conductors)", () => {
      const res = computeIec62305BuildingRisk(getPresetAtlApControlBuilding("reproduction"));

      expect(res.NG_perKm2Yr).toBeCloseTo(1.8, 4);
      expect(res.AD_rounded_m2).toBe(7248);
      expect(res.ND_perYr).toBeCloseTo(0.0065234, 6);
      expect(res.LA).toBeCloseTo(0.0001, 6);
      expect(res.LB).toBeCloseTo(0.0005, 6);

      expect(res.RA).toBeCloseTo(6.5234e-7, 10);
      expect(res.RB).toBeCloseTo(3.2617e-6, 9);
      expect(res.R1_unprotected).toBeCloseTo(3.9140e-6, 9);
      expect(res.isProtectionStrictlyRequired).toBe(false);

      // Precautionary LPS Class-IV -> 2 * (57 + 10.2) = 134.4 m / 20 = 6.72 -> 7 Nos.
      expect(res.perimeter_m).toBeCloseTo(134.4, 2);
      expect(res.minDownConductors).toBe(7);
      expect(res.worstCaseVerification).toBe("APPROXIMATE"); // Due to LF=0.1 Table C.8 vs L1 Table C.2 note
    });

    it("separates strict IEC 62305-2 Table C.2 L1 (LF=0.02) in physics mode", () => {
      const phys = computeIec62305BuildingRisk(getPresetAtlApControlBuilding("physics"));
      expect(phys.LB).toBeCloseTo(0.0001, 6); // 0.5 * 0.01 * 1 * 0.02
      expect(phys.R1_unprotected).toBeLessThan(2e-6);
      expect(phys.worstCaseVerification).toBe("VERIFIED");
    });
  });

  describe("3. Unified DSLP Engine & Catalog Verification", () => {
    it("produces unified trace and derives worst-case verification automatically in catalog", () => {
      const unified = computeUnifiedLightningProtection(getDefaultLightningInput("400kv_gilgel"));
      expect(unified.traceRows.length).toBeGreaterThanOrEqual(8);
      expect(unified.overallWorstCaseVerification).toBe("ANALYTICAL_DERIVATION");

      const catEntry = CALCULATION_CATALOG.find((c) => c.id === "lightning");
      expect(catEntry).toBeDefined();
      expect(catEntry!.overallVerification).toBe("APPROXIMATE");

      expect(
        deriveRuntimeLightningVerification([
          LIGHTNING_PROTECTION_REGISTRY.ieee998StrikeDistanceRsm,
          LIGHTNING_PROTECTION_REGISTRY.iec62305RiskComponentRx,
        ])
      ).toBe("VERIFIED");
    });
  });
});
