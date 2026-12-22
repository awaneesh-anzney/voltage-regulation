import { describe, it, expect } from "vitest";
import {
  computeEn50341Clearances,
  computeIeee1427Clearances,
  computeUnifiedAirClearances,
  getDefaultAirClearancesInput,
  getPresetIeee1427AnnexB,
} from "../src/lib/airClearancesEngine";
import {
  computeIeee998Dslp,
  computeIec62305BuildingRisk,
  computeUnifiedLightningProtection,
  getDefaultLightningInput,
  getPresetGilgelGibe400kV,
  getPresetAtlApControlBuilding,
} from "../src/lib/lightningProtectionEngine";
import {
  computeReactorClearances,
  getDefaultReactorInput,
} from "../src/lib/reactorClearanceEngine";
import {
  calculateEarthmat,
  getEarthmatPreset,
  computeSequenceFaultCurrent,
  SURFACE_MATERIAL_DB,
  type EarthmatInput,
} from "../src/lib/earthmatEngine";
import { computeSCForces, getDefaultInputs as getDefaultScInputs } from "../src/lib/scForcesEngine";
import { validateSCInputs } from "../src/lib/scValidation";
import { CALCULATION_CATALOG } from "../src/lib/calculationCatalog";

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

describe("Phases 1–4 Real-World Engineering Scenarios & Integration Audit", () => {
  // =========================================================================
  // PHASE 1: REAL-WORLD OHL & SUBSTATION AIR CLEARANCES
  // =========================================================================
  describe("Phase 1 Real-World: Altitude, Arrester Placement & Utility Voltages", () => {
    it("Himalayan 3500 m 400 kV substation exceeds sea-level CEA Schedule-2 and enlarges recommended clearance", () => {
      const seaLevel = computeUnifiedAirClearances({
        en50341: { ...getDefaultAirClearancesInput("400kv").en50341, altitudeM: 0 },
        ieee1427: { ...getDefaultAirClearancesInput("400kv").ieee1427, altitudeM: 0 },
      });
      const himalaya = computeUnifiedAirClearances({
        en50341: { ...getDefaultAirClearancesInput("400kv").en50341, altitudeM: 3500 },
        ieee1427: { ...getDefaultAirClearancesInput("400kv").ieee1427, altitudeM: 3500 },
      });

      expectAllFinite(seaLevel, "400kv_0m");
      expectAllFinite(himalaya, "400kv_3500m");
      expect(himalaya.en50341.governing.Del_m).toBeGreaterThan(seaLevel.en50341.governing.Del_m);
      expect(himalaya.en50341.governing.Dpp_m).toBeGreaterThan(seaLevel.en50341.governing.Dpp_m);
      expect(himalaya.ieee1427.governing.Spg_m).toBeGreaterThan(seaLevel.ieee1427.governing.Spg_m);
      expect(himalaya.ieee1427.governing.Spp_m).toBeGreaterThan(seaLevel.ieee1427.governing.Spp_m);
      expect(himalaya.ceaBenchmark.exceedsCeaSeaLevel).toBe(true);
      expect(himalaya.ceaBenchmark.recommendedDesignPhaseToPhase_m).toBeGreaterThan(4.0);
    });

    it("detects inadequate BIL when surge arrester separation (TB) is excessive in an open 220 kV yard", () => {
      const base = getPresetIeee1427AnnexB("physics");
      const closeArrester = computeIeee1427Clearances({
        ...base,
        distanceBusToJ_m: 4,
        selectedBIL_kV: 900,
      });
      const distantArrester = computeIeee1427Clearances({
        ...base,
        distanceBusToJ_m: 60,
        selectedBIL_kV: 900,
      });

      expect(distantArrester.insulation.Eb_kV).toBeGreaterThan(closeArrester.insulation.Eb_kV);
      expect(distantArrester.insulation.requiredBIL_selfRestoring_kV).toBeGreaterThan(
        closeArrester.insulation.requiredBIL_selfRestoring_kV
      );
      expect(closeArrester.insulation.isSelectedBILAdequate).toBe(true);
      expect(distantArrester.insulation.isSelectedBILAdequate).toBe(false);
    });

    it("flags CEA exact match vs nearest fallback and stays finite on negative/zero guardrails", () => {
      const u66 = computeUnifiedAirClearances({
        en50341: { ...getDefaultAirClearancesInput("132kv").en50341, nominalVoltageKv: 66, Us_kV: 72.5, U90_ff_is_kV: 325 },
        ieee1427: { ...getDefaultAirClearancesInput("132kv").ieee1427, nominalVoltageKv: 66, maxVoltageKv: 72.5, selectedBIL_kV: 325, arresterDischargeVoltage_Ed_kV: 190 },
      });
      expect(u66.ceaBenchmark.exactVoltageMatch).toBe(false);

      // Guardrail checks: negative Z, CT, tau, SF, and manual ka at H=0
      const guardedIeee = computeIeee1427Clearances({
        ...getPresetIeee1427AnnexB("physics"),
        tailTimeConstant_tau_us: -10,
        surgeImpedance_Z_ohm: -100,
        transformerCap_CT_nF: -5,
        safetyFactorNonSelfRestoring: 0,
      });
      expectAllFinite(guardedIeee, "guardedIeee");
      expect(guardedIeee.insulation.t_crest_us).toBeGreaterThan(0);
      expect(guardedIeee.insulation.tT_us).toBeGreaterThan(0);

      const manualSeaLevel = computeEn50341Clearances({
        ...getDefaultAirClearancesInput("132kv").en50341,
        altitudeM: 0,
        kaMode: "manual",
        kaManual: { ff_pe: 1.0, ff_pp: 1.0, sf: 1.0, pf: 1.0 },
      });
      expect(manualSeaLevel.atmosphericFactors.m_ff_pe).toBe(0);
      expect(manualSeaLevel.atmosphericFactors.m_pf).toBe(0);
    });
  });

  // =========================================================================
  // PHASE 2: REAL-WORLD DSLP & CONTROL BUILDING RISK
  // =========================================================================
  describe("Phase 2 Real-World: Shield Sag, Masts & High-Td Zones", () => {
    it("shrinks allowable spacing under heavy ice/thermal shield-wire sag and switches PASS -> UNPROTECTED", () => {
      const tightYard = {
        ...getPresetGilgelGibe400kV("physics"),
        shieldHeight_m: 26.0,
        targets: [
          {
            id: "marginal-jack",
            name: "Marginal Jack Bus",
            nSubConductors: 2 as const,
            diameter_m: 0.03042,
            subConductorSpacing_m: 0.45,
            heightAboveFgl_m: 22.0,
            actualShieldSpacing_m: 31.0,
          },
        ],
      };

      const taught = computeIeee998Dslp({ ...tightYard, shieldMidSpanSag_m: 0.0 });
      const sagged = computeIeee998Dslp({ ...tightYard, shieldMidSpanSag_m: 2.5 });

      expect(taught.targetResults[0].status).toBe("PROTECTED");
      expect(sagged.targetResults[0].X_maxAllowableSpacing_m).toBeLessThan(
        taught.targetResults[0].X_maxAllowableSpacing_m
      );
      expect(sagged.targetResults[0].status).toBe("UNPROTECTED");
    });

    it("warns in high-lightning hilltop zones when applied LPS Class IV leaves R1 > RT, resolved by Class I", () => {
      const highTdBase = {
        ...getPresetAtlApControlBuilding("physics"),
        thunderstormDays_Td: 90,
        locationKey: "hilltop" as const,
        fireRiskKey: "high" as const,
        structureTypeL1Key: "hospital_civic" as const,
        precautionaryLpsClass: "IV" as const,
      };

      const class4 = computeIec62305BuildingRisk(highTdBase);
      expect(class4.isProtectionStrictlyRequired).toBe(true);
      expect(class4.warnings.some((w) => w.includes("Upgrade to a higher LPS Class"))).toBe(true);

      const class1 = computeIec62305BuildingRisk({
        ...highTdBase,
        precautionaryLpsClass: "I",
        selectedLpsClass: "I",
      });
      expect(class1.appliedLpsClass).toBe("I");
      expect(class1.minDownConductors).toBeGreaterThan(class4.minDownConductors);
      expect(class1.R1_withSelectedLps).toBeLessThan(class4.R1_unprotected);
    });
  });

  // =========================================================================
  // PHASE 3: REAL-WORLD AIR-CORE REACTORS
  // =========================================================================
  describe("Phase 3 Real-World: Hot-Site Derating, Filter Banks & Mitigations", () => {
    it("derates terminal temperature rise at 50°C desert ambient and warns critically at >= 90°C", () => {
      const base = getDefaultReactorInput("400kv_shunt");
      const nominal40 = computeReactorClearances({ ...base, ambientTemp_C: 40 });
      const desert52 = computeReactorClearances({ ...base, ambientTemp_C: 52, terminalPlating: "bare" });
      const extreme95 = computeReactorClearances({ ...base, ambientTemp_C: 95, terminalPlating: "bare" });

      expect(nominal40.warnings.some((w) => w.includes("40°C IEEE C57.16 baseline"))).toBe(false);
      expect(desert52.warnings.some((w) => w.includes("derates from 50 K to 38 K"))).toBe(true);
      expect(extreme95.warnings.some((w) => w.includes("meets/exceeds max 90°C"))).toBe(true);
    });

    it("guards negative current/turns and detects opposite-sides lead heating & bad orientation", () => {
      const base = getDefaultReactorInput("400kv_shunt");
      const negInputs = computeReactorClearances({
        ...base,
        ratedCurrent_A: -500,
        turns_n: -10,
        inductance_mH: -20,
      });
      expectAllFinite(negInputs, "negReactor");
      expect(negInputs.strayField.B_rms_mT).toBe(0);
      expect(negInputs.reactance_ohm).toBe(0);

      const oppSides = computeReactorClearances({
        ...base,
        leadRouting: "opposite_sides",
        connectorVerticalInPlane: false,
      });
      expect(oppSides.overallStatus).toBe("WARNING");
      expect(oppSides.connection.isLeadRoutingOk).toBe(false);
      expect(oppSides.connection.isOrientationOk).toBe(false);
    });
  });

  // =========================================================================
  // PHASE 4: REAL-WORLD IEEE 80 EARTHMAT SCENARIOS & PRESET ISOLATION
  // =========================================================================
  describe("Phase 4 Real-World: Preset Isolation, Soil Rocks, Corrosion & Edge Guards", () => {
    it("clears all Excel/irregular overrides when switching presets via partial state merge", () => {
      // Simulates the real UI flow in EarthmatInspector -> updateEarthmatInputs({ ...prev, ...partial })
      let state: EarthmatInput = getEarthmatPreset("ieee80_excel_70kg", "reproduction");
      expect(state.areaOverride_m2).toBe(8073);
      expect(state.overrideRg).toBeDefined();
      expect(state.faultSource?.enableLvSideTransfer).toBe(true);

      state = { ...state, ...getEarthmatPreset("400kv_substation", "physics") };
      expect(state.areaOverride_m2).toBeUndefined();
      expect(state.LcOverride_m).toBeUndefined();
      expect(state.Dm_override_m).toBeUndefined();
      expect(state.d_override).toBeUndefined();
      expect(state.baseFaultCurrent_A).toBeUndefined();
      expect(state.Df_override).toBeUndefined();
      expect(state.overrideRg).toBeUndefined();
      expect(state.overrideKm).toBeUndefined();
      expect(state.faultSource).toBeUndefined();
      expect(state.valueEngineering).toBeUndefined();

      const mergedRes = calculateEarthmat(state);
      const freshRes = calculateEarthmat(getEarthmatPreset("400kv_substation", "physics"));
      expect(mergedRes.step5.Rg).toBeCloseTo(freshRes.step5.Rg, 8);
      expect(mergedRes.step8.Em).toBeCloseTo(freshRes.step8.Em, 8);
      expect(mergedRes.step4.A_area).toBe(220 * 160);
    });

    it("demonstrates rocky soil mitigation via Table-7 surface stone and conductive concrete safety", () => {
      const bareRock = calculateEarthmat({
        ...getEarthmatPreset("132kv_substation", "physics"),
        rho: 1500,
        Hs: 0,
        rho_s: 1500,
        surfaceMaterialKey: "CUSTOM",
      });
      const withGranite = calculateEarthmat({
        ...getEarthmatPreset("132kv_substation", "physics"),
        rho: 1500,
        Hs: 0.15,
        surfaceMaterialKey: "WASHED_GRANITE_NO3",
        rho_s: SURFACE_MATERIAL_DB.WASHED_GRANITE_NO3.wetDesign_ohm_m,
      });

      expect(withGranite.step3.Etouch70).toBeGreaterThan(bareRock.step3.Etouch70 * 3);
      expect(withGranite.step3.Estep70).toBeGreaterThan(bareRock.step3.Estep70 * 3);

      // Conductive concrete (rho_s = 60 over rho = 400) remains finite and positive
      const concrete = calculateEarthmat({
        ...getEarthmatPreset("33kv_substation", "physics"),
        surfaceMaterialKey: "CONCRETE",
        rho_s: SURFACE_MATERIAL_DB.CONCRETE.wetDesign_ohm_m,
        rho: 400,
      });
      expectAllFinite(concrete, "concrete");
      expect(concrete.step3.Etouch70).toBeGreaterThan(0);
    });

    it("flips marginal strip conductor under 25% soil corrosion and guards Km <= 0 & Ta >= Tm", () => {
      // Marginal flat strip: check 0% vs 35% corrosion
      const base = getEarthmatPreset("132kv_substation", "physics");
      const noCorr = calculateEarthmat({
        ...base,
        materialKey: "STEEL_1020",
        conductorShape: "flat",
        conductorWidth: 40,
        conductorThickness: 6, // 240 mm2 vs ~220 mm2 required
        IF: 24,
        tc: 1.0,
        corrosionAllowancePct: 0,
      });
      const highCorr = calculateEarthmat({
        ...noCorr.inputs,
        corrosionAllowancePct: 35,
      });
      expect(noCorr.step2.isConductorSafe).toBe(true);
      expect(highCorr.step2.isConductorSafe).toBe(false);

      // Ultra-dense mesh where Km empirical eq goes <= 0 -> guarded non-negative + warning
      const ultraDense = calculateEarthmat({
        ...getEarthmatPreset("220kv_substation", "physics"),
        L: 200,
        B: 200,
        D: 1.5,
        h: 0.25,
        d_override: 0.04,
        Ta: 500, // > ZINC_COATED_STEEL Tm (419 C)
        materialKey: "ZINC_COATED_STEEL",
      });
      expectAllFinite(ultraDense, "ultraDense");
      expect(ultraDense.step8.Km).toBeGreaterThan(0);
      expect(ultraDense.step8.Em).toBeGreaterThanOrEqual(0);
      expect(ultraDense.verdict.warnings.some((w) => w.includes("empirical range"))).toBe(true);
      expect(ultraDense.verdict.warnings.some((w) => w.includes("exceeds conductor limit"))).toBe(true);
    });

    it("handles negative fault currents cleanly & evaluates 132 kV / 11 kV Delta-Wye transfer", () => {
      const tx = computeSequenceFaultCurrent({
        faultMode: "sequence_llg",
        lineToLineVoltage_V: 132000,
        Rf_ohm: 0.5,
        R1_ohm: 2.0,
        R2_ohm: 2.0,
        R0_ohm: 6.0,
        X1_ohm: 8.0,
        X2_ohm: 8.0,
        X0_ohm: 24.0,
        enableLvSideTransfer: true,
        txSecondaryVoltage_V: 132000,
        txPrimaryVoltage_V: 11000,
        RT_ohm: 0.04,
        XT_ohm: 0.85,
      });
      expectAllFinite(tx, "tx_132_11");
      expect(tx.If_lg_A).toBeGreaterThan(0);
      expect(tx.If_llg_A).toBeGreaterThan(0);
      expect(tx.If_lv_A!).toBeGreaterThan(0);

      const negFault = calculateEarthmat({
        ...getEarthmatPreset("33kv_substation", "physics"),
        IF: -10,
        I_3I0: -10,
        Sf: -0.5,
        corrosionAllowancePct: 150,
      });
      expectAllFinite(negFault, "negFault");
      expect(negFault.step2.A_req_mm2).toBe(0);
      expect(negFault.step6.IG).toBe(0);
      expect(negFault.step2.effectiveArea_mm2).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // CROSS-MODULE INTEGRATION & WORKSPACE STATE
  // =========================================================================
  describe("Cross-Module Workflows & Workspace Initialization Integrity", () => {
    it("computes default project state cleanly across all 4 phases and validates catalog completeness", () => {
      const airInit = getDefaultAirClearancesInput("220kv");
      const dslpInit = getDefaultLightningInput("400kv_gilgel");
      const reactorInit = getDefaultReactorInput("400kv_shunt");
      const earthmatInit = getEarthmatPreset("33kv_substation", "physics");

      const air = computeUnifiedAirClearances(airInit);
      const dslp = computeUnifiedLightningProtection(dslpInit);
      const reactor = computeReactorClearances(reactorInit);
      const earthmat = calculateEarthmat(earthmatInit);

      expectAllFinite(air, "init_air");
      expectAllFinite(dslp, "init_dslp");
      expectAllFinite(reactor, "init_reactor");
      expectAllFinite(earthmat, "init_earthmat");

      // Phase 1 -> SC Forces cross-feed stays valid under strict SC validator
      const scFed = {
        ...getDefaultScInputs(),
        clph: Number(air.ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(3)),
        vsys: air.ieee1427.inputs.nominalVoltageKv * 1000,
        aph: Math.max(getDefaultScInputs().aph, Number(air.ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2))),
      };
      expect(validateSCInputs(scFed).hasFatal).toBe(false);
      expectAllFinite(computeSCForces(scFed), "scFed");

      // Phase 1 -> Phase 2 BIL sync changes rolling sphere radius S appropriately
      const dslpLowBil = computeUnifiedLightningProtection({
        ...dslpInit,
        ieee998: {
          ...dslpInit.ieee998,
          nominalVoltageKv: 220,
          bil_kV: 900,
        },
      });
      const dslpHighBil = computeUnifiedLightningProtection({
        ...dslpInit,
        ieee998: {
          ...dslpInit.ieee998,
          nominalVoltageKv: 400,
          bil_kV: 1550,
        },
      });
      expect(dslpHighBil.ieee998.governingStrikeDistance_m).toBeGreaterThan(
        dslpLowBil.ieee998.governingStrikeDistance_m
      );

      // Catalog sanity across all 4 phases
      const phaseEntries = CALCULATION_CATALOG.filter((c) => c.phase && c.phase >= 1 && c.phase <= 4);
      expect(phaseEntries.map((c) => c.id).sort()).toEqual([
        "airclearances",
        "earthmat",
        "lightning",
        "reactorclearances",
      ]);
    });
  });
});
