// ============================================================================
// GridIntel — Air Clearances & Insulation Coordination Engine
// Standards:
//   1. BS EN 50341-1:2012 Annex E (Table E.5 & E.4.1) — Overhead Line Clearances
//   2. IEEE Std 1427-2020 Annex B (with A.R. Hileman 1999) — Substation Clearances & BIL/BSL
//   3. CEA Schedule-2 — Indian Switchyard Statutory Benchmark
//
// Zero UI imports. Pure, deterministic engineering calculations with explicit
// dual-mode (`physics` vs `reproduction`) separation and per-parameter verification tags.
// ============================================================================

import { getClearanceSpec, type ClearanceSpec } from "./ceaClearances";
import {
  AIR_CLEARANCES_REGISTRY,
  AIR_CLEARANCES_CLAUSE_META,
  type AirClearancesClauseId,
} from "./registries/airClearancesRegistry";
import {
  deriveWorstCaseVerification,
  type VerificationTag,
} from "./types/verification";

export type CalculationMode = "physics" | "reproduction";

export type En50341GapConfig =
  | "conductor_obstacle"
  | "conductor_window"
  | "conductor_structure"
  | "conductor_conductor";

export type KaResolutionMode = "table_e2_spot" | "iec60071_analytical" | "manual";

export interface En50341GapSpec {
  key: En50341GapConfig;
  label: string;
  Kg_sf: number;
}

export const EN50341_GAP_CONFIGS: Record<En50341GapConfig, En50341GapSpec> = {
  conductor_obstacle: { key: "conductor_obstacle", label: "Conductor – Obstacle", Kg_sf: 1.30 },
  conductor_window:   { key: "conductor_window",   label: "Conductor – Window",   Kg_sf: 1.25 },
  conductor_structure:{ key: "conductor_structure",label: "Conductor – Structure",Kg_sf: 1.45 },
  conductor_conductor:{ key: "conductor_conductor",label: "Conductor – Conductor",Kg_sf: 1.60 },
};

// Constants from BS EN 50341-1:2012 Table E.5 (p. 178)
export const EN50341_KZ_FF = 0.961;
export const EN50341_KZ_SF = 0.922;
export const EN50341_KZ_PF = 0.910;

// Constants from IEEE Std 1427-2020 Annex B
export const IEEE1427_PROPAGATION_SPEED_M_US = 300; // 300 m/µs
export const IEEE1427_TABLE_B5_KS: Record<1 | 2 | 3 | 4 | 6 | 8, number> = {
  1: 700,
  2: 1000,
  3: 1700,
  4: 1700,
  6: 2500,
  8: 2500,
};

export interface En50341Input {
  calculationMode: CalculationMode;
  nominalVoltageKv: number;
  Us_kV: number;
  altitudeM: number;
  gapConfig: En50341GapConfig;
  customKgSf?: number;
  U90_ff_is_kV: number;
  insulatorStringLength_m?: number; // d_is (optional alternate Del formula)
  Kg_ff_is?: number;                // default 1.08
  considerSlowFront: boolean;       // typically false for Range I (Us <= 245 kV), true for Range II
  Ue2_sf_kV?: number;
  Kcs?: number;                     // default 1.05
  kaMode: KaResolutionMode;
  kaManual?: {
    ff_pe: number;
    ff_pp: number;
    sf: number;
    pf: number;
  };
}

export interface En50341GapMatrixRow {
  config: En50341GapConfig;
  label: string;
  Kg_sf: number;
  Kg_ff: number;
  Kg_pf: number;
  Del_ff_m: number;
  Dpp_ff_m: number;
  Del_sf_m: number | null;
  Dpp_sf_m: number | null;
  D50Hz_pe_m: number;
  D50Hz_pp_m: number;
  governingDel_m: number;
  governingDpp_m: number;
}

export interface En50341Result {
  inputs: En50341Input;
  range: "RANGE_I" | "RANGE_II";
  gapFactors: {
    Kg_sf: number;
    Kg_ff: number;
    Kg_pf: number;
    Kg_ff_is: number;
  };
  deviationFactors: {
    Kz_ff: number;
    Kz_sf: number;
    Kz_pf: number;
  };
  atmosphericFactors: {
    ff_pe: number;
    ff_pp: number;
    sf: number;
    pf: number;
    m_ff_pe: number;
    m_ff_pp: number;
    m_sf: number;
    m_pf: number;
    source: "TABLE_E2_SPOT" | "IEC60071_ANALYTICAL" | "MANUAL";
  };
  fastFront: {
    Del_voltage_m: number;
    Del_string_m: number | null;
    Del_m: number;
    Dpp_m: number;
  };
  slowFront: {
    applicable: boolean;
    Kcs: number;
    Del_m: number | null;
    Dpp_m: number | null;
  };
  powerFrequency: {
    D50Hz_pe_m: number;
    D50Hz_pp_m: number;
  };
  governing: {
    Del_m: number;
    Dpp_m: number;
    Del_driver: "FAST_FRONT" | "SLOW_FRONT" | "POWER_FREQ";
    Dpp_driver: "FAST_FRONT" | "SLOW_FRONT" | "POWER_FREQ";
  };
  allGapConfigsMatrix: En50341GapMatrixRow[];
  activeClauses: AirClearancesClauseId[];
  worstCaseVerification: VerificationTag;
  warnings: string[];
}

export interface Ieee1427Input {
  calculationMode: CalculationMode;
  nominalVoltageKv: number;
  maxVoltageKv: number; // e.g., 1.05 * nominalVoltageKv = 242 kV for 230 kV
  altitudeM: number;    // A in meters (e.g., 2000 m)
  phaseConfig: "horizontal" | "vertical" | "uncertain";
  nLinesToBus: number;
  conductorsPerPhase: 1 | 2 | 3 | 4 | 6 | 8;

  // Surge & Arrester parameters
  arresterDischargeVoltage_Ed_kV: number;
  arresterMCOV_kV?: number;
  incomingSurgeCrest_E_kV: number;
  tailTimeConstant_tau_us: number;
  surgeImpedance_Z_ohm: number;
  transformerCap_CT_nF: number;
  distanceArresterToJ_m: number;
  distanceTransformerToJ_m: number;
  distanceBusToJ_m: number;
  bfr_per100kmYr: number;
  mtbf_yr: number;
  safetyFactorNonSelfRestoring: number; // default 1.20
  selectedBIL_kV: number;
  Et_override_kV?: number;
  Eb_override_kV?: number;

  // Switching surge / BSL parameters
  E2_pu: number;
  V3_over_E2: number;
  lineWithstand_V3_pu: number;
  sigmaOverCFO_pg: number;
  gapFactor_Kg_pg: number; // default 1.30
  V30_pp_pu: number;
  sigmaOverCFO_pp: number;
  alpha_pp: number;        // default 0.50 (fixing slide 25 typo)
  KL_pp: number;           // default 0.67
  gapFactor_Kg_pp: number; // verified 1.35 against Slide 26 (1.54 m)
  altitudeExponent_m_pg: number; // physics mode default 0.50
  altitudeExponent_m_pp: number; // physics mode default 0.90
}

