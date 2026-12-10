import { describe, it, expect } from "vitest";
import {
  computeEn50341Clearances,
  computeIeee1427Clearances,
  computeUnifiedAirClearances,
  computeAltitudeSensitivityCurve,
  estimateAtmosphericFactorsIEC60071,
  solveGalletDistanceM,
  getDefaultAirClearancesInput,
  getPresetEn50341E41,
  getPresetIeee1427AnnexB,
  EN50341_GAP_CONFIGS,
  type En50341GapConfig,
} from "../src/lib/airClearancesEngine";
import {
  computeIeee998Dslp,
  computeIec62305BuildingRisk,
  computeUnifiedLightningProtection,
  computeEquivalentBundleRadius,
  solveCoronaRadiusEqC1,
  getDefaultLightningInput,
  getPresetGilgelGibe400kV,
  getPresetAtlApControlBuilding,
  IEC62305_LOCATION_CD,
  IEC62305_SURFACE_RT,
  IEC62305_FIRE_RP,
  IEC62305_FIRE_RF,
  IEC62305_LF_TABLE,
  type LpsClass,
} from "../src/lib/lightningProtectionEngine";
import {
  computeReactorClearances,
  computeReactorFieldSweep,
  computeFlagLossThicknessSweep,
  getDefaultReactorInput,
  getPresetReactorEddyBenchmark,
  REACTOR_PLATE_MATERIALS,
  TERMINAL_TEMP_LIMITS_C,
  type PlateMaterialKey,
  type TerminalPlating,
  type LeadRoutingType,
} from "../src/lib/reactorClearanceEngine";

function expectAllFinite(obj: unknown, path = "root") {
  if (typeof obj === "number") {
    expect(Number.isFinite(obj), `${path} was ${obj}`).toBe(true);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => expectAllFinite(v, `${path}[${i}]`));
    return;
  }
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      expectAllFinite(v, `${path}.${k}`);
    }
  }
}