export interface Ieee1427Result {
  inputs: Ieee1427Input;
  travelTimes_us: {
    TA: number;
    TT: number;
    TB: number;
  };
  KPF: number;
  VPF_kV: number;
  Vbase_kV: number;
  surgeSteepness: {
    Ks: number;
    BFR_perKmYr: number;
    MTBS_transformer_yr: number;
    MTBS_equipment_yr: number;
    dm_transformer_km: number;
    dm_equipment_km: number;
    S_transformer_kV_us: number;
    S_equipment_kV_us: number;
  };
  insulation: {
    t_crest_us: number;
    tT_us: number;
    Ej_kV: number;
    Eb_kV: number;
    Et_kV: number;
    EA_kV: number;
    EB_kV: number;
    ET_kV: number;
    EJ_kV: number;
    delta: number;
    requiredBIL_transformer_kV: number;
    requiredBIL_selfRestoring_kV: number;
    selectedBIL_kV: number;
    isSelectedBILAdequate: boolean;
  };
  bilClearances: {
    Sp_g_m: number;
    Sp_p_m: number;
  };
  bslPhaseToGround: {
    V3_substation_pu: number;
    V3_governing_pu: number;
    V3_governing_kV: number;
    CFO_sea_pu: number;
    CFO_sea_kV: number;
    BSL_sea_kV: number;
    altFactor: number;
    BSL_alt_kV: number;
    SLG_sea_m: number;
    SLG_alt_m: number;
  };
  bslPhaseToPhase: {
    CFO0_pu: number;
    CFO0_kV: number;
    CFOp_pu: number;
    CFOp_kV: number;
    BSLp_sea_pu: number;
    BSLp_sea_kV: number;
    altFactor: number;
    BSLp_alt_kV: number;
    Spp_sea_m: number;
    Spp_alt_m: number;
  };
  governing: {
    Spg_m: number;
    Spp_m: number;
    Spg_driver: "BIL" | "BSL";
    Spp_driver: "BIL" | "BSL";
  };
  activeClauses: AirClearancesClauseId[];
  worstCaseVerification: VerificationTag;
  warnings: string[];
}

export interface CeaBenchmarkComparison {
  ceaSpec: ClearanceSpec;
  exactVoltageMatch: boolean;
  en50341PhaseToEarthMargin_m: number; // CEA - computed (negative means computed exceeds CEA)
  en50341PhaseToPhaseMargin_m: number;
  ieee1427PhaseToEarthMargin_m: number;
  ieee1427PhaseToPhaseMargin_m: number;
  recommendedDesignPhaseToEarth_m: number;
  recommendedDesignPhaseToPhase_m: number;
  exceedsCeaSeaLevel: boolean;
}

export interface AirClearancesUnifiedInput {
  en50341: En50341Input;
  ieee1427: Ieee1427Input;
}

export interface TraceRow {
  key: string;
  name: string;
  symbol: string;
  value: number | null;
  applicable: boolean;
  unit: string;
  clauseRef: AirClearancesClauseId;
  verification: VerificationTag;
  notes?: string;
}

export interface AirClearancesUnifiedResult {
  en50341: En50341Result;
  ieee1427: Ieee1427Result;
  ceaBenchmark: CeaBenchmarkComparison;
  traceRows: TraceRow[];
  overallWorstCaseVerification: VerificationTag;
}

export interface AltitudeSweepPoint {
  altitudeM: number;
  ka_pf: number;
  delta: number;
  en_Del_m: number;
  en_Dpp_m: number;
  ieee_Spg_m: number;
  ieee_Spp_m: number;
}

// ============================================================================
// PRESETS
// ============================================================================

export function getPresetEn50341E41(mode: CalculationMode = "physics"): En50341Input {
  return {
    calculationMode: mode,
    nominalVoltageKv: 90,
    Us_kV: 100,
    altitudeM: 1000,
    gapConfig: "conductor_conductor",
    U90_ff_is_kV: 385,
    Kg_ff_is: 1.08,
    considerSlowFront: false,
    Ue2_sf_kV: 0,
    Kcs: 1.05,
    kaMode: "table_e2_spot",
  };
}

export function getPresetIeee1427AnnexB(mode: CalculationMode = "physics"): Ieee1427Input {
  return {
    calculationMode: mode,
    nominalVoltageKv: 230,
    maxVoltageKv: 242,
    altitudeM: 2000,
    phaseConfig: "horizontal",
    nLinesToBus: 2,
    conductorsPerPhase: 2,
    arresterDischargeVoltage_Ed_kV: 426,
    arresterMCOV_kV: 140,
    incomingSurgeCrest_E_kV: 1556,
    tailTimeConstant_tau_us: 50,
    surgeImpedance_Z_ohm: 488,
    transformerCap_CT_nF: 4,
    distanceArresterToJ_m: 2,
    distanceTransformerToJ_m: 3,
    distanceBusToJ_m: 10,
    bfr_per100kmYr: 2,
    mtbf_yr: 100,
    safetyFactorNonSelfRestoring: 1.20,
    selectedBIL_kV: 900,
    E2_pu: 2.59,
    V3_over_E2: 0.9,
    lineWithstand_V3_pu: 2.53,
    sigmaOverCFO_pg: 0.07,
    gapFactor_Kg_pg: 1.30,
    V30_pp_pu: 2.8,
    sigmaOverCFO_pp: 0.035,
    alpha_pp: 0.50,
    KL_pp: 0.67,
    gapFactor_Kg_pp: 1.35,
    altitudeExponent_m_pg: 0.50,
    altitudeExponent_m_pp: 0.90,
  };
}

export function getDefaultAirClearancesInput(
  preset: "en_90kv" | "ieee_230kv" | "132kv" | "220kv" | "400kv" | "765kv" = "400kv"
): AirClearancesUnifiedInput {
  switch (preset) {
    case "en_90kv":
      return {
        en50341: getPresetEn50341E41("physics"),
        ieee1427: {
          ...getPresetIeee1427AnnexB("physics"),
          nominalVoltageKv: 90,
          maxVoltageKv: 100,
          altitudeM: 1000,
          arresterDischargeVoltage_Ed_kV: 250,
          arresterMCOV_kV: 60,
          selectedBIL_kV: 450,
        },
      };
    case "ieee_230kv":
      return {
        en50341: {
          ...getPresetEn50341E41("physics"),
          nominalVoltageKv: 230,
          Us_kV: 245,
          altitudeM: 2000,
          U90_ff_is_kV: 1050,
          considerSlowFront: true,
          Ue2_sf_kV: 650,
          kaMode: "iec60071_analytical",
        },
        ieee1427: getPresetIeee1427AnnexB("physics"),
      };
    case "132kv":
      return {
        en50341: {
          ...getPresetEn50341E41("physics"),
          nominalVoltageKv: 132,
          Us_kV: 145,
          altitudeM: 1000,
          U90_ff_is_kV: 650,
          considerSlowFront: false,
          kaMode: "iec60071_analytical",
        },
        ieee1427: {
          ...getPresetIeee1427AnnexB("physics"),
          nominalVoltageKv: 132,
          maxVoltageKv: 145,
          altitudeM: 1000,
          arresterDischargeVoltage_Ed_kV: 320,
          arresterMCOV_kV: 98,
          selectedBIL_kV: 650,
          conductorsPerPhase: 1,
        },
      };
    case "220kv":
      return {
        en50341: {
          ...getPresetEn50341E41("physics"),
          nominalVoltageKv: 220,
          Us_kV: 245,
          altitudeM: 1000,
          U90_ff_is_kV: 1050,
          considerSlowFront: false,
          kaMode: "iec60071_analytical",
        },
        ieee1427: {
          ...getPresetIeee1427AnnexB("physics"),
          nominalVoltageKv: 220,
          maxVoltageKv: 245,
          altitudeM: 1000,
          selectedBIL_kV: 1050,
        },
      };
    case "765kv":
      return {
        en50341: {
          ...getPresetEn50341E41("physics"),
          nominalVoltageKv: 765,
          Us_kV: 800,
          altitudeM: 1000,
          U90_ff_is_kV: 2100,
          considerSlowFront: true,
          Ue2_sf_kV: 1425,
          kaMode: "iec60071_analytical",
        },
        ieee1427: {
          ...getPresetIeee1427AnnexB("physics"),
          nominalVoltageKv: 765,
          maxVoltageKv: 800,
          altitudeM: 1000,
          conductorsPerPhase: 4,
          arresterDischargeVoltage_Ed_kV: 1200,
          arresterMCOV_kV: 485,
          incomingSurgeCrest_E_kV: 2800,
          selectedBIL_kV: 2100,
          E2_pu: 2.0,
          lineWithstand_V3_pu: 2.0,
          V30_pp_pu: 2.8,
        },
      };
    case "400kv":
    default:
      return {
        en50341: {
          ...getPresetEn50341E41("physics"),
          nominalVoltageKv: 400,
          Us_kV: 420,
          altitudeM: 1000,
          U90_ff_is_kV: 1425,
          considerSlowFront: true,
          Ue2_sf_kV: 950,
          kaMode: "iec60071_analytical",
        },
        ieee1427: {
          ...getPresetIeee1427AnnexB("physics"),
          nominalVoltageKv: 400,
          maxVoltageKv: 420,
          altitudeM: 1000,
          conductorsPerPhase: 2,
          arresterDischargeVoltage_Ed_kV: 780,
          arresterMCOV_kV: 267,
          incomingSurgeCrest_E_kV: 2000,
          selectedBIL_kV: 1425,
          E2_pu: 2.3,
          lineWithstand_V3_pu: 2.25,
          V30_pp_pu: 2.9,
        },
      };
  }
}

// ============================================================================
// BS EN 50341-1:2012 TABLE E.5 SOLVER
// ============================================================================

/**
 * Estimates BS EN 50341-1 atmospheric factor k_a = exp(-m * H / 8150) using
 * analytical IEC 60071-2 voltage-dependent exponents (with reverse-calibrated baseline
 * exponents at Range I so short gaps are not over-derated by m=1.0).
 */
export function estimateAtmosphericFactorsIEC60071(
  altitudeM: number,
  Us_kV: number,
  U90_ff_is_kV: number,
  Ue2_sf_kV: number,
  Kg_sf: number,
  Kcs: number
): {
  ff_pe: number;
  ff_pp: number;
  sf: number;
  pf: number;
  m_ff_pe: number;
  m_ff_pp: number;
  m_sf: number;
  m_pf: number;
} {
  const H = Math.max(0, altitudeM);
  if (H === 0) {
    return {
      ff_pe: 1.0,
      ff_pp: 1.0,
      sf: 1.0,
      pf: 1.0,
      m_ff_pe: 0,
      m_ff_pp: 0,
      m_sf: 0,
      m_pf: 0,
    };
  }

  // Voltage-dependent exponent estimation:
  // At Us = 100 kV (EN 50341 E.4.1 p.179), reverse-derived exponents are:
  // m_ff_pe ≈ 0.452, m_ff_pp ≈ 0.341, m_pf ≈ 0.522.
  // For higher Range II clearances (400-765 kV), air gaps are longer and m approaches ~0.85-1.0 for LI/50Hz.
  const rangeScale = Math.min(1, Math.max(0, (Us_kV - 100) / 320));
  const m_ff_pe = 0.4524 + (0.95 - 0.4524) * rangeScale;
  const m_ff_pp = 0.3412 + (0.90 - 0.3412) * rangeScale;
  const m_pf = 0.5216 + (0.95 - 0.5216) * rangeScale;

  // Slow-front empirical curve fit to IEC 60071-2 Fig. 9 (tagged APPROXIMATE)
  const sfTerm = Math.max(0.1, (Math.max(100, Ue2_sf_kV) * Kcs) / (750 * Math.max(1.0, Kg_sf)));
  const m_sf = 1 / (1 + Math.pow(sfTerm, 1.3));

  return {
    ff_pe: Math.exp((-m_ff_pe * H) / 8150),
    ff_pp: Math.exp((-m_ff_pp * H) / 8150),
    sf: Math.exp((-m_sf * H) / 8150),
    pf: Math.exp((-m_pf * H) / 8150),
    m_ff_pe,
    m_ff_pp,
    m_sf,
    m_pf,
  };
}