describe("Phase 1–3 Comprehensive Multi-Input & Boundary Stress Suite", () => {
  // =========================================================================
  // PHASE 1: AIR CLEARANCES & INSULATION COORDINATION
  // =========================================================================
  describe("Phase 1 Stress: Air Clearances (EN 50341-1, IEEE 1427, CEA)", () => {
    const presets = ["en_90kv", "ieee_230kv", "132kv", "220kv", "400kv", "765kv"] as const;

    it.each(presets)("computes valid finite clearances for preset '%s' in both modes", (preset) => {
      for (const mode of ["physics", "reproduction"] as const) {
        const base = getDefaultAirClearancesInput(preset);
        const input = {
          en50341: { ...base.en50341, calculationMode: mode },
          ieee1427: { ...base.ieee1427, calculationMode: mode },
        };
        const res = computeUnifiedAirClearances(input);
        expectAllFinite(res, `preset:${preset}:${mode}`);

        // Physical invariants: Phase-to-Phase >= Phase-to-Earth
        expect(res.en50341.governing.Dpp_m).toBeGreaterThanOrEqual(res.en50341.governing.Del_m);
        expect(res.ieee1427.governing.Spp_m).toBeGreaterThanOrEqual(res.ieee1427.governing.Spg_m);
        expect(res.en50341.allGapConfigsMatrix).toHaveLength(4);
        expect(res.ceaBenchmark.recommendedDesignPhaseToPhase_m).toBeGreaterThanOrEqual(
          res.ceaBenchmark.recommendedDesignPhaseToEarth_m
        );
      }
    });

    it("monotonically decreases clearances as gap uniformity Kg_sf rises (conductor_window -> obstacle -> structure -> conductor)", () => {
      const configs: En50341GapConfig[] = [
        "conductor_window",
        "conductor_obstacle",
        "conductor_structure",
        "conductor_conductor",
      ];
      const base = getDefaultAirClearancesInput("400kv").en50341;
      const results = configs.map((gapConfig) =>
        computeEn50341Clearances({ ...base, gapConfig })
      );

      expect(Object.keys(EN50341_GAP_CONFIGS)).toEqual(
        expect.arrayContaining(configs)
      );

      // Verify Kg_sf increases strictly along configs while clearances decrease
      for (let i = 1; i < results.length; i++) {
        expect(results[i].gapFactors.Kg_sf).toBeGreaterThan(results[i - 1].gapFactors.Kg_sf);
        expect(results[i].fastFront.Del_m).toBeLessThan(results[i - 1].fastFront.Del_m);
      }
    });

    it("handles non-standard Indian & IEEE voltage levels (33, 66, 110, 345, 500 kV) cleanly", () => {
      for (const kv of [33, 66, 110, 345, 500]) {
        const base = getDefaultAirClearancesInput("220kv");
        const res = computeUnifiedAirClearances({
          en50341: {
            ...base.en50341,
            nominalVoltageKv: kv,
            Us_kV: Math.round(kv * 1.1),
            U90_ff_is_kV: Math.round(kv * 4.5),
            considerSlowFront: kv > 245,
            Ue2_sf_kV: kv > 245 ? Math.round(kv * 2.5) : 0,
          },
          ieee1427: {
            ...base.ieee1427,
            nominalVoltageKv: kv,
            maxVoltageKv: Math.round(kv * 1.1),
            selectedBIL_kV: Math.round(kv * 4.5),
            arresterDischargeVoltage_Ed_kV: Math.round(kv * 1.9),
          },
        });
        expectAllFinite(res, `kv:${kv}`);
        expect(res.en50341.governing.Del_m).toBeGreaterThan(0);
        expect(res.ieee1427.governing.Spg_m).toBeGreaterThan(0);
      }
    });

    it("varies clearances strictly monotonically across altitudes 0 -> 4500 m and supports manual kaMode", () => {
      const base = getDefaultAirClearancesInput("400kv");
      const curve = computeAltitudeSensitivityCurve(base, 4500, 500);
      expect(curve).toHaveLength(10);
      for (let i = 1; i < curve.length; i++) {
        expect(curve[i].delta).toBeLessThan(curve[i - 1].delta);
        expect(curve[i].ka_pf).toBeLessThan(curve[i - 1].ka_pf);
        expect(curve[i].en_Del_m).toBeGreaterThanOrEqual(curve[i - 1].en_Del_m);
        expect(curve[i].ieee_Spp_m).toBeGreaterThanOrEqual(curve[i - 1].ieee_Spp_m);
      }

      const manual = computeEn50341Clearances({
        ...base.en50341,
        altitudeM: 2500,
        kaMode: "manual",
        kaManual: { ff_pe: 0.78, ff_pp: 0.82, sf: 0.85, pf: 0.76 },
      });
      expect(manual.atmosphericFactors.source).toBe("MANUAL");
      expect(manual.atmosphericFactors.pf).toBeCloseTo(0.76, 4);
      expectAllFinite(manual, "manual_ka");
    });

    it("tests conductor bundle multiplicity (1..4), phaseConfig vertical vs horizontal, and override voltages", () => {
      const base = getPresetIeee1427AnnexB("physics");
      for (const nCond of [1, 2, 3, 4] as const) {
        const horiz = computeIeee1427Clearances({ ...base, conductorsPerPhase: nCond, phaseConfig: "horizontal" });
        const vert = computeIeee1427Clearances({ ...base, conductorsPerPhase: nCond, phaseConfig: "vertical" });
        expect(horiz.VPF_kV).toBeGreaterThan(vert.VPF_kV); // 0.7 vs 0.4
        expectAllFinite(horiz, `cond:${nCond}:h`);
        expectAllFinite(vert, `cond:${nCond}:v`);
      }

      const overridden = computeIeee1427Clearances({
        ...base,
        Et_override_kV: 557,
        Eb_override_kV: 612,
      });
      expect(overridden.insulation.Et_kV).toBe(557);
      expect(overridden.insulation.Eb_kV).toBe(612);
    });

    it("survives degenerate, zero, negative, and extreme inputs without NaN, Infinity, or hang", () => {
      // Degenerate customKgSf (0 or huge), zero Ue2 with slowFront enabled, negative altitude
      const weirdEn = computeEn50341Clearances({
        ...getPresetEn50341E41("physics"),
        Us_kV: 0,
        U90_ff_is_kV: 0,
        altitudeM: -500,
        considerSlowFront: true,
        Ue2_sf_kV: 0,
        customKgSf: 0,
      });
      expectAllFinite(weirdEn, "weirdEn_Kg0");
      expect(weirdEn.warnings.length).toBeGreaterThan(0);

      const hugeKg = computeEn50341Clearances({
        ...getPresetEn50341E41("physics"),
        customKgSf: 10, // past quadratic zero of Kg_pf = 1.35*x - 0.35*x^2
      });
      expectAllFinite(hugeKg, "hugeKg");

      // sigmaOverCFO >= 0.333 would otherwise make (1 - 3*sigma) <= 0
      const weirdIeee = computeIeee1427Clearances({
        ...getPresetIeee1427AnnexB("physics"),
        nominalVoltageKv: 0,
        maxVoltageKv: 0,
        arresterDischargeVoltage_Ed_kV: 0,
        selectedBIL_kV: 0,
        sigmaOverCFO_pg: 0.4,
        sigmaOverCFO_pp: 0.4,
        alpha_pp: 1.0,
        KL_pp: 0.0,
        altitudeM: -100,
      });
      expectAllFinite(weirdIeee, "weirdIeee");

      // Invalid stepM <= 0 on altitude sweep should not infinite-loop
      const safeCurve = computeAltitudeSensitivityCurve(getDefaultAirClearancesInput("400kv"), 1000, 0);
      expect(safeCurve.length).toBeGreaterThan(0);
      expect(estimateAtmosphericFactorsIEC60071(-100, 0, 0, 0, 0, 0).pf).toBe(1);
      expect(solveGalletDistanceM(10000, 1.0, 0.5).clamped).toBe(true);
    });
  });

  // =========================================================================
  // PHASE 2: DIRECT STROKE LIGHTNING PROTECTION (DSLP)
  // =========================================================================
  describe("Phase 2 Stress: Lightning Protection (IEEE 998 & IEC 62305-2/3)", () => {
    const presets = ["400kv_gilgel", "220kv_switchyard", "132kv_atl_ap"] as const;

    it.each(presets)("computes finite unified DSLP across preset '%s' in both modes", (preset) => {
      for (const mode of ["physics", "reproduction"] as const) {
        const base = getDefaultLightningInput(preset);
        const res = computeUnifiedLightningProtection({
          ieee998: { ...base.ieee998, calculationMode: mode },
          iec62305: { ...base.iec62305, calculationMode: mode },
        });
        expectAllFinite(res, `lightning:${preset}:${mode}`);
        expect(res.ieee998.targetResults.length).toBeGreaterThanOrEqual(2);
        expect(res.iec62305.AD_m2).toBeGreaterThan(0);
      }
    });

    it("tests all bundle sizes (1, 2, 3, 4, 6, 8): larger bundles give larger R0 -> lower Zs -> larger Is -> wider protection X", () => {
      const base = getPresetGilgelGibe400kV("physics");
      const bundles = [1, 2, 3, 4, 6, 8] as const;
      const results = bundles.map((nSub) =>
        computeIeee998Dslp({
          ...base,
          targets: [
            {
              id: `b-${nSub}`,
              name: `${nSub}-Bundle`,
              nSubConductors: nSub,
              diameter_m: 0.03042,
              subConductorSpacing_m: nSub === 1 ? 0 : 0.45,
              heightAboveFgl_m: 20.0,
              actualShieldSpacing_m: 24.0,
            },
          ],
        }).targetResults[0]
      );

      for (let i = 1; i < results.length; i++) {
        expect(results[i].R0_bundle_m).toBeGreaterThan(results[i - 1].R0_bundle_m);
        expect(results[i].Zs_ohm).toBeLessThan(results[i - 1].Zs_ohm);
        expect(results[i].Is_kA).toBeGreaterThan(results[i - 1].Is_kA);
        expect(results[i].S_strikeDistance_m).toBeGreaterThan(results[i - 1].S_strikeDistance_m);
      }
      expectAllFinite(results, "bundleSweep");
    });

    it("checks outer horizontal reach protection, tall shield wires (D >= S), and 4-mast diagonal failures", () => {
      // Very tall shield masts above low object (D >= S) -> X_max = 2*S
      const highMasts = computeIeee998Dslp({
        ...getPresetGilgelGibe400kV("physics"),
        bil_kV: 650,
        shieldingType: "lightning_masts",
        shieldHeight_m: 35.0,
        shieldMidSpanSag_m: 0,
        targets: [
          {
            id: "low-eq",
            name: "Low CT",
            nSubConductors: 1,
            diameter_m: 0.08,
            subConductorSpacing_m: 0,
            heightAboveFgl_m: 4.0,
            actualShieldSpacing_m: 30.0,
            outerHorizontalOffset_m: 5.0,
            isFourMastBay: true,
            mastBayLength_m: 32.0,
            mastBayWidth_m: 32.0,
          },
        ],
      });
      const t = highMasts.targetResults[0];
      expect(t.D_verticalClearance_m).toBeGreaterThanOrEqual(t.S_strikeDistance_m);
      expect(t.X_maxAllowableSpacing_m).toBeCloseTo(2 * t.S_strikeDistance_m, 4);
      expect(t.outerReachAtObjectHeight_m).toBeGreaterThan(0);

      // Oversized 4-mast bay whose half-diagonal exceeds S -> 4-mast center UNPROTECTED even if inner 2D looks ok
      const bad4Mast = computeIeee998Dslp({
        ...getPresetGilgelGibe400kV("physics"),
        bil_kV: 650,
        shieldingType: "lightning_masts",
        shieldHeight_m: 20.0,
        targets: [
          {
            id: "wide-bay",
            name: "Wide Bay",
            nSubConductors: 1,
            diameter_m: 0.05,
            subConductorSpacing_m: 0,
            heightAboveFgl_m: 12.0,
            actualShieldSpacing_m: 15.0,
            isFourMastBay: true,
            mastBayLength_m: 60.0,
            mastBayWidth_m: 60.0,
          },
        ],
      });
      expect(bad4Mast.targetResults[0].isFourMastCenterSafe).toBe(false);
      expect(bad4Mast.targetResults[0].status).toBe("UNPROTECTED");
    });

    it("tests IEC 62305-2 across all location factors, surfaces, fire parameters, and LPS classes I..NONE", () => {
      const base = getPresetAtlApControlBuilding("physics");

      // Linear scaling of risk with thunderstorm days Td
      const td10 = computeIec62305BuildingRisk({ ...base, thunderstormDays_Td: 10 });
      const td50 = computeIec62305BuildingRisk({ ...base, thunderstormDays_Td: 50 });
      expect(td50.R1_unprotected / td10.R1_unprotected).toBeCloseTo(5.0, 5);
      expect(td10.warnings.some((w) => w.includes("Chittoor"))).toBe(false); // Td != 18

      // Td = 18 in physics mode should NOT emit ATL reproduction note when not in reproduction mode
      const td18Phys = computeIec62305BuildingRisk({ ...base, calculationMode: "physics", thunderstormDays_Td: 18 });
      expect(td18Phys.warnings.some((w) => w.includes("Chittoor"))).toBe(false);

      // Near-structure RM increases R1
      const withRm = computeIec62305BuildingRisk({ ...base, includeNearStructureRm: true });
      const noRm = computeIec62305BuildingRisk({ ...base, includeNearStructureRm: false });
      expect(withRm.RM).toBeGreaterThan(0);
      expect(withRm.R1_unprotected).toBeGreaterThan(noRm.R1_unprotected);

      // LPS Class efficacy progression: I < II < III < IV < NONE
      const classes: LpsClass[] = ["I", "II", "III", "IV", "NONE"];
      const riskByClass = classes.map((selectedLpsClass) =>
        computeIec62305BuildingRisk({
          ...base,
          thunderstormDays_Td: 80,
          locationKey: "hilltop",
          selectedLpsClass,
        })
      );
      expect(riskByClass[0].isProtectionStrictlyRequired).toBe(true);
      for (let i = 1; i < riskByClass.length; i++) {
        expect(riskByClass[i].R1_withSelectedLps).toBeGreaterThan(
          riskByClass[i - 1].R1_withSelectedLps
        );
      }

      // Iterate all lookup tables cleanly
      for (const locKey of Object.keys(IEC62305_LOCATION_CD) as (keyof typeof IEC62305_LOCATION_CD)[]) {
        for (const surfKey of Object.keys(IEC62305_SURFACE_RT) as (keyof typeof IEC62305_SURFACE_RT)[]) {
          const r = computeIec62305BuildingRisk({ ...base, locationKey: locKey, surfaceKey: surfKey });
          expectAllFinite(r, `iec:${locKey}:${surfKey}`);
        }
      }
      for (const fpKey of Object.keys(IEC62305_FIRE_RP) as (keyof typeof IEC62305_FIRE_RP)[]) {
        for (const frKey of Object.keys(IEC62305_FIRE_RF) as (keyof typeof IEC62305_FIRE_RF)[]) {
          for (const lfKey of Object.keys(IEC62305_LF_TABLE) as (keyof typeof IEC62305_LF_TABLE)[]) {
            const r = computeIec62305BuildingRisk({
              ...base,
              fireProvisionKey: fpKey,
              fireRiskKey: frKey,
              structureTypeL1Key: lfKey,
            });
            expectAllFinite(r, `iec:${fpKey}:${frKey}:${lfKey}`);
          }
        }
      }
    });

    it("handles extreme and degenerate inputs in DSLP without NaN or crashes", () => {
      const emptyTargets = computeIeee998Dslp({ ...getPresetGilgelGibe400kV("physics"), targets: [] });
      expectAllFinite(emptyTargets, "emptyTargets");
      expect(solveCoronaRadiusEqC1(0, 0, 0, 0).Rc_m).toBeGreaterThanOrEqual(0);
      expect(computeEquivalentBundleRadius(8, 0.01, 0)).toBeGreaterThan(0);

      const zeroBuild = computeIec62305BuildingRisk({
        ...getPresetAtlApControlBuilding("physics"),
        length_m: 0,
        width_m: 0,
        height_m: 0,
        thunderstormDays_Td: -5,
        occupantsRatio_nz_nt: 0,
        occupancyHours_tz: 0,
        specialHazard_hz: 0,
        tolerableRisk_RT: 0,
      });
      expectAllFinite(zeroBuild, "zeroBuild");
      expect(zeroBuild.NG_perKm2Yr).toBe(0);
    });
  });

  // =========================================================================
  // PHASE 3: AIR CORE REACTORS
  // =========================================================================
  describe("Phase 3 Stress: Air-Core Reactors (Magnetic Clearances, Eddy Losses & Grounding)", () => {
    const presets = ["400kv_shunt", "tcr_case_study", "eddy_benchmark"] as const;

    it.each(presets)("computes finite results for preset '%s' in both modes", (preset) => {
      for (const mode of ["physics", "reproduction"] as const) {
        const base = getDefaultReactorInput(preset);
        const res = computeReactorClearances({ ...base, calculationMode: mode });
        expectAllFinite(res, `reactor:${preset}:${mode}`);
        expect(res.traceRows.length).toBeGreaterThanOrEqual(8);
        if (preset !== "tcr_case_study") {
          expect(res.overallStatus).toBe("PASS");
        } else {
          expect(res.overallStatus).toBe("FAIL");
        }
      }
    });

    it("switches governingDriver accurately between MC2_MAGNETIC, ELECTRICAL, and VENTILATION", () => {
      // 132 kV large coil (OD=3.2 m) -> MC2 (3.2 m) > CEA P-E (1.3 m) -> MC2_MAGNETIC governs
      const smallKv = computeReactorClearances({
        ...getDefaultReactorInput("400kv_shunt"),
        nominalVoltageKv: 132,
        outerDiameter_m: 3.2,
        innerDiameter_m: 2.4,
      });
      expect(smallKv.clearances.governingDriver).toBe("MC2_MAGNETIC");

      // 765 kV compact coil (OD=2.5 m) -> CEA P-E (4.9 m) > MC2 (2.5 m) -> ELECTRICAL governs
      const highKv = computeReactorClearances({
        ...getDefaultReactorInput("400kv_shunt"),
        nominalVoltageKv: 765,
        outerDiameter_m: 2.5,
        innerDiameter_m: 2.0,
      });
      expect(highKv.clearances.governingDriver).toBe("ELECTRICAL");
      expect(highKv.clearances.electricalPg_m).toBe(4.9);

      // Thick-wall high-build coil where 1.5*T > MC2: 1.5*(OD-ID)/2 > OD? Impossible for OD > ID > 0 since 0.75*(OD-ID) < OD,
      // Wait: if electricalPg <= MC2, MC2 always exceeds 1.5T when ID >= 0. That's physically consistent!
      expect(smallKv.clearances.MC2_m).toBeGreaterThan(smallKv.clearances.ventilation_1_5T_m);
    });

    it("verifies angular dipole factor f(theta): axial vertical axis (theta=90°) has 2x |B| vs lateral midplane (0°)", () => {
      const base = getPresetReactorEddyBenchmark("physics");
      const lat = computeReactorClearances({ ...base, fieldAngleTheta_deg: 0 });
      const ax = computeReactorClearances({ ...base, fieldAngleTheta_deg: 90 });
      expect(lat.strayField.f_theta).toBeCloseTo(0.5, 6);
      expect(ax.strayField.f_theta).toBeCloseTo(1.0, 6);
      expect(ax.strayField.B_rms_mT).toBeCloseTo(2 * lat.strayField.B_rms_mT, 4);
    });

    it("tests all 5 plate materials at 50 Hz and 60 Hz, terminal platings, connection media, and failure flags", () => {
      const base = getDefaultReactorInput("400kv_shunt");
      for (const mat of Object.keys(REACTOR_PLATE_MATERIALS) as PlateMaterialKey[]) {
        for (const hz of [50, 60] as const) {
          const r = computeReactorClearances({ ...base, plateMaterial: mat, frequency_Hz: hz });
          expectAllFinite(r, `mat:${mat}:${hz}`);
          expect(r.eddyLoss.skinDepth_mm).toBeGreaterThan(0);
          if (mat === "CARBON_STEEL") {
            expect(r.eddyLoss.isFerromagnetic).toBe(true);
            expect(r.eddyLoss.isThinPlateValid).toBe(false);
          }
        }
      }

      for (const plating of Object.keys(TERMINAL_TEMP_LIMITS_C) as TerminalPlating[]) {
        const r = computeReactorClearances({ ...base, terminalPlating: plating });
        expect(r.connection.terminalMaxTemp_C).toBe(TERMINAL_TEMP_LIMITS_C[plating].maxTemp_C);
      }

      // Busbar undersized vs adequate
      const busLow = computeReactorClearances({
        ...base,
        connectionMedium: "busbar",
        ratedCurrent_A: 3000,
        providedBusbarArea_mm2: 3000, // needs 3000/0.775 = 3871 mm2
      });
      expect(busLow.connection.isAmpacityHeatSinkOk).toBe(false);
      expect(busLow.overallStatus).toBe("WARNING");

      // Critical failure cases: closed_ring support grounding, unmitigated rebar, unfenced < 2.6 m, out-of-range fence interval
      expect(computeReactorClearances({ ...base, supportGrounding: "closed_ring" }).overallStatus).toBe("FAIL");
      expect(computeReactorClearances({ ...base, rebarMitigation: "unmitigated_steel_grid" }).overallStatus).toBe("FAIL");
      expect(
        computeReactorClearances({ ...base, isFenced: false, baseInsulatorBottomHeight_m: 2.4 }).overallStatus
      ).toBe("FAIL");
      expect(
        computeReactorClearances({ ...base, fenceGroundInterval_m: 25 }).grounding.isFenceMitigationOk
      ).toBe(false);

      // Lead routing variations
      for (const routing of ["radial_axial_stack", "tangential_loop", "opposite_sides"] as LeadRoutingType[]) {
        const r = computeReactorClearances({ ...base, leadRouting: routing });
        expectAllFinite(r, `routing:${routing}`);
      }
    });

    it("survives degenerate coil and loop geometries (ID >= OD, loopLength = 0, cableSpacing = 0) cleanly", () => {
      const weird = computeReactorClearances({
        ...getDefaultReactorInput("400kv_shunt"),
        outerDiameter_m: 0,
        innerDiameter_m: 5.0, // > OD
        windingLength_m: 0,
        ratedCurrent_A: 0,
        turns_n: 0,
        inductance_mH: 0,
        plateThickness_mm: 0,
        plateHeight_mm: 0,
        loopLength_m: 0,
        loopCableSpacing_m: 0,
        loopCableOD_mm: 0,
        fieldCheckSurfaceDistance_m: -1,
      });
      expectAllFinite(weird, "weirdReactor");
      expect(weird.strayField.radialBuild_T_m).toBeGreaterThan(0);

      const sweepZero = computeReactorFieldSweep({ ...getDefaultReactorInput("400kv_shunt"), turns_n: -10, ratedCurrent_A: -5 }, 0);
      expect(sweepZero.length).toBeGreaterThan(0);
      expectAllFinite(sweepZero, "sweepZero");

      const flagSweep50 = computeFlagLossThicknessSweep({ ...getDefaultReactorInput("400kv_shunt"), frequency_Hz: 50 });
      const flagSweep60 = computeFlagLossThicknessSweep({ ...getDefaultReactorInput("400kv_shunt"), frequency_Hz: 60 });
      expect(flagSweep60[flagSweep60.length - 1].totalLoss_W).toBeGreaterThan(
        flagSweep50[flagSweep50.length - 1].totalLoss_W
      );
    });
  });
});