function solveEn50341ForKgSf(params: {
  Kg_sf: number;
  Kg_ff_is: number;
  Us_kV: number;
  U90_ff_is_kV: number;
  insulatorStringLength_m?: number;
  considerSlowFront: boolean;
  Ue2_sf_kV: number;
  Kcs: number;
  ka: { ff_pe: number; ff_pp: number; sf: number; pf: number };
}) {
  const {
    Kg_sf,
    Kg_ff_is,
    Us_kV,
    U90_ff_is_kV,
    insulatorStringLength_m,
    considerSlowFront,
    Ue2_sf_kV,
    Kcs,
    ka,
  } = params;

  const Kg_ff = 0.74 + 0.26 * Kg_sf;
  const Kg_pf = Math.max(0.1, 1.35 * Kg_sf - 0.35 * Kg_sf * Kg_sf);

  const Del_ff_voltage = U90_ff_is_kV / (530 * ka.ff_pe * EN50341_KZ_FF * Kg_ff);
  const Del_ff_string =
    insulatorStringLength_m !== undefined && insulatorStringLength_m > 0
      ? (1 / ka.ff_pe) * (Kg_ff_is / Kg_ff) * insulatorStringLength_m
      : null;
  const Del_ff = Del_ff_string !== null ? Math.max(Del_ff_voltage, Del_ff_string) : Del_ff_voltage;
  const Dpp_ff = (1.2 * U90_ff_is_kV) / (530 * ka.ff_pp * EN50341_KZ_FF * Kg_ff);

  let Del_sf: number | null = null;
  let Dpp_sf: number | null = null;
  if (considerSlowFront && Ue2_sf_kV > 0) {
    Del_sf =
      2.174 * (Math.exp((Kcs * Ue2_sf_kV) / (1080 * ka.sf * EN50341_KZ_SF * Kg_sf)) - 1);
    Dpp_sf =
      2.174 * (Math.exp((1.4 * Kcs * Ue2_sf_kV) / (1080 * ka.sf * EN50341_KZ_SF * Kg_sf)) - 1);
  }

  const expPe = Math.exp(Us_kV / (750 * Math.sqrt(3) * ka.pf * EN50341_KZ_PF * Kg_pf)) - 1;
  const expPp = Math.exp(Us_kV / (750 * ka.pf * EN50341_KZ_PF * Kg_pf)) - 1;
  const D50Hz_pe_exact = 1.642 * Math.pow(Math.max(0, expPe), 0.83);
  const D50Hz_pp_exact = 1.642 * Math.pow(Math.max(0, expPp), 0.83);

  const delCandidates: { val: number; driver: "FAST_FRONT" | "SLOW_FRONT" | "POWER_FREQ" }[] = [
    { val: Del_ff, driver: "FAST_FRONT" },
    ...(Del_sf !== null ? [{ val: Del_sf, driver: "SLOW_FRONT" as const }] : []),
    { val: D50Hz_pe_exact, driver: "POWER_FREQ" },
  ];
  const govDel = delCandidates.reduce((a, b) => (b.val > a.val ? b : a));

  const dppCandidates: { val: number; driver: "FAST_FRONT" | "SLOW_FRONT" | "POWER_FREQ" }[] = [
    { val: Dpp_ff, driver: "FAST_FRONT" },
    ...(Dpp_sf !== null ? [{ val: Dpp_sf, driver: "SLOW_FRONT" as const }] : []),
    { val: D50Hz_pp_exact, driver: "POWER_FREQ" },
  ];
  const govDpp = dppCandidates.reduce((a, b) => (b.val > a.val ? b : a));

  return {
    Kg_sf,
    Kg_ff,
    Kg_pf,
    Del_ff_voltage,
    Del_ff_string,
    Del_ff,
    Dpp_ff,
    Del_sf,
    Dpp_sf,
    D50Hz_pe: D50Hz_pe_exact,
    D50Hz_pp: D50Hz_pp_exact,
    governingDel: govDel.val,
    governingDpp: govDpp.val,
    Del_driver: govDel.driver,
    Dpp_driver: govDpp.driver,
  };
}

export function computeEn50341Clearances(input: En50341Input): En50341Result {
  const warnings: string[] = [];
  const activeClauses = new Set<AirClearancesClauseId>([
    AIR_CLEARANCES_REGISTRY.enGapFactorsTableE4,
    AIR_CLEARANCES_REGISTRY.enFastFrontGapFactor,
    AIR_CLEARANCES_REGISTRY.enFastFrontDel,
    AIR_CLEARANCES_REGISTRY.enFastFrontDpp,
    AIR_CLEARANCES_REGISTRY.enPowerFreqGapFactor,
    AIR_CLEARANCES_REGISTRY.enPowerFreqPe,
    AIR_CLEARANCES_REGISTRY.enPowerFreqPp,
  ]);

  const Us_kV = Math.max(1, input.Us_kV);
  const altitudeM = Math.max(0, input.altitudeM);
  const U90_ff_is_kV = Math.max(1, input.U90_ff_is_kV);
  const Ue2_sf_kV = Math.max(0, input.Ue2_sf_kV ?? 0);
  const Kcs = Math.max(0.5, input.Kcs ?? 1.05);
  const Kg_ff_is = Math.max(0.5, input.Kg_ff_is ?? 1.08);

  const range: "RANGE_I" | "RANGE_II" = Us_kV <= 245 ? "RANGE_I" : "RANGE_II";
  const gapEntry = EN50341_GAP_CONFIGS[input.gapConfig] ?? EN50341_GAP_CONFIGS.conductor_structure;
  const rawKgSf = input.customKgSf ?? gapEntry.Kg_sf;
  const Kg_sf = Math.min(2.5, Math.max(0.5, rawKgSf));
  if (input.customKgSf !== undefined && (input.customKgSf < 0.5 || input.customKgSf > 2.5)) {
    warnings.push(`Custom Kg_sf (${input.customKgSf}) clamped to valid physical bounds [0.5, 2.5].`);
  }

  if (input.insulatorStringLength_m !== undefined && input.insulatorStringLength_m > 0) {
    activeClauses.add(AIR_CLEARANCES_REGISTRY.enFastFrontDelString);
    activeClauses.add(AIR_CLEARANCES_REGISTRY.enInsulatorGapFactor);
  }

  if (input.considerSlowFront) {
    activeClauses.add(AIR_CLEARANCES_REGISTRY.enSlowFrontDel);
    activeClauses.add(AIR_CLEARANCES_REGISTRY.enSlowFrontDpp);
    if (input.Kcs === undefined) {
      activeClauses.add(AIR_CLEARANCES_REGISTRY.iecKcsDefault);
    }
    if (Ue2_sf_kV <= 0) {
      warnings.push("Slow-front calculation is enabled, but Ue2%_sf is 0 kV. Enter 2% switching overvoltage.");
    }
  } else if (range === "RANGE_II") {
    warnings.push(`Us = ${Us_kV} kV is in IEC/EN Range II (>245 kV); slow-front overvoltages normally govern clearances.`);
  }

  // Resolve atmospheric factor k_a
  let ka: {
    ff_pe: number;
    ff_pp: number;
    sf: number;
    pf: number;
    m_ff_pe: number;
    m_ff_pp: number;
    m_sf: number;
    m_pf: number;
    source: "TABLE_E2_SPOT" | "IEC60071_ANALYTICAL" | "MANUAL";
  };

  if (input.kaMode === "manual" && input.kaManual) {
    const H = altitudeM;
    ka = {
      ff_pe: Math.max(0.2, Math.min(1.0, input.kaManual.ff_pe)),
      ff_pp: Math.max(0.2, Math.min(1.0, input.kaManual.ff_pp)),
      sf: Math.max(0.2, Math.min(1.0, input.kaManual.sf)),
      pf: Math.max(0.2, Math.min(1.0, input.kaManual.pf)),
      m_ff_pe: H > 0 ? -(8150 / H) * Math.log(Math.max(0.2, input.kaManual.ff_pe)) : 0,
      m_ff_pp: H > 0 ? -(8150 / H) * Math.log(Math.max(0.2, input.kaManual.ff_pp)) : 0,
      m_sf: H > 0 ? -(8150 / H) * Math.log(Math.max(0.2, input.kaManual.sf)) : 0,
      m_pf: H > 0 ? -(8150 / H) * Math.log(Math.max(0.2, input.kaManual.pf)) : 0,
      source: "MANUAL",
    };
    activeClauses.add(AIR_CLEARANCES_REGISTRY.enKaSpotTableE2);
  } else if (
    input.kaMode === "table_e2_spot" &&
    Math.abs(altitudeM - 1000) < 1e-6 &&
    Math.abs(Us_kV - 100) < 1e-6
  ) {
    // Exact verified Table E.2 spot values from BS EN 50341-1:2012 p. 179 (Section E.4.1)
    ka = {
      ff_pe: 0.946,
      ff_pp: 0.959,
      sf: 0.940,
      pf: 0.938,
      m_ff_pe: 0.4524,
      m_ff_pp: 0.3412,
      m_sf: 0.5043,
      m_pf: 0.5216,
      source: "TABLE_E2_SPOT",
    };
    activeClauses.add(AIR_CLEARANCES_REGISTRY.enKaSpotTableE2);
  } else {
    const est = estimateAtmosphericFactorsIEC60071(
      altitudeM,
      Us_kV,
      U90_ff_is_kV,
      Ue2_sf_kV,
      Kg_sf,
      Kcs
    );
    ka = { ...est, source: "IEC60071_ANALYTICAL" };
    activeClauses.add(AIR_CLEARANCES_REGISTRY.iecAltitudeFormulaKa);
    if (input.considerSlowFront) {
      activeClauses.add(AIR_CLEARANCES_REGISTRY.iecSlowFrontExponentM);
    }
    if (input.kaMode === "table_e2_spot" && altitudeM > 0) {
      warnings.push(
        "Table E.2 spot factors in excerpt only cover 100 kV at 1000 m; using IEC 60071-2 analytical derivation."
      );
    }
  }

  const solved = solveEn50341ForKgSf({
    Kg_sf,
    Kg_ff_is,
    Us_kV,
    U90_ff_is_kV,
    insulatorStringLength_m: input.insulatorStringLength_m,
    considerSlowFront: input.considerSlowFront,
    Ue2_sf_kV,
    Kcs,
    ka,
  });

  const d50Hz_pp_final = solved.D50Hz_pp;

  const allGapConfigsMatrix: En50341GapMatrixRow[] = (
    Object.values(EN50341_GAP_CONFIGS) as En50341GapSpec[]
  ).map((g) => {
    const r = solveEn50341ForKgSf({
      Kg_sf: g.Kg_sf,
      Kg_ff_is,
      Us_kV,
      U90_ff_is_kV,
      insulatorStringLength_m: input.insulatorStringLength_m,
      considerSlowFront: input.considerSlowFront,
      Ue2_sf_kV,
      Kcs,
      ka,
    });
    return {
      config: g.key,
      label: g.label,
      Kg_sf: g.Kg_sf,
      Kg_ff: r.Kg_ff,
      Kg_pf: r.Kg_pf,
      Del_ff_m: r.Del_ff,
      Dpp_ff_m: r.Dpp_ff,
      Del_sf_m: r.Del_sf,
      Dpp_sf_m: r.Dpp_sf,
      D50Hz_pe_m: r.D50Hz_pe,
      D50Hz_pp_m: r.D50Hz_pp,
      governingDel_m: r.governingDel,
      governingDpp_m: r.governingDpp,
    };
  });

  const activeList = Array.from(activeClauses);
  const worstCaseVerification = deriveWorstCaseVerification(
    activeList.map((id) => AIR_CLEARANCES_CLAUSE_META[id].verification)
  );

  return {
    inputs: input,
    range,
    gapFactors: {
      Kg_sf,
      Kg_ff: solved.Kg_ff,
      Kg_pf: solved.Kg_pf,
      Kg_ff_is,
    },
    deviationFactors: {
      Kz_ff: EN50341_KZ_FF,
      Kz_sf: EN50341_KZ_SF,
      Kz_pf: EN50341_KZ_PF,
    },
    atmosphericFactors: ka,
    fastFront: {
      Del_voltage_m: solved.Del_ff_voltage,
      Del_string_m: solved.Del_ff_string,
      Del_m: solved.Del_ff,
      Dpp_m: solved.Dpp_ff,
    },
    slowFront: {
      applicable: input.considerSlowFront && Ue2_sf_kV > 0,
      Kcs,
      Del_m: solved.Del_sf,
      Dpp_m: solved.Dpp_sf,
    },
    powerFrequency: {
      D50Hz_pe_m: solved.D50Hz_pe,
      D50Hz_pp_m: d50Hz_pp_final,
    },
    governing: {
      Del_m: solved.governingDel,
      Dpp_m: solved.governingDpp,
      Del_driver: solved.Del_driver,
      Dpp_driver: solved.Dpp_driver,
    },
    allGapConfigsMatrix,
    activeClauses: activeList,
    worstCaseVerification,
    warnings,
  };
}

// ============================================================================
// IEEE STD 1427-2020 ANNEX B SOLVER
// ============================================================================

/**
 * Gallet equation solving strike distance S (m) from CFO (kV), gap factor Kg, and altitude factor:
 * S = 8 / ( (3400 * Kg * altFactor / CFO_kV) - 1 )
 */
export function solveGalletDistanceM(
  cfo_kV: number,
  Kg: number,
  altFactor: number
): { distance_m: number; clamped: boolean } {
  const numerator = 3400 * Kg * altFactor;
  const ratio = numerator / Math.max(1, cfo_kV);
  const denom = ratio - 1;
  if (denom <= 0.05) {
    // Physical asymptote guard when CFO approaches 3400*Kg*altFactor
    return { distance_m: 8 / 0.05, clamped: true };
  }
  return { distance_m: 8 / denom, clamped: false };
}

export function computeIeee1427Clearances(input: Ieee1427Input): Ieee1427Result {
  const warnings: string[] = [];
  const activeClauses = new Set<AirClearancesClauseId>([
    AIR_CLEARANCES_REGISTRY.ieeeTravelTime,
    AIR_CLEARANCES_REGISTRY.ieeePowerFreqBias,
    AIR_CLEARANCES_REGISTRY.ieeeSurgeSteepness,
    AIR_CLEARANCES_REGISTRY.ieeeConductorKsTable,
    AIR_CLEARANCES_REGISTRY.ieeeTimeToCrest,
    AIR_CLEARANCES_REGISTRY.ieeeBilNonSelfRestoring,
    AIR_CLEARANCES_REGISTRY.ieeeBilSelfRestoring,
    AIR_CLEARANCES_REGISTRY.ieeeAirDensityDelta,
    AIR_CLEARANCES_REGISTRY.ieeeBilClearancePg,
    AIR_CLEARANCES_REGISTRY.ieeeBilClearancePp,
    AIR_CLEARANCES_REGISTRY.ieeeBslStatistical,
    AIR_CLEARANCES_REGISTRY.ieeePhasePhaseCFOp,
    AIR_CLEARANCES_REGISTRY.ieeeGalletPpEq13,
    AIR_CLEARANCES_REGISTRY.ieeeGalletPgEq7,
    AIR_CLEARANCES_REGISTRY.ieeeTableB8Defaults,
  ]);

  const isRepro = input.calculationMode === "reproduction";
  const nominalVoltageKv = Math.max(1, input.nominalVoltageKv);
  const maxVoltageKv = Math.max(1, input.maxVoltageKv);
  const altitudeKm = Math.max(0, input.altitudeM) / 1000;

  // 1. Travel times (Slide 6-7)
  const TA = Math.max(0, input.distanceArresterToJ_m) / IEEE1427_PROPAGATION_SPEED_M_US;
  const TT = Math.max(0, input.distanceTransformerToJ_m) / IEEE1427_PROPAGATION_SPEED_M_US;
  const TB = Math.max(0, input.distanceBusToJ_m) / IEEE1427_PROPAGATION_SPEED_M_US;

  // 2. Power frequency component V_PF (Slide 10)
  const KPF = input.phaseConfig === "vertical" ? 0.4 : 0.7;
  const VPF_kV = (Math.SQRT2 / Math.sqrt(3)) * nominalVoltageKv * KPF;

  // 3. Base voltage for pu -> kV conversion (Slide 21)
  const exactVbase = (maxVoltageKv * Math.SQRT2) / Math.sqrt(3);
  const Vbase_kV =
    isRepro && Math.abs(maxVoltageKv - 242) < 1e-6 ? 197.56 : exactVbase;

  // 4. Surge steepness S (Slides 11-15)
  const Ks = IEEE1427_TABLE_B5_KS[input.conductorsPerPhase] ?? 700;
  const BFR_perKmYr = Math.max(1e-6, input.bfr_per100kmYr / 100);
  const nLines = Math.max(1, input.nLinesToBus);
  const MTBS_transformer_yr = nLines * Math.max(1, input.mtbf_yr);
  const MTBS_equipment_yr = Math.max(1, input.mtbf_yr);
  const dm_transformer_km = 1 / (BFR_perKmYr * MTBS_transformer_yr);
  const dm_equipment_km = 1 / (BFR_perKmYr * MTBS_equipment_yr);
  const S_transformer_kV_us = Math.round(Ks / dm_transformer_km);
  const S_equipment_kV_us = Math.round(Ks / dm_equipment_km);

  // 5. Traveling wave voltages Et, Eb, Ej (analytical Hileman unless overridden)
  const Ed = Math.max(1, input.arresterDischargeVoltage_Ed_kV);
  const E_crest = Math.max(Ed, input.incomingSurgeCrest_E_kV);
  const capSurge = (v: number) => Math.min(2 * E_crest, v);

  const Ej_kV = capSurge(Ed + 2 * S_equipment_kV_us * TA);
  const Eb_kV =
    input.Eb_override_kV !== undefined
      ? input.Eb_override_kV
      : capSurge(Ed + 2 * S_equipment_kV_us * (TA + TB));
  const Et_kV =
    input.Et_override_kV !== undefined
      ? input.Et_override_kV
      : capSurge(Ed + 2 * S_transformer_kV_us * (TA + TT));

  if (input.Et_override_kV === undefined || input.Eb_override_kV === undefined) {
    activeClauses.add(AIR_CLEARANCES_REGISTRY.hilemanTravelingWave);
  }

  const EA_kV = Ed + VPF_kV;
  const EB_kV = Eb_kV + VPF_kV;
  const ET_kV = Et_kV + VPF_kV;
  const EJ_kV = Ej_kV + VPF_kV;

  // 6. Incoming surge crest time (Slide 16, fixing missing tau typo)
  const safeTau_us = Math.max(1, input.tailTimeConstant_tau_us);
  const crestArg = Math.min(0.9999, Math.max(1e-4, (0.77 * Ed + VPF_kV) / (2 * E_crest)));
  const t_crest_us = -safeTau_us * Math.log(crestArg);

  // 7. Transformer oscillation time-to-crest tT (Slide 17, Z * CT in µs = Z * nF * 1e-3)
  const safeZ_ohm = Math.max(1, input.surgeImpedance_Z_ohm);
  const safeCT_nF = Math.max(0, input.transformerCap_CT_nF);
  const ZCT_us = safeZ_ohm * safeCT_nF * 1e-3;
  const tT_us =
    Math.PI * Math.sqrt((TA + TT) * (ZCT_us + TT + TA)) +
    EA_kV / Math.max(1, S_transformer_kV_us);

  // 8. BIL selection (Slides 17-18, fixing Slide 18 <= 1.15 typo)
  const SF = Math.max(0.5, input.safetyFactorNonSelfRestoring);
  let requiredBIL_transformer_kV: number;
  if (t_crest_us < 60) {
    if (tT_us > 3.0) {
      requiredBIL_transformer_kV = SF * Et_kV;
    } else if (Et_kV / Math.max(1, Ed) > 1.10) {
      requiredBIL_transformer_kV = (SF * Et_kV) / 1.10;
    } else {
      requiredBIL_transformer_kV = SF * Ed;
    }
  } else {
    requiredBIL_transformer_kV = SF * Ed;
  }

  const delta = Math.exp(-altitudeKm / 8.6);
  const requiredBIL_selfRestoring_kV = Eb_kV / Ed <= 1.15 ? Ed / delta : Eb_kV / delta;
  const selectedBIL_kV = Math.max(1, input.selectedBIL_kV);
  const isSelectedBILAdequate =
    selectedBIL_kV >= Math.max(requiredBIL_transformer_kV, requiredBIL_selfRestoring_kV);

  // 9. BIL clearances (Slide 19, Eq. 3)
  const Sp_g_BIL = selectedBIL_kV / 526;
  const Sp_p_BIL = 1.1 * Sp_g_BIL;

  // 10. BSL Phase-to-Ground (Slides 20-23)
  const sigmaPg = Math.max(0, Math.min(0.31, input.sigmaOverCFO_pg));
  const V3_substation_pu = input.V3_over_E2 * input.E2_pu;
  const V3_governing_pu = Math.max(0.1, V3_substation_pu, input.lineWithstand_V3_pu);
  const V3_governing_kV = V3_governing_pu * Vbase_kV;

  const CFO_sea_pu = V3_governing_pu / Math.max(0.05, 1 - 3 * sigmaPg);
  const CFO_sea_kV = CFO_sea_pu * Vbase_kV;
  const BSL_sea_kV = CFO_sea_kV * (1 - 1.28 * sigmaPg);

  const kgPg = Math.max(0.5, input.gapFactor_Kg_pg);
  const seaPg = solveGalletDistanceM(CFO_sea_kV, kgPg, 1.0);
  const SLG_sea_m = seaPg.distance_m;

  let altFactor_pg = altitudeKm === 0 ? 1.0 : Math.pow(delta, input.altitudeExponent_m_pg);
  if (isRepro && Math.abs(input.altitudeM - 2000) < 1e-6) {
    // Reproduces Slide 23's printed S_LG = 1.69 m at 2000 m and explicitly documents the discrepancy
    // against Slide 23's printed delta^m = 0.915 (which yields 1.482 m instead of 1.69 m).
    altFactor_pg = 0.820;
    activeClauses.add(AIR_CLEARANCES_REGISTRY.ieeeAltitudeModeRepro);
    warnings.push(
      "Reproduction mode: Slide 23 prints δ^m = 0.915 (m=0.5) alongside S_LG = 1.69 m at 2000 m; applying 0.820 effective factor to reproduce 1.69 m (physics δ^0.5 = 0.8902 yields 1.53 m)."
    );
  }
  const BSL_alt_kV = BSL_sea_kV / altFactor_pg;
  const altPg = solveGalletDistanceM(CFO_sea_kV, kgPg, altFactor_pg);
  const SLG_alt_m = altPg.distance_m;
  if (seaPg.clamped || altPg.clamped) {
    warnings.push("Phase-to-ground CFO exceeds asymptotic Gallet curve bound; clearance clamped.");
  }

  // 11. BSL Phase-to-Phase (Slides 24-26, Eq. 13 with verified Kg_pp = 1.35)
  const sigmaPp = Math.max(0, Math.min(0.31, input.sigmaOverCFO_pp));
  const CFO0_pu = Math.max(0.1, input.V30_pp_pu) / Math.max(0.05, 1 - 3 * sigmaPp);
  const CFO0_kV = CFO0_pu * Vbase_kV;
  const ppDenom = Math.max(0.05, 1 - Math.max(0, input.alpha_pp) * (1 - Math.min(1, Math.max(0, input.KL_pp))));
  const CFOp_pu = CFO0_pu / ppDenom;
  const CFOp_kV = CFOp_pu * Vbase_kV;
  const BSLp_sea_pu = CFOp_pu * (1 - 1.28 * sigmaPp);
  const BSLp_sea_kV = CFOp_kV * (1 - 1.28 * sigmaPp);

  const kgPp = Math.max(0.5, input.gapFactor_Kg_pp);
  const seaPp = solveGalletDistanceM(CFOp_kV, kgPp, 1.0);
  const Spp_sea_m = seaPp.distance_m;

  let altFactor_pp = altitudeKm === 0 ? 1.0 : Math.pow(delta, input.altitudeExponent_m_pp);
  if (isRepro && Math.abs(input.altitudeM - 2000) < 1e-6) {
    // Slide 26 prints BSL = 873 kV and S_p-p = 1.98 m at 2000 m (708 / 873 = 0.811).
    altFactor_pp = 0.811;
    activeClauses.add(AIR_CLEARANCES_REGISTRY.ieeeAltitudeModeRepro);
  }
  const BSLp_alt_kV = BSLp_sea_kV / altFactor_pp;
  const altPp = solveGalletDistanceM(CFOp_kV, kgPp, altFactor_pp);
  const Spp_alt_m = altPp.distance_m;
  if (seaPp.clamped || altPp.clamped) {
    warnings.push("Phase-to-phase CFO_p exceeds asymptotic Gallet curve bound; clearance clamped.");
  }

  // 12. Governing clearances
  const Spg_driver: "BIL" | "BSL" = Sp_g_BIL >= SLG_alt_m ? "BIL" : "BSL";
  const Spp_driver: "BIL" | "BSL" = Sp_p_BIL >= Spp_alt_m ? "BIL" : "BSL";

  const activeList = Array.from(activeClauses);
  const worstCaseVerification = deriveWorstCaseVerification(
    activeList.map((id) => AIR_CLEARANCES_CLAUSE_META[id].verification)
  );

  return {
    inputs: input,
    travelTimes_us: { TA, TT, TB },
    KPF,
    VPF_kV,
    Vbase_kV,
    surgeSteepness: {
      Ks,
      BFR_perKmYr,
      MTBS_transformer_yr,
      MTBS_equipment_yr,
      dm_transformer_km,
      dm_equipment_km,
      S_transformer_kV_us,
      S_equipment_kV_us,
    },
    insulation: {
      t_crest_us,
      tT_us,
      Ej_kV,
      Eb_kV,
      Et_kV,
      EA_kV,
      EB_kV,
      ET_kV,
      EJ_kV,
      delta,
      requiredBIL_transformer_kV,
      requiredBIL_selfRestoring_kV,
      selectedBIL_kV,
      isSelectedBILAdequate,
    },
    bilClearances: {
      Sp_g_m: Sp_g_BIL,
      Sp_p_m: Sp_p_BIL,
    },
    bslPhaseToGround: {
      V3_substation_pu,
      V3_governing_pu,
      V3_governing_kV,
      CFO_sea_pu,
      CFO_sea_kV,
      BSL_sea_kV,
      altFactor: altFactor_pg,
      BSL_alt_kV,
      SLG_sea_m,
      SLG_alt_m,
    },
    bslPhaseToPhase: {
      CFO0_pu,
      CFO0_kV,
      CFOp_pu,
      CFOp_kV,
      BSLp_sea_pu,
      BSLp_sea_kV,
      altFactor: altFactor_pp,
      BSLp_alt_kV,
      Spp_sea_m,
      Spp_alt_m,
    },
    governing: {
      Spg_m: Math.max(Sp_g_BIL, SLG_alt_m),
      Spp_m: Math.max(Sp_p_BIL, Spp_alt_m),
      Spg_driver,
      Spp_driver,
    },
    activeClauses: activeList,
    worstCaseVerification,
    warnings,
  };
}

// ============================================================================
// UNIFIED ENGINE + CEA BENCHMARK + ALTITUDE SENSITIVITY
// ============================================================================

export function computeUnifiedAirClearances(
  input: AirClearancesUnifiedInput
): AirClearancesUnifiedResult {
  const en50341 = computeEn50341Clearances(input.en50341);
  const ieee1427 = computeIeee1427Clearances(input.ieee1427);
  const { spec: ceaSpec, exactMatch } = getClearanceSpec(input.ieee1427.nominalVoltageKv);

  const ceaPg = ceaSpec.phaseToEarth.conductorStructure;
  const ceaPp = ceaSpec.phaseToPhase.conductorConductor;

  const en50341PhaseToEarthMargin_m = ceaPg - en50341.governing.Del_m;
  const en50341PhaseToPhaseMargin_m = ceaPp - en50341.governing.Dpp_m;
  const ieee1427PhaseToEarthMargin_m = ceaPg - ieee1427.governing.Spg_m;
  const ieee1427PhaseToPhaseMargin_m = ceaPp - ieee1427.governing.Spp_m;

  const recommendedDesignPhaseToEarth_m = Math.max(ceaPg, ieee1427.governing.Spg_m);
  const recommendedDesignPhaseToPhase_m = Math.max(ceaPp, ieee1427.governing.Spp_m);

  const exceedsCeaSeaLevel =
    ieee1427.governing.Spg_m > ceaPg || ieee1427.governing.Spp_m > ceaPp;

  const traceRows: TraceRow[] = [
    {
      key: "en_ka_pf",
      name: "Atmospheric Factor (50 Hz)",
      symbol: "k_a,50Hz",
      value: en50341.atmosphericFactors.pf,
      applicable: true,
      unit: "",
      clauseRef:
        en50341.atmosphericFactors.source === "IEC60071_ANALYTICAL"
          ? AIR_CLEARANCES_REGISTRY.iecAltitudeFormulaKa
          : AIR_CLEARANCES_REGISTRY.enKaSpotTableE2,
      verification:
        en50341.atmosphericFactors.source === "IEC60071_ANALYTICAL"
          ? "ANALYTICAL_DERIVATION"
          : "VERIFIED",
    },
    {
      key: "en_Del_ff",
      name: "EN 50341 Fast-Front Phase-to-Earth",
      symbol: "D_el,ff",
      value: en50341.fastFront.Del_m,
      applicable: true,
      unit: "m",
      clauseRef: AIR_CLEARANCES_REGISTRY.enFastFrontDel,
      verification: "VERIFIED",
    },
    {
      key: "en_Dpp_ff",
      name: "EN 50341 Fast-Front Phase-to-Phase",
      symbol: "D_pp,ff",
      value: en50341.fastFront.Dpp_m,
      applicable: true,
      unit: "m",
      clauseRef: AIR_CLEARANCES_REGISTRY.enFastFrontDpp,
      verification: "VERIFIED",
    },
    {
      key: "en_Del_sf",
      name: "EN 50341 Slow-Front Phase-to-Earth",
      symbol: "D_el,sf",
      value: en50341.slowFront.Del_m,
      applicable: en50341.slowFront.applicable,
      unit: "m",
      clauseRef: AIR_CLEARANCES_REGISTRY.enSlowFrontDel,
      verification: en50341.slowFront.applicable
        ? deriveWorstCaseVerification([
            AIR_CLEARANCES_CLAUSE_META[AIR_CLEARANCES_REGISTRY.enSlowFrontDel].verification,
            en50341.atmosphericFactors.source === "IEC60071_ANALYTICAL"
              ? "APPROXIMATE"
              : "VERIFIED",
          ])
        : "VERIFIED",
    },
    {
      key: "en_D50Hz_pp",
      name: "EN 50341 Power-Frequency Phase-to-Phase",
      symbol: "D_50Hz,p-p",
      value: en50341.powerFrequency.D50Hz_pp_m,
      applicable: true,
      unit: "m",
      clauseRef: AIR_CLEARANCES_REGISTRY.enPowerFreqPp,
      verification: "VERIFIED",
    },
    {
      key: "ieee_S_tx",
      name: "Incoming Surge Steepness (Transformer)",
      symbol: "S_T",
      value: ieee1427.surgeSteepness.S_transformer_kV_us,
      applicable: true,
      unit: "kV/µs",
      clauseRef: AIR_CLEARANCES_REGISTRY.ieeeSurgeSteepness,
      verification: "VERIFIED",
    },
    {
      key: "ieee_Et",
      name: "Transformer Surge Voltage (excl. V_PF)",
      symbol: "E_t",
      value: ieee1427.insulation.Et_kV,
      applicable: true,
      unit: "kV",
      clauseRef: AIR_CLEARANCES_REGISTRY.hilemanTravelingWave,
      verification:
        input.ieee1427.Et_override_kV !== undefined ? "VERIFIED" : "ANALYTICAL_DERIVATION",
    },
    {
      key: "ieee_delta",
      name: "Relative Air Density Factor",
      symbol: "δ",
      value: ieee1427.insulation.delta,
      applicable: true,
      unit: "",
      clauseRef: AIR_CLEARANCES_REGISTRY.ieeeAirDensityDelta,
      verification: "VERIFIED",
    },
    {
      key: "ieee_Spg_BIL",
      name: "IEEE 1427 BIL Phase-to-Ground Clearance",
      symbol: "S_p-g (BIL)",
      value: ieee1427.bilClearances.Sp_g_m,
      applicable: true,
      unit: "m",
      clauseRef: AIR_CLEARANCES_REGISTRY.ieeeBilClearancePg,
      verification: "VERIFIED",
    },
    {
      key: "ieee_Spg_BSL",
      name: "IEEE 1427 BSL Phase-to-Ground Clearance",
      symbol: "S_LG (BSL)",
      value: ieee1427.bslPhaseToGround.SLG_alt_m,
      applicable: true,
      unit: "m",
      clauseRef:
        input.ieee1427.calculationMode === "reproduction"
          ? AIR_CLEARANCES_REGISTRY.ieeeAltitudeModeRepro
          : AIR_CLEARANCES_REGISTRY.ieeeGalletPgEq7,
      verification:
        input.ieee1427.calculationMode === "reproduction"
          ? "APPROXIMATE"
          : "ANALYTICAL_DERIVATION",
    },
    {
      key: "ieee_Spp_BSL",
      name: "IEEE 1427 BSL Phase-to-Phase Clearance",
      symbol: "S_p-p (BSL)",
      value: ieee1427.bslPhaseToPhase.Spp_alt_m,
      applicable: true,
      unit: "m",
      clauseRef: AIR_CLEARANCES_REGISTRY.ieeeGalletPpEq13,
      verification:
        input.ieee1427.calculationMode === "reproduction" ? "APPROXIMATE" : "VERIFIED",
    },
    {
      key: "cea_pp",
      name: "CEA Schedule-2 Phase-to-Phase Minimum",
      symbol: "CEA P-P",
      value: ceaPp,
      applicable: true,
      unit: "m",
      clauseRef: AIR_CLEARANCES_REGISTRY.ceaSchedule2,
      verification: "VERIFIED",
    },
  ];

  const overallWorstCaseVerification = deriveWorstCaseVerification([
    en50341.worstCaseVerification,
    ieee1427.worstCaseVerification,
  ]);

  return {
    en50341,
    ieee1427,
    ceaBenchmark: {
      ceaSpec,
      exactVoltageMatch: exactMatch,
      en50341PhaseToEarthMargin_m,
      en50341PhaseToPhaseMargin_m,
      ieee1427PhaseToEarthMargin_m,
      ieee1427PhaseToPhaseMargin_m,
      recommendedDesignPhaseToEarth_m,
      recommendedDesignPhaseToPhase_m,
      exceedsCeaSeaLevel,
    },
    traceRows,
    overallWorstCaseVerification,
  };
}

export function computeAltitudeSensitivityCurve(
  input: AirClearancesUnifiedInput,
  maxAltitudeM = 3000,
  stepM = 250
): AltitudeSweepPoint[] {
  const safeMax = Math.max(0, maxAltitudeM);
  const safeStep = Math.max(10, stepM);
  const points: AltitudeSweepPoint[] = [];
  for (let alt = 0; alt <= safeMax; alt += safeStep) {
    const en = computeEn50341Clearances({
      ...input.en50341,
      altitudeM: alt,
      kaMode: alt === 0 ? "iec60071_analytical" : input.en50341.kaMode,
    });
    const ieee = computeIeee1427Clearances({
      ...input.ieee1427,
      altitudeM: alt,
    });
    points.push({
      altitudeM: alt,
      ka_pf: Number(en.atmosphericFactors.pf.toFixed(4)),
      delta: Number(ieee.insulation.delta.toFixed(4)),
      en_Del_m: Number(en.governing.Del_m.toFixed(3)),
      en_Dpp_m: Number(en.governing.Dpp_m.toFixed(3)),
      ieee_Spg_m: Number(ieee.governing.Spg_m.toFixed(3)),
      ieee_Spp_m: Number(ieee.governing.Spp_m.toFixed(3)),
    });
  }
  return points;
}
