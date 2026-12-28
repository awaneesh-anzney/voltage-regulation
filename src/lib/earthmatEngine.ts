// ============================================================================
// GridIntel — Earthmat & Grounding Design Engine (IEEE Std 80-2000 & CBIP 223)
//
// Phase 4 Upgrade:
//   - All 13 IEEE Std 80-2000 Table 1 & Table 2 conductor materials (+ Kf)
//   - IEEE Std 80-2000 Table 7 surface rock/gravel/asphalt/concrete database
//   - IEEE Std 80-2000 Table 10 & corrected Eq. 79 decrement factor exp(-2*tf/tau)
//   - Section C.1 L-G / L-L-G sequence fault & Delta-Wye HV->LV impedance transfer
//   - Full irregular / L-shaped grid geometric factors (na, nb, nc, nd)
//   - Side-by-side With Rods vs Without Rods & 50 kg / 70 kg evaluation
//   - Backward-compatible defaults for existing legacy audit & reproduction suites
// ============================================================================

import {
  EARTHMAT_REGISTRY,
  EARTHMAT_CLAUSE_META,
  type EarthmatClauseId,
} from "./registries/earthmatRegistry";
import {
  deriveWorstCaseVerification,
  type VerificationTag,
} from "./types/verification";

export type EarthmatStandardMode = "ieee80_2000" | "legacy_compat";
export type EarthmatFaultMode = "manual" | "sequence_lg" | "sequence_llg";
export type EarthmatJointType =
  | "material_default"
  | "exothermic"
  | "brazed"
  | "bolted"
  | "custom";

export const JOINT_TYPE_LIMITS_C: Record<
  EarthmatJointType,
  { label: string; cap_C: number | null; unverified: boolean }
> = {
  material_default: {
    label: "Material Table-1 Limit (Default)",
    cap_C: null,
    unverified: false,
  },
  exothermic: {
    label: "Exothermic / Thermite Weld (≤ 1083 °C — Recalled)",
    cap_C: 1083,
    unverified: true,
  },
  brazed: {
    label: "Brazed Joint (≤ 450 °C — Recalled)",
    cap_C: 450,
    unverified: true,
  },
  bolted: {
    label: "Bolted / Compression Joint (≤ 250 °C — Recalled)",
    cap_C: 250,
    unverified: true,
  },
  custom: {
    label: "Custom Project Joint Limit Tm",
    cap_C: null,
    unverified: true,
  },
};

export type EarthmatPresetId =
  | "ieee80_excel_50kg"
  | "ieee80_excel_70kg"
  | "33kv_substation"
  | "132kv_substation"
  | "220kv_substation"
  | "400kv_substation";

export interface MaterialProperties {
  name: string;
  conductivityPct?: number; // % IACS
  alpha_r: number;          // Temperature coefficient of resistance at Tr (1/°C)
  rho_r: number;            // Resistivity of conductor at Tr (µΩ·cm)
  Tm: number;               // Maximum allowable temperature (°C)
  K0: number;               // Inferred zero-resistance temperature constant (°C)
  TCAP: number;             // Thermal capacity per unit volume (J/cm³·°C)
  Kf?: number;              // IEEE 80 Table 2 fusing constant (kcmil / kA·sqrt(s))
}

/**
 * Legacy-compatible Material Database (preserves original audit/reproduction constants)
 * plus the 4 Aluminium grades from IEEE 80 Table 1.
 */
export const MATERIAL_DB: Record<string, MaterialProperties> = {
  COPPER_ANNEALED: {
    name: "Copper, annealed soft-drawn",
    conductivityPct: 100.0,
    alpha_r: 0.00393,
    rho_r: 1.72,
    Tm: 1083,
    K0: 234.0,
    TCAP: 3.42,
    Kf: 7.0,
  },
  COPPER_HARD: {
    name: "Copper, commercial hard-drawn",
    conductivityPct: 97.0,
    alpha_r: 0.00381,
    rho_r: 1.78,
    Tm: 1084,
    K0: 242.0,
    TCAP: 3.42,
    Kf: 11.78,
  },
  CCS_40: {
    name: "Copper-clad steel wire (40%)",
    conductivityPct: 40.0,
    alpha_r: 0.00378,
    rho_r: 5.86,
    Tm: 1084,
    K0: 245.0,
    TCAP: 3.85,
    Kf: 10.45,
  },
  CCS_30: {
    name: "Copper-clad steel wire (30%)",
    conductivityPct: 30.0,
    alpha_r: 0.00378,
    rho_r: 8.62,
    Tm: 1084,
    K0: 245.0,
    TCAP: 3.85,
    Kf: 12.06,
  },
  CCS_ROD_20: {
    name: "Copper-clad steel rod (20%)",
    conductivityPct: 20.0,
    alpha_r: 0.00378,
    rho_r: 10.1,
    Tm: 1084,
    K0: 245.0,
    TCAP: 3.85,
    Kf: 14.64,
  },
  ALUMINIUM_EC: {
    name: "Aluminium EC grade",
    conductivityPct: 61.0,
    alpha_r: 0.00403,
    rho_r: 2.86,
    Tm: 657,
    K0: 228.0,
    TCAP: 2.56,
    Kf: 12.12,
  },
  ALUMINIUM_5005: {
    name: "Aluminium 5005 alloy",
    conductivityPct: 53.5,
    alpha_r: 0.00353,
    rho_r: 3.22,
    Tm: 652,
    K0: 263.0,
    TCAP: 2.6,
    Kf: 12.41,
  },
  ALUMINIUM_6201: {
    name: "Aluminium 6201 alloy",
    conductivityPct: 52.5,
    alpha_r: 0.00347,
    rho_r: 3.28,
    Tm: 654,
    K0: 268.0,
    TCAP: 2.6,
    Kf: 12.47,
  },
  ALUMINIUM_CLAD_STEEL: {
    name: "Aluminium-clad steel wire",
    conductivityPct: 20.3,
    alpha_r: 0.0036,
    rho_r: 8.48,
    Tm: 657,
    K0: 258.0,
    TCAP: 3.58,
    Kf: 17.2,
  },
  STEEL_1020: {
    name: "Steel 1020",
    conductivityPct: 10.8,
    alpha_r: 0.0016,
    rho_r: 15.9,
    Tm: 1510,
    K0: 605.0,
    TCAP: 3.28,
    Kf: 15.95,
  },
  STAINLESS_CLAD_STEEL: {
    name: "Stainless-clad steel rod",
    conductivityPct: 9.8,
    alpha_r: 0.0016,
    rho_r: 15.9,
    Tm: 1400,
    K0: 605.0,
    TCAP: 3.28,
    Kf: 14.72,
  },
  ZINC_COATED_STEEL: {
    name: "Zinc-coated steel rod / GI",
    conductivityPct: 8.6,
    alpha_r: 0.0032,
    rho_r: 20.1,
    Tm: 419,
    K0: 293.0,
    TCAP: 3.93,
    Kf: 28.96,
  },
  STAINLESS_STEEL_304: {
    name: "Stainless steel 304",
    conductivityPct: 2.4,
    alpha_r: 0.0013,
    rho_r: 72.0,
    Tm: 1400,
    K0: 749.0,
    TCAP: 4.03,
    Kf: 30.05,
  },
};

/**
 * Exact IEEE Std 80-2000 Table 1 & Table 2 Material Constants (19-page workbook p. 1).
 * Corrects CCS_40 (4.40), CCS_30 (5.86), CCS_ROD_20 (8.62), and Stainless-Clad Steel (17.50 / TCAP 4.44).
 */
export const IEEE80_MATERIAL_DB: Record<string, MaterialProperties> = {
  ...MATERIAL_DB,
  CCS_40: {
    ...MATERIAL_DB.CCS_40,
    rho_r: 4.4,
  },
  CCS_30: {
    ...MATERIAL_DB.CCS_30,
    rho_r: 5.86,
  },
  CCS_ROD_20: {
    ...MATERIAL_DB.CCS_ROD_20,
    rho_r: 8.62,
  },
  STAINLESS_CLAD_STEEL: {
    ...MATERIAL_DB.STAINLESS_CLAD_STEEL,
    rho_r: 17.5,
    TCAP: 4.44,
  },
};

export interface SurfaceMaterialSpec {
  key: string;
  label: string;
  dryDisplay: string;
  wetDisplay: string;
  wetDesign_ohm_m: number;
}

/**
 * IEEE Std 80-2000 Table 7 — Typical Surface Material Resistivities (PDF Page 1).
 */
export const SURFACE_MATERIAL_DB: Record<string, SurfaceMaterialSpec> = {
  CUSTOM: {
    key: "CUSTOM",
    label: "Custom Surface Material (Manual ρs)",
    dryDisplay: "Custom",
    wetDisplay: "Custom",
    wetDesign_ohm_m: 2500,
  },
  CRUSHER_GRANITE_FINES: {
    key: "CRUSHER_GRANITE_FINES",
    label: "1. Crusher run granite with fines (N.C.)",
    dryDisplay: "140 × 10⁶ Ω·m",
    wetDisplay: "1300 Ω·m (Ground water 45 Ω·m)",
    wetDesign_ohm_m: 1300,
  },
  CRUSHER_GRANITE_1_5IN: {
    key: "CRUSHER_GRANITE_1_5IN",
    label: "2. 1.5 in (0.04 m) crusher run granite w/ fines",
    dryDisplay: "4000 Ω·m",
    wetDisplay: "1200 Ω·m (Rain water 100 Ω·m)",
    wetDesign_ohm_m: 1200,
  },
  GRANITE_0_75_1IN_FINES: {
    key: "GRANITE_0_75_1IN_FINES",
    label: "3. 0.75–1 in (0.02–0.025 m) granite (Calif.) w/ fines",
    dryDisplay: "—",
    wetDisplay: "6513 Ω·m (10 min drained)",
    wetDesign_ohm_m: 6513,
  },
  WASHED_GRANITE_NO4: {
    key: "WASHED_GRANITE_NO4",
    label: "4. #4 (1–2 in / 0.025–0.05 m) washed granite (Ga)",
    dryDisplay: "1.5 × 10⁶ to 4.5 × 10⁶ Ω·m",
    wetDisplay: "5000 Ω·m (Rain water 100 Ω·m)",
    wetDesign_ohm_m: 5000,
  },
  WASHED_GRANITE_NO3: {
    key: "WASHED_GRANITE_NO3",
    label: "5. #3 (2–4 in / 0.05–0.10 m) washed granite (Ga)",
    dryDisplay: "2.6 × 10⁶ to 3.0 × 10⁶ Ω·m",
    wetDisplay: "10000 Ω·m (Rain water 100 Ω·m)",
    wetDesign_ohm_m: 10000,
  },
  WASHED_LIMESTONE: {
    key: "WASHED_LIMESTONE",
    label: "6. Washed limestone (Mich.)",
    dryDisplay: "7 × 10⁶ Ω·m",
    wetDisplay: "2000–3000 Ω·m",
    wetDesign_ohm_m: 2500,
  },
  WASHED_GRAVEL_0_75IN: {
    key: "WASHED_GRAVEL_0_75IN",
    label: "7. Washed granite gravel ~0.75 in (0.02 m)",
    dryDisplay: "2 × 10⁶ Ω·m",
    wetDisplay: "10000 Ω·m",
    wetDesign_ohm_m: 10000,
  },
  PEA_GRAVEL: {
    key: "PEA_GRAVEL",
    label: "8. Washed granite similar to pea gravel",
    dryDisplay: "40 × 10⁶ Ω·m",
    wetDisplay: "5000 Ω·m",
    wetDesign_ohm_m: 5000,
  },
  WASHED_GRANITE_NO57: {
    key: "WASHED_GRANITE_NO57",
    label: "9. #57 (0.75 in / 0.02 m) washed granite (N.C.)",
    dryDisplay: "190 × 10⁶ Ω·m",
    wetDisplay: "8000 Ω·m",
    wetDesign_ohm_m: 8000,
  },
  ASPHALT: {
    key: "ASPHALT",
    label: "10. Asphalt",
    dryDisplay: "2 × 10⁶ to 30 × 10⁶ Ω·m",
    wetDisplay: "10000 to 6 × 10⁶ Ω·m",
    wetDesign_ohm_m: 10000,
  },
  CONCRETE: {
    key: "CONCRETE",
    label: "11. Concrete",
    dryDisplay: "1 × 10⁶ to 1 × 10⁹ Ω·m",
    wetDisplay: "21 to 100 Ω·m",
    wetDesign_ohm_m: 60,
  },
};

/**
 * IEEE Std 80-2000 Table 10 — Typical Values of Fault Duration and Decrement Factor Df (60 Hz).
 */
export const IEEE80_TABLE10_DF: ReadonlyArray<{
  tf_s: number;
  cycles60Hz: number;
  xr10: number;
  xr20: number;
  xr30: number;
  xr40: number;
}> = [
  { tf_s: 0.00833, cycles60Hz: 0.5, xr10: 1.576, xr20: 1.684, xr30: 1.675, xr40: 1.688 },
  { tf_s: 0.05,    cycles60Hz: 3.0, xr10: 1.232, xr20: 1.378, xr30: 1.462, xr40: 1.515 },
  { tf_s: 0.1,     cycles60Hz: 6.0, xr10: 1.125, xr20: 1.232, xr30: 1.316, xr40: 1.378 },
  { tf_s: 0.2,     cycles60Hz: 12.0, xr10: 1.064, xr20: 1.125, xr30: 1.181, xr40: 1.232 },
  { tf_s: 0.3,     cycles60Hz: 18.0, xr10: 1.043, xr20: 1.085, xr30: 1.125, xr40: 1.163 },
  { tf_s: 0.4,     cycles60Hz: 24.0, xr10: 1.033, xr20: 1.064, xr30: 1.095, xr40: 1.125 },
  { tf_s: 0.5,     cycles60Hz: 30.0, xr10: 1.026, xr20: 1.052, xr30: 1.077, xr40: 1.101 },
  { tf_s: 0.75,    cycles60Hz: 45.0, xr10: 1.018, xr20: 1.035, xr30: 1.052, xr40: 1.068 },
  { tf_s: 1.0,     cycles60Hz: 60.0, xr10: 1.013, xr20: 1.026, xr30: 1.039, xr40: 1.052 },
];

export interface ApprovedFlatConductorSize {
  width_mm: number;
  thickness_mm: number;
  label?: string;
}

export interface ApprovedConductorSizesConfig {
  flat: ApprovedFlatConductorSize[];
  round: number[]; // diameters in mm
}

export const DEFAULT_APPROVED_CONDUCTOR_SIZES: ApprovedConductorSizesConfig = {
  flat: [
    { width_mm: 25, thickness_mm: 4, label: "25×4 mm Flat Strip (100 mm²)" },
    { width_mm: 25, thickness_mm: 6, label: "25×6 mm Flat Strip (150 mm²)" },
    { width_mm: 40, thickness_mm: 6, label: "40×6 mm Flat Strip (240 mm²)" },
    { width_mm: 50, thickness_mm: 6, label: "50×6 mm Flat Strip (300 mm²)" },
    { width_mm: 50, thickness_mm: 8, label: "50×8 mm Flat Strip (400 mm²)" },
    { width_mm: 65, thickness_mm: 8, label: "65×8 mm Flat Strip (520 mm²)" },
    { width_mm: 75, thickness_mm: 10, label: "75×10 mm Flat Strip (750 mm²)" },
    { width_mm: 100, thickness_mm: 10, label: "100×10 mm Flat Strip (1000 mm²)" },
    { width_mm: 100, thickness_mm: 12, label: "100×12 mm Flat Strip (1200 mm²)" },
  ],
  round: [8, 10, 12, 16, 20, 25, 32, 40, 50],
};

export interface EarthmatSequenceFaultInput {
  faultMode: EarthmatFaultMode;
  lineToLineVoltage_V: number;
  Rf_ohm: number;
  R1_ohm: number;
  R2_ohm: number;
  R0_ohm: number;
  X1_ohm: number;
  X2_ohm: number;
  X0_ohm: number;
  enableLvSideTransfer?: boolean;
  /** Unambiguous HV side L-L voltage in V (takes precedence over deprecated txSecondaryVoltage_V) */
  hvSideVoltage_V?: number;
  /** Unambiguous LV side L-L voltage in V (takes precedence over deprecated txPrimaryVoltage_V) */
  lvSideVoltage_V?: number;
  /** @deprecated Inverted legacy alias for HV side voltage (e.g. 115000 or 220000 V); kept for backward compatibility */
  txSecondaryVoltage_V?: number;
  /** @deprecated Inverted legacy alias for LV side voltage (e.g. 3450 or 13000 V); kept for backward compatibility */
  txPrimaryVoltage_V?: number;
  RT_ohm?: number;
  XT_ohm?: number;
  applyCalculatedToGrid?: boolean;
}

export interface ValueEngineeringConfig {
  enabled: boolean;
  Tm_C: number;
  Ta_C: number;
  alpha_r: number;
  rho_r: number;
  K0_C: number;
  TCAP: number;
  selectedDiameter_m: number;
}

export interface EarthmatInput {
  // --- Step 1: System Data ---
  Vs: number;           // System nominal voltage (kV)
  Isc: number;          // Symmetrical system fault current (kA)
  IF: number;           // Symmetrical ground fault current for conductor sizing (kA)
  I_3I0?: number;       // Symmetrical SLG fault current at station (kA)
  tc: number;           // Duration of current flow for sizing (s)
  ts: number;           // Shock duration for fibrillation limit (s)
  tf: number;           // Fault duration for decrement factor (s)
  L: number;            // Maximum grid length Lx (m)
  B: number;            // Maximum grid breadth Ly (m)
  rho: number;          // Soil resistivity (Ω·m)
  rho_s: number;        // Surface material resistivity wet (Ω·m)
  Hs: number;           // Surface material layer thickness (m)
  Ta: number;           // Design ambient temperature (°C)
  frequency?: number;   // System frequency (Hz), default 50 Hz

  // --- Phase 4 Standard & Surface Library ---
  standardMode?: EarthmatStandardMode; // Default "legacy_compat" when omitted; UI sets "ieee80_2000"
  surfaceMaterialKey?: string;         // Optional Table-7 surface preset key
  bodyWeight?: 50 | 70;                // Selected IEEE 80 body weight criteria (default 70 kg)

  // --- Phase 4 Sequence Fault & HV->LV Transformer Transfer (Section C.1) ---
  faultSource?: EarthmatSequenceFaultInput;

  // --- Irregular / L-Shaped Grid Geometry (Page 4 & 10) ---
  areaOverride_m2?: number; // True enclosed area A when plot is irregular / L-shaped
  LcOverride_m?: number;    // True buried horizontal conductor length Lc (if non-uniform spacing)
  Dm_override_m?: number;   // Max distance between any two grid points Dm

  // --- Step 1 / 2: Earthing Conductor Data ---
  materialKey: keyof typeof MATERIAL_DB;
  jointType?: EarthmatJointType;
  customJointTm_C?: number;
  conductorShape: "flat" | "round";
  conductorWidth?: number;      // mm
  conductorThickness?: number;  // mm
  conductorDiameter?: number;   // mm
  d_override?: number;          // m (optional explicit diameter for Km/Ks)
  h: number;                    // Depth of burial of grid (m)
  D: number;                    // Grid mesh spacing (m)
  corrosionAllowancePct?: number;
  approvedConductorSizes?: ApprovedConductorSizesConfig;
  valueEngineering?: ValueEngineeringConfig;

  // --- Earth Bore Electrode (Rods) Data ---
  Neb: number;
  Leb: number;
  electrodeDiameter?: number;

  // --- Fault Current Distribution & Grid Current ---
  Sf: number;
  X_over_R?: number;
  Df_override?: number;
  Cp?: number;
  baseFaultCurrent_A?: number;

  // --- Reproduction & Legacy Audit Flags ---
  reproductionMode?: boolean;
  overrideRg?: number;
  overrideKm?: number;
  overrideKmWithoutRods?: number;
  overrideKmWithRods?: number;
  overrideKs?: number;
  overrideKii?: number;
  kcmilToMm2Factor?: number;
  tcapOverride?: number;
  skipOptimization?: boolean;
}

export interface Step1FaultResult {
  applicable: boolean;
  mode: EarthmatFaultMode;
  phaseToNeutral_V: number;
  I0_lg_A: number;
  If_lg_A: number;
  XR_lg: number;
  I0_llg_A: number;
  If_llg_A: number;
  XR_llg: number;
  lvTransferApplicable: boolean;
  lvRatioSquared: number | null;
  R11_ohm: number | null;
  X11_ohm: number | null;
  I0_lv_A: number | null;
  If_lv_A: number | null;
  XR_lv: number | null;
}

export interface ValueEngineeringResult {
  A_req_mm2: number;
  d_calc_mm: number;
  d_selected_mm: number;
  Tm_C: number;
  Ta_C: number;
  isSafe: boolean;
}

export interface Step2SizingResult {
  K0: number;
  TCAP: number;
  Kf_used: number;
  sizingCurrent_kA: number;
  kcmilToMm2Factor_used: number;
  effectiveTm_C: number;
  jointTypeUsed: EarthmatJointType;
  isJointLimitUnverified: boolean;
  Akcmil: number;
  A_req_mm2: number;
  A_req_mm2_si: number;
  A_selected_mm2: number;
  d_calc_mm: number;
  d_selected_mm: number;
  isConductorSafe: boolean;
  corrosionAreaLoss_mm2: number;
  effectiveArea_mm2: number;
  materialTableUsed: "IEEE80_2000" | "LEGACY_COMPAT";
  valueEngineering?: ValueEngineeringResult;
}

export interface Step3PotentialsResult {
  reflectionK: number;
  Cs: number;
  effectiveRhoS_ohm_m: number;
  Etouch50: number;
  Estep50: number;
  Etouch70: number;
  Estep70: number;
}

export interface Step4LayoutResult {
  nA: number;
  nB: number;
  Lc: number;
  LR: number;
  LT: number;
  Lp: number;
  Dm: number;
  A_area: number;
  isIrregularArea: boolean;
  recommendedPerimeterRods: number;
}

export interface Step5ResistanceResult {
  Rg: number;
  Rg_theoretical: number;
  term1_invLT: number;
  term2_denom: number;
  term2_inner: number;
  term2: number;
  isBelowTarget: boolean;
}

export interface Step6GridCurrentResult {
  Df: number;
  dfFormulaUsed: "IEEE80_EQ79_2TF" | "LEGACY_1TF" | "OVERRIDE";
  tau_s: number;
  effectiveXR_used: number;
  Cp_used: number;
  Ig: number;
  IG: number;
  baseCurrentUsed_A: number;
}

export interface Step7GprResult {
  GPR: number;
  isGprBelowEtouch50: boolean;
  isGprBelowEtouch70: boolean;
}

export interface Step8MeshStepResult {
  na: number;
  nb: number;
  nc: number;
  nd: number;
  n: number;
  Ki: number;
  Kh: number;
  Kii: number;
  Km: number;
  Ks: number;
  d_m: number;
  Lm: number;
  Ls: number;
  Em: number;
  Es: number;
}

export interface RodScenarioSummary {
  label: string;
  LT_m: number;
  Rg_ohm: number;
  GPR_V: number;
  Kii: number;
  Km: number;
  Lm_m: number;
  Em_V: number;
  Ls_m: number;
  Es_V: number;
  touchSafe50: boolean;
  touchSafe70: boolean;
  stepSafe50: boolean;
  stepSafe70: boolean;
}

export interface EarthmatValidationIssue {
  severity: "FATAL" | "WARNING";
  field: string;
  message: string;
}

export interface SafetyVerdict {
  bodyWeight: 50 | 70;
  conductorSafe: boolean;
  touchSafe50: boolean;
  touchSafe70: boolean;
  stepSafe50: boolean;
  stepSafe70: boolean;
  overallSafe50: boolean;
  overallSafe70: boolean;
  overallSafe: boolean;
  touchMargin50: number;
  touchMargin70: number;
  stepMargin50: number;
  stepMargin70: number;
  touchMargin: number;
  stepMargin: number;
  hasFatalErrors: boolean;
  fatalErrors: string[];
  validationIssues: EarthmatValidationIssue[];
  summaryStatus: "SAFE" | "NOT_SAFE" | "INVALID";
  reasons: string[];
  warnings: string[];
}

export interface OptimizationRecommendation {
  type: "ADD_RODS" | "REDUCE_SPACING" | "INCREASE_GRAVEL" | "COMBINED" | "INCREASE_CONDUCTOR";
  description: string;
  parameters: Partial<EarthmatInput>;
  result: {
    Rg: number;
    Em: number;
    Es: number;
    bodyWeight?: 50 | 70;
    effectiveArea_mm2?: number;
    touchMargin70: number;
    isSafe70: boolean;
    touchMarginForWeight: number;
    isSafeForWeight: boolean;
  };
}

export interface EarthmatTraceRow {
  key: string;
  name: string;
  symbol: string;
  value: number | null;
  applicable: boolean;
  unit: string;
  clauseRef: EarthmatClauseId | "IEEE80_JOINT_LIMIT_RECALLED_UNVERIFIED";
  verification: VerificationTag;
}

export interface EarthmatResult {
  inputs: EarthmatInput;
  material: MaterialProperties;
  step1Fault?: Step1FaultResult;
  step2: Step2SizingResult;
  step3: Step3PotentialsResult;
  step4: Step4LayoutResult;
  step5: Step5ResistanceResult;
  step6: Step6GridCurrentResult;
  step7: Step7GprResult;
  step8: Step8MeshStepResult;
  rodComparison: {
    withoutRods: RodScenarioSummary;
    withRods: RodScenarioSummary;
  };
  verdict: SafetyVerdict;
  recommendations?: OptimizationRecommendation[];
  activeClauses: EarthmatClauseId[];
  traceRows: EarthmatTraceRow[];
  worstCaseVerification: VerificationTag;
}

// ============================================================================
// HELPER MATHEMATICAL FUNCTIONS
// ============================================================================

/**
 * IEEE Std 80-2000 Eq. 79 (Table 10) — Decrement factor from X/R and tf
 * Standard Eq. 79: Df = sqrt(1 + (Ta / tf) * (1 - exp(-2 * tf / Ta))) where Ta = (X/R) / (2 * pi * f)
 */
export function calculateDf(
  X_over_R: number,
  tf: number,
  frequency = 50,
  useExactIeee80Eq79 = true
): number {
  if (tf <= 0 || X_over_R <= 0 || frequency <= 0) return 1.0;
  const tau = X_over_R / (2 * Math.PI * frequency);
  if (tau <= 0) return 1.0;
  const expFactor = useExactIeee80Eq79 ? -2 : -1;
  return Math.sqrt(1 + (tau / tf) * (1 - Math.exp((expFactor * tf) / tau)));
}

/**
 * Equivalent diameter for rectangular flat conductor (m)
 */
export function calculateEquivalentDiameter(width_mm: number, thickness_mm: number): number {
  const area_mm2 = Math.max(0.1, width_mm) * Math.max(0.1, thickness_mm);
  const d_mm = Math.sqrt((4 * area_mm2) / Math.PI);
  return d_mm / 1000;
}

/**
 * Conductor cross-section area in mm²
 */
export function getSelectedConductorArea(input: EarthmatInput): { area_mm2: number; d_m: number } {
  if (input.conductorShape === "flat") {
    const w = input.conductorWidth || 16;
    const t = input.conductorThickness || 4;
    const area = w * t;
    const d = calculateEquivalentDiameter(w, t);
    return { area_mm2: area, d_m: d };
  }
  const dia = input.conductorDiameter || 10;
  const area = (Math.PI * Math.pow(dia, 2)) / 4;
  return { area_mm2: area, d_m: dia / 1000 };
}

/**
 * Shared Kii weighting factor helper (IEEE Std 80 Eq. 85 + legacy_compat / reproduction preservation)
 * Ensures step8 and rodComparison always follow the identical rule for a given mode.
 */
export function resolveKiiFactor(params: {
  withRods: boolean;
  n: number;
  standardMode?: EarthmatStandardMode;
  reproductionMode?: boolean;
  overrideKii?: number;
  applyOverride?: boolean;
}): number {
  if (params.applyOverride !== false && params.overrideKii !== undefined) {
    return params.overrideKii;
  }
  if (params.standardMode === "ieee80_2000") {
    return params.withRods ? 1.0 : 1 / Math.pow(2 * params.n, 2 / params.n);
  }
  if (params.reproductionMode) {
    return 1 / Math.pow(2 * params.n, 2 / params.n);
  }
  // Legacy compatibility mode (standardMode omitted): preserves pre-Phase-4 audit baselines
  return params.withRods ? 1 / Math.pow(2 * params.n, 2 / params.n) : 1.0;
}

/**
 * Section C.1 Fault Current & HV->LV Transformer Impedance Transfer (PDF Pages 3, 8, 12)
 */
export function computeSequenceFaultCurrent(
  fs: EarthmatSequenceFaultInput,
  reproductionMode = false
): Step1FaultResult {
  const vLL = Math.max(100, fs.lineToLineVoltage_V);
  const E = vLL / Math.sqrt(3);
  const R_sum = 3 * Math.max(0, fs.Rf_ohm) + fs.R1_ohm + fs.R2_ohm + fs.R0_ohm;
  const X_sum = fs.X1_ohm + fs.X2_ohm + fs.X0_ohm;
  const Z_lg = Math.max(1e-4, Math.hypot(R_sum, X_sum));
  const I0_lg_A = E / Z_lg;
  const If_lg_A = 3 * I0_lg_A;
  const XR_lg = R_sum > 1e-6 ? X_sum / R_sum : 20;

  // Complex symmetrical components for DLG (I0 = E * Z2 / (Z1*(Z2+Z0) + Z2*Z0))
  // or PDF Eq. (2) reactance approximation
  let I0_llg_A: number;
  let XR_llg = XR_lg;
  if (reproductionMode) {
    // Documents the pure reactance simplification with corrected product X2*X0
    const denom = Math.max(1e-4, Math.abs(fs.X1_ohm * (fs.X2_ohm + fs.X0_ohm) + fs.X2_ohm * fs.X0_ohm));
    I0_llg_A = (E * Math.abs(fs.X2_ohm)) / denom;
  } else {
    // Full complex (R + jX) product denominator: Z1*(Z2 + Z0) + Z2*Z0
    const Z1 = { r: fs.R1_ohm, x: fs.X1_ohm };
    const Z2 = { r: fs.R2_ohm, x: fs.X2_ohm };
    const Z0 = { r: fs.R0_ohm, x: fs.X0_ohm };
    const mul = (a: { r: number; x: number }, b: { r: number; x: number }) => ({
      r: a.r * b.r - a.x * b.x,
      x: a.r * b.x + a.x * b.r,
    });
    const Z2_plus_Z0 = { r: Z2.r + Z0.r, x: Z2.x + Z0.x };
    const p1 = mul(Z1, Z2_plus_Z0);
    const p2 = mul(Z2, Z0);
    const den = { r: p1.r + p2.r, x: p1.x + p2.x };
    const denMag = Math.max(1e-4, Math.hypot(den.r, den.x));
    const z2Mag = Math.hypot(Z2.r, Z2.x);
    I0_llg_A = (E * z2Mag) / denMag;

    // Effective zero-sequence path impedance driving 3I0_llg: Z0_eq = den / Z2
    const z2Sq = Z2.r * Z2.r + Z2.x * Z2.x;
    if (z2Sq > 1e-10) {
      const z0EqR = (den.r * Z2.r + den.x * Z2.x) / z2Sq;
      const z0EqX = (den.x * Z2.r - den.r * Z2.x) / z2Sq;
      XR_llg = z0EqR > 1e-6 ? Math.max(0, z0EqX / z0EqR) : XR_lg;
    }
  }
  const If_llg_A = 3 * I0_llg_A;

  let lvTransferApplicable = false;
  let lvRatioSquared: number | null = null;
  let R11_ohm: number | null = null;
  let X11_ohm: number | null = null;
  let I0_lv_A: number | null = null;
  let If_lv_A: number | null = null;
  let XR_lv: number | null = null;

  // Unambiguous new field names take precedence over inverted legacy txSecondary (HV) / txPrimary (LV) names
  const hvSideVoltage_V = fs.hvSideVoltage_V ?? fs.txSecondaryVoltage_V;
  const lvSideVoltage_V = fs.lvSideVoltage_V ?? fs.txPrimaryVoltage_V;

  if (fs.enableLvSideTransfer && hvSideVoltage_V && lvSideVoltage_V) {
    lvTransferApplicable = true;
    const ratio = lvSideVoltage_V / Math.max(100, hvSideVoltage_V);
    lvRatioSquared = ratio * ratio;
    const RT = fs.RT_ohm ?? 0.034;
    const XT = fs.XT_ohm ?? 1.014;
    R11_ohm = RT + fs.R1_ohm * lvRatioSquared;
    const R21_ohm = RT + fs.R2_ohm * lvRatioSquared;
    const R01_ohm = RT;
    X11_ohm = XT + fs.X1_ohm * lvRatioSquared;
    const X21_ohm = XT + fs.X2_ohm * lvRatioSquared;
    const X01_ohm = XT;

    const E_lv = lvSideVoltage_V / Math.sqrt(3);
    const R_lv_sum = R11_ohm + R21_ohm + R01_ohm;
    const X_lv_sum = X11_ohm + X21_ohm + X01_ohm;
    const Z_lv = Math.max(1e-4, Math.hypot(R_lv_sum, X_lv_sum));
    I0_lv_A = E_lv / Z_lv;
    If_lv_A = 3 * I0_lv_A;
    XR_lv = R_lv_sum > 1e-6 ? X_lv_sum / R_lv_sum : 25;
  }

  return {
    applicable: fs.faultMode !== "manual",
    mode: fs.faultMode,
    phaseToNeutral_V: E,
    I0_lg_A,
    If_lg_A,
    XR_lg,
    I0_llg_A,
    If_llg_A,
    XR_llg,
    lvTransferApplicable,
    lvRatioSquared,
    R11_ohm,
    X11_ohm,
    I0_lv_A,
    If_lv_A,
    XR_lv,
  };
}

// ============================================================================
// PRESETS (33 / 132 / 220 / 400 kV + IEEE 80 19-Page Workbook Benchmarks)
// ============================================================================

export function getEarthmatPreset(
  preset: EarthmatPresetId,
  mode: "physics" | "reproduction" = "physics"
): EarthmatInput {
  const isRepro = mode === "reproduction";

  if (preset === "ieee80_excel_50kg" || preset === "ieee80_excel_70kg") {
    return {
      standardMode: "ieee80_2000",
      reproductionMode: isRepro,
      bodyWeight: preset === "ieee80_excel_50kg" ? 50 : 70,
      surfaceMaterialKey: "WASHED_GRANITE_NO4",
      Vs: 220.0,
      Isc: 40.0,
      IF: 40.0,
      I_3I0: 40.0,
      baseFaultCurrent_A: 40000,
      tc: 1.0,
      ts: 1.0,
      tf: 1.0,
      L: 111.85,
      B: 82.5,
      areaOverride_m2: 8073.0,
      LcOverride_m: 3564.0,
      Dm_override_m: 138.98,
      rho: 100.0,
      rho_s: 4350.0,
      Hs: 0.1,
      Ta: 40.0,
      frequency: 60,
      materialKey: "COPPER_ANNEALED",
      conductorShape: "round",
      conductorDiameter: 40.0,
      d_override: 0.04,
      h: 0.6,
      D: 3.5,
      Neb: 59,
      Leb: 3.0,
      Sf: 0.78,
      X_over_R: 3.33,
      Df_override: 1.0,
      Cp: 1.0,
      kcmilToMm2Factor: isRepro ? 0.50761 : 0.506707,
      overrideRg: isRepro ? 0.51725 : undefined,
      overrideKmWithoutRods: isRepro ? 0.314747 : undefined,
      overrideKmWithRods: isRepro ? 0.2096759 : undefined,
      overrideKm: isRepro ? 0.2096759 : undefined,
      valueEngineering: {
        enabled: true,
        Tm_C: 620,
        Ta_C: 50,
        alpha_r: 0.00423,
        rho_r: 15.0,
        K0_C: 216,
        TCAP: 3.75,
        selectedDiameter_m: 0.04,
      },
      faultSource: {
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
        hvSideVoltage_V: 220000,
        lvSideVoltage_V: 3450,
        RT_ohm: 0.034,
        XT_ohm: 1.014,
        applyCalculatedToGrid: false,
      },
    };
  }

  const cleanSubstationReset: Pick<
    EarthmatInput,
    | "areaOverride_m2"
    | "LcOverride_m"
    | "Dm_override_m"
    | "d_override"
    | "baseFaultCurrent_A"
    | "Df_override"
    | "overrideRg"
    | "overrideKm"
    | "overrideKmWithoutRods"
    | "overrideKmWithRods"
    | "overrideKs"
    | "overrideKii"
    | "kcmilToMm2Factor"
    | "tcapOverride"
    | "corrosionAllowancePct"
    | "faultSource"
    | "valueEngineering"
  > = {
    areaOverride_m2: undefined,
    LcOverride_m: undefined,
    Dm_override_m: undefined,
    d_override: undefined,
    baseFaultCurrent_A: undefined,
    Df_override: undefined,
    overrideRg: undefined,
    overrideKm: undefined,
    overrideKmWithoutRods: undefined,
    overrideKmWithRods: undefined,
    overrideKs: undefined,
    overrideKii: undefined,
    kcmilToMm2Factor: undefined,
    tcapOverride: undefined,
    corrosionAllowancePct: 0,
    faultSource: undefined,
    valueEngineering: undefined,
  };

  if (preset === "132kv_substation") {
    return {
      ...cleanSubstationReset,
      standardMode: "ieee80_2000",
      reproductionMode: false,
      bodyWeight: 70,
      surfaceMaterialKey: "WASHED_LIMESTONE",
      Vs: 132.0,
      Isc: 31.5,
      IF: 25.0,
      I_3I0: 18.0,
      tc: 0.5,
      ts: 0.5,
      tf: 0.5,
      L: 84.0,
      B: 63.0,
      rho: 150.0,
      rho_s: 2500.0,
      Hs: 0.1,
      Ta: 40.0,
      frequency: 50,
      materialKey: "STEEL_1020",
      conductorShape: "flat",
      conductorWidth: 50,
      conductorThickness: 8,
      conductorDiameter: 16,
      h: 0.6,
      D: 6.0,
      Neb: 36,
      Leb: 3.0,
      Sf: 0.65,
      X_over_R: 15,
      Cp: 1.0,
    };
  }

  if (preset === "220kv_substation") {
    return {
      ...cleanSubstationReset,
      standardMode: "ieee80_2000",
      reproductionMode: false,
      bodyWeight: 70,
      surfaceMaterialKey: "WASHED_GRANITE_NO4",
      Vs: 220.0,
      Isc: 40.0,
      IF: 32.0,
      I_3I0: 24.0,
      tc: 1.0,
      ts: 0.5,
      tf: 0.5,
      L: 120.0,
      B: 90.0,
      rho: 120.0,
      rho_s: 5000.0,
      Hs: 0.12,
      Ta: 40.0,
      frequency: 50,
      materialKey: "CCS_30",
      conductorShape: "round",
      conductorDiameter: 16,
      conductorWidth: 50,
      conductorThickness: 8,
      h: 0.6,
      D: 5.0,
      Neb: 48,
      Leb: 3.0,
      Sf: 0.7,
      X_over_R: 20,
      Cp: 1.0,
    };
  }

  if (preset === "400kv_substation") {
    return {
      ...cleanSubstationReset,
      standardMode: "ieee80_2000",
      reproductionMode: false,
      bodyWeight: 70,
      surfaceMaterialKey: "WASHED_GRANITE_NO3",
      Vs: 400.0,
      Isc: 50.0,
      IF: 40.0,
      I_3I0: 35.0,
      tc: 1.0,
      ts: 0.5,
      tf: 0.5,
      L: 220.0,
      B: 160.0,
      rho: 100.0,
      rho_s: 5000.0,
      Hs: 0.15,
      Ta: 45.0,
      frequency: 50,
      materialKey: "STEEL_1020",
      conductorShape: "round",
      conductorDiameter: 32,
      conductorWidth: 65,
      conductorThickness: 10,
      h: 0.8,
      D: 8.0,
      Neb: 72,
      Leb: 3.0,
      Sf: 0.65,
      X_over_R: 25,
      Cp: 1.05,
    };
  }

  // Default 33 kV preset (matches legacy dimensions while using IEEE 80-2000 Physics standardMode)
  return {
    ...cleanSubstationReset,
    standardMode: "ieee80_2000",
    reproductionMode: false,
    bodyWeight: 70,
    surfaceMaterialKey: "WASHED_LIMESTONE",
    Vs: 33.0,
    Isc: 25.76,
    IF: 6.814,
    I_3I0: 6.814,
    tc: 0.5,
    ts: 0.5,
    tf: 0.5,
    L: 70.0,
    B: 70.0,
    rho: 400.0,
    rho_s: 2500.0,
    Hs: 0.102,
    Ta: 40.0,
    frequency: 50,
    materialKey: "CCS_30",
    conductorShape: "flat",
    conductorWidth: 16.0,
    conductorThickness: 4.0,
    conductorDiameter: 10.0,
    h: 0.5,
    D: 7.0,
    Neb: 20,
    Leb: 0.0,
    Sf: 0.6,
    X_over_R: 15,
    Cp: 1.0,
  };
}

// ============================================================================
// MAIN CALCULATION ENGINE
// ============================================================================

export function calculateEarthmat(input: EarthmatInput): EarthmatResult {
  const warnings: string[] = [];
  const fatalErrors: string[] = [];
  const validationIssues: EarthmatValidationIssue[] = [];
  const addIssue = (severity: "FATAL" | "WARNING", field: string, message: string) => {
    validationIssues.push({ severity, field, message });
    if (severity === "FATAL") {
      fatalErrors.push(message);
    } else {
      warnings.push(message);
    }
  };

  const reasons: string[] = [];
  const activeClauses = new Set<EarthmatClauseId>([
    EARTHMAT_REGISTRY.earthmatMaterialTable1,
    EARTHMAT_REGISTRY.earthmatConductorSizingSi,
    EARTHMAT_REGISTRY.earthmatConductorSizingKcmil,
    EARTHMAT_REGISTRY.earthmatReflectionCs,
    EARTHMAT_REGISTRY.earthmatTolerableStepTouch,
    EARTHMAT_REGISTRY.earthmatSverakRg,
    EARTHMAT_REGISTRY.earthmatMaxGridCurrent,
    EARTHMAT_REGISTRY.earthmatGeometricFactors,
    EARTHMAT_REGISTRY.earthmatStepVoltageEs,
  ]);

  const useIeee80Mode = input.standardMode === "ieee80_2000";
  const db = useIeee80Mode ? IEEE80_MATERIAL_DB : MATERIAL_DB;
  const mat = db[input.materialKey] || db.CCS_30;

  // --- Non-throwing FATAL checks on raw non-positive domain inputs ---
  const nonPositiveFields: Array<[string, number | undefined]> = [
    ["L", input.L],
    ["B", input.B],
    ["D", input.D],
    ["h", input.h],
    ["rho", input.rho],
    ["tc", input.tc],
    ["ts", input.ts],
    ["tf", input.tf],
  ];
  for (const [field, val] of nonPositiveFields) {
    if (!Number.isFinite(val) || (val ?? 0) <= 0) {
      addIssue(
        "FATAL",
        field,
        `Input '${field}' (${val}) must be positive and finite; grid output cannot be certified safe.`
      );
    }
  }

  // --- Sanitize inputs against invalid numbers / division by zero ---
  const L = Math.max(1.0, input.L || 70);
  const B = Math.max(1.0, input.B || 70);
  const D = Math.max(0.5, input.D || 7);
  const h = Math.max(0.1, input.h || 0.5);
  const tc = Math.max(0.01, input.tc || 0.5);
  const ts = Math.max(0.01, input.ts || 0.5);
  const tf = Math.max(0.01, input.tf || 0.5);
  const rho = Math.max(1.0, input.rho || 400);
  const Hs = Math.max(0.0, input.Hs ?? 0.102);

  // Surface resistivity: resolve Table-7 preset unless manual/custom
  const surfSpec =
    input.surfaceMaterialKey && input.surfaceMaterialKey !== "CUSTOM"
      ? SURFACE_MATERIAL_DB[input.surfaceMaterialKey]
      : undefined;
  if (surfSpec) {
    activeClauses.add(EARTHMAT_REGISTRY.earthmatSurfaceTable7);
  }
  const resolvedRhoS =
    surfSpec && input.surfaceMaterialKey !== "CUSTOM" && !(input.reproductionMode && input.rho_s > 0)
      ? input.rho_s > 0 ? input.rho_s : surfSpec.wetDesign_ohm_m
      : input.rho_s;
  const rho_s = Hs > 0 && resolvedRhoS > 0 ? resolvedRhoS : rho;

  // --- STEP 1: Optional Sequence Impedance Fault Calculation (Section C.1) ---
  let step1Fault: Step1FaultResult | undefined;
  let effectiveIF = Math.max(0, input.IF);
  let effectiveBaseFault_A =
    input.baseFaultCurrent_A !== undefined ? Math.max(0, input.baseFaultCurrent_A) : undefined;
  let effectiveXR = Math.max(0, input.X_over_R ?? 15);

  if (input.faultSource && input.faultSource.faultMode !== "manual") {
    step1Fault = computeSequenceFaultCurrent(input.faultSource, Boolean(input.reproductionMode));
    if (input.faultSource.faultMode === "sequence_lg") {
      activeClauses.add(EARTHMAT_REGISTRY.earthmatFaultCurrentLg);
    } else {
      activeClauses.add(EARTHMAT_REGISTRY.earthmatFaultCurrentLlg);
    }
    if (step1Fault.lvTransferApplicable) {
      activeClauses.add(EARTHMAT_REGISTRY.earthmatHvLvImpedanceTransfer);
    }

    if (input.faultSource.applyCalculatedToGrid) {
      if (step1Fault.lvTransferApplicable && step1Fault.If_lv_A !== null && step1Fault.XR_lv !== null) {
        effectiveIF = step1Fault.If_lv_A / 1000;
        effectiveBaseFault_A = step1Fault.If_lv_A;
        effectiveXR = step1Fault.XR_lv;
      } else if (input.faultSource.faultMode === "sequence_llg") {
        effectiveIF = step1Fault.If_llg_A / 1000;
        effectiveBaseFault_A = step1Fault.If_llg_A;
        effectiveXR = step1Fault.XR_llg;
      } else {
        effectiveIF = step1Fault.If_lg_A / 1000;
        effectiveBaseFault_A = step1Fault.If_lg_A;
        effectiveXR = step1Fault.XR_lg;
      }
    }
  }

  // --- Joint Thermal Cap (P1) ---
  const jointTypeUsed: EarthmatJointType = input.jointType ?? "material_default";
  const jointSpec = JOINT_TYPE_LIMITS_C[jointTypeUsed] ?? JOINT_TYPE_LIMITS_C.material_default;
  const isJointLimitUnverified = jointSpec.unverified;
  let effectiveTm_C = mat.Tm;
  if (jointTypeUsed === "custom") {
    const customCap = Number.isFinite(input.customJointTm_C)
      ? Math.max(input.Ta + 1, Number(input.customJointTm_C))
      : 250;
    effectiveTm_C = Math.min(mat.Tm, customCap);
  } else if (jointSpec.cap_C !== null) {
    effectiveTm_C = Math.min(mat.Tm, jointSpec.cap_C);
  }

  // --- Input Validations & Integrity Checks ---
  if (input.Neb > 0 && input.Leb === 0) {
    addIssue(
      "WARNING",
      "Leb",
      `Rod count is ${input.Neb} but length Leb is 0 m. Ground rods have zero electrical contribution (LR = 0 m).`
    );
  }
  if (input.materialKey === "ZINC_COATED_STEEL" && effectiveTm_C > 500) {
    addIssue("WARNING", "materialKey", "Zinc-coated steel Tm should not exceed 419°C (zinc melting point).");
  }
  if (jointTypeUsed === "material_default" && effectiveTm_C > 1083) {
    addIssue(
      "WARNING",
      "jointType",
      `${mat.name} uses Table-1 melting temperature (${effectiveTm_C}°C); confirm joint type/limit with client or select a joint cap.`
    );
  }
  if (Hs === 0) {
    addIssue("WARNING", "Hs", "Surface crushed rock thickness Hs is 0. Surface resistivity equals soil resistivity (Cs = 1.0).");
  } else if (Hs > 0 && Hs < 0.08) {
    addIssue(
      "WARNING",
      "Hs",
      `Surface rock layer thickness Hs = ${Hs.toFixed(3)} m is thin (< 0.08 m); avoid taking full Cs surface derating credit.`
    );
  }
  if (h < 0.25 || h > 2.5) {
    addIssue(
      "WARNING",
      "h",
      `Burial depth h = ${h.toFixed(2)} m lies outside IEEE 80 empirical Km/Ks range (0.25 m to 2.50 m).`
    );
  }
  if (input.Ta >= effectiveTm_C) {
    addIssue(
      "WARNING",
      "Ta",
      `Ambient temperature (${input.Ta}°C) meets/exceeds conductor limit Tm (${effectiveTm_C}°C); select higher-temperature material or joint.`
    );
  }

  // --- STEP 2: Conductor Sizing ---
  const K0 = 1 / mat.alpha_r - 20;
  const TCAP = input.tcapOverride !== undefined ? input.tcapOverride : mat.TCAP;
  const logTerm = Math.log(Math.max(1.0001, (K0 + effectiveTm_C) / (K0 + input.Ta)));
  const underSqrt = (TCAP / (tc * mat.alpha_r * mat.rho_r)) * logTerm;
  const Akcmil = effectiveIF * (197.4 / Math.sqrt(Math.max(1e-6, underSqrt)));

  const kcmilFactor = input.kcmilToMm2Factor !== undefined ? input.kcmilToMm2Factor : 0.5067;
  const A_req_mm2 = Akcmil * kcmilFactor;

  const underSqrtSi = ((TCAP * 1e-4) / (tc * mat.alpha_r * mat.rho_r)) * logTerm;
  const A_req_mm2_si = effectiveIF * (1 / Math.sqrt(Math.max(1e-6, underSqrtSi)));

  const { area_mm2: A_selected_raw, d_m: d_selected_raw } = getSelectedConductorArea(input);
  const corrPct = Math.min(99, Math.max(0, input.corrosionAllowancePct || 0));
  const corrosionAreaLoss_mm2 = A_selected_raw * (corrPct / 100);
  const effectiveArea_mm2 = A_selected_raw - corrosionAreaLoss_mm2;

  const isConductorSafe = effectiveArea_mm2 >= A_req_mm2;
  const d_calc_mm = Math.sqrt((4 * A_req_mm2) / Math.PI);
  const d_selected_mm = d_selected_raw * 1000;

  if (!isConductorSafe) {
    addIssue(
      "WARNING",
      "conductorShape",
      `Selected conductor effective area (${effectiveArea_mm2.toFixed(1)} mm²) is less than required (${A_req_mm2.toFixed(1)} mm²). Conductor thermal sizing FAILS.`
    );
  }

  let valueEngineeringResult: ValueEngineeringResult | undefined;
  if (input.valueEngineering?.enabled) {
    const ve = input.valueEngineering;
    const veK0 = input.reproductionMode ? 1 / Math.max(1e-5, ve.alpha_r) - 20 : ve.K0_C;
    const veLog = Math.log(Math.max(1.0001, (veK0 + ve.Tm_C) / (veK0 + ve.Ta_C)));
    const veUnder = ((ve.TCAP * 1e-4) / (tc * ve.alpha_r * ve.rho_r)) * veLog;
    const veArea = effectiveIF * (1 / Math.sqrt(Math.max(1e-6, veUnder)));
    const veCalcD = Math.sqrt((4 * veArea) / Math.PI);
    const veSelD = ve.selectedDiameter_m * 1000;
    valueEngineeringResult = {
      A_req_mm2: veArea,
      d_calc_mm: veCalcD,
      d_selected_mm: veSelD,
      Tm_C: ve.Tm_C,
      Ta_C: ve.Ta_C,
      isSafe: veSelD >= veCalcD,
    };
  }

  // --- STEP 3: Reflection Factor K & Tolerable Touch/Step Potentials ---
  const reflectionK = (rho - rho_s) / Math.max(1, rho + rho_s);
  let Cs = 1.0;
  if (Hs > 0 && rho_s > 0 && rho_s !== rho) {
    Cs = 1 - (0.09 * (1 - rho / rho_s)) / (2 * Hs + 0.09);
    if (input.reproductionMode && !useIeee80Mode) {
      Cs = Math.round(Cs * 1000) / 1000;
    }
  }

  const Etouch50 = (1000 + 1.5 * Cs * rho_s) * (0.116 / Math.sqrt(ts));
  const Estep50 = (1000 + 6.0 * Cs * rho_s) * (0.116 / Math.sqrt(ts));
  const Etouch70 = (1000 + 1.5 * Cs * rho_s) * (0.157 / Math.sqrt(ts));
  const Estep70 = (1000 + 6.0 * Cs * rho_s) * (0.157 / Math.sqrt(ts));

  // --- STEP 4: Initial Design Layout (Supports Irregular/L-Shaped Grids) ---
  const nA = Math.round(L / D) + 1;
  const nB = Math.round(B / D) + 1;
  const Lc_computed = nA * B + nB * L;
  const Lc = input.LcOverride_m && input.LcOverride_m > 0 ? input.LcOverride_m : Lc_computed;
  const LR = Math.max(0, input.Neb) * Math.max(0, input.Leb);
  const LT = Math.max(1, Lc + LR);
  const Lp = 2 * (L + B);
  const rectArea = L * B;
  const A_area =
    input.areaOverride_m2 && input.areaOverride_m2 > 0
      ? Math.min(rectArea, input.areaOverride_m2)
      : rectArea;
  const isIrregularArea = Math.abs(A_area - rectArea) > 1e-3;
  const diag = Math.hypot(L, B);
  const Dm = input.Dm_override_m && input.Dm_override_m > 0 ? input.Dm_override_m : diag;
  const recommendedPerimeterRods = Math.ceil(Lp / D);

  // --- STEP 5: Grid Resistance (Sverak Eq. 52 / Eq. 11) ---
  const computeSverakRg = (lengthTotal: number) => {
    const t1 = 1 / Math.max(1, lengthTotal);
    const t2d = Math.sqrt(20 * A_area);
    const t2i = 1 + 1 / (1 + h * Math.sqrt(20 / A_area));
    const t2 = t2i / t2d;
    return {
      rg: rho * (t1 + t2),
      term1_invLT: t1,
      term2_denom: t2d,
      term2_inner: t2i,
      term2: t2,
    };
  };

  const sverakActive = computeSverakRg(LT);
  const sverakNoRods = computeSverakRg(Lc);
  const sverakWithRods = computeSverakRg(Lc + Math.max(0, LR > 0 ? LR : recommendedPerimeterRods * 3.0));

  const Rg =
    input.reproductionMode && input.overrideRg !== undefined
      ? input.overrideRg
      : sverakActive.rg;
  const isBelowTarget = Rg <= 1.0;

  if (!isBelowTarget) {
    addIssue("WARNING", "Rg", `Grid resistance (${Rg.toFixed(3)} Ω) exceeds 1.0 Ω substation target guideline.`);
  }
  if (input.Neb > 1 && input.Leb > 0 && Lp / input.Neb < input.Leb) {
    addIssue(
      "WARNING",
      "Neb",
      `Average perimeter rod spacing (${(Lp / input.Neb).toFixed(2)} m) is below rod length Leb (${input.Leb.toFixed(2)} m); mutual screening reduces incremental rod effectiveness.`
    );
  }

  // --- STEP 6: Maximum Grid Current (IG) ---
  const freq = input.frequency ?? 50;
  const tau_s = effectiveXR / (2 * Math.PI * freq);
  let Df: number;
  let dfFormulaUsed: Step6GridCurrentResult["dfFormulaUsed"];
  if (input.Df_override !== undefined) {
    Df = input.Df_override;
    dfFormulaUsed = "OVERRIDE";
  } else if (useIeee80Mode) {
    Df = calculateDf(effectiveXR, tf, freq, true);
    dfFormulaUsed = "IEEE80_EQ79_2TF";
    activeClauses.add(EARTHMAT_REGISTRY.earthmatDecrementFactor);
  } else {
    Df = calculateDf(effectiveXR, tf, freq, false);
    dfFormulaUsed = "LEGACY_1TF";
    activeClauses.add(EARTHMAT_REGISTRY.earthmatDecrementLegacy);
  }

  let baseCurrentUsed_A = 0;
  if (effectiveBaseFault_A !== undefined) {
    baseCurrentUsed_A = effectiveBaseFault_A;
  } else if (input.I_3I0 !== undefined) {
    baseCurrentUsed_A = Math.max(0, input.I_3I0) * 1000;
  } else {
    baseCurrentUsed_A = effectiveIF * 1000;
  }

  const Ig = Math.max(0, input.Sf) * baseCurrentUsed_A;
  const Cp = Math.max(0, input.Cp !== undefined ? input.Cp : 1.0);
  const IG = Cp * Df * Ig;

  // --- STEP 7: Ground Potential Rise (GPR) ---
  const GPR = IG * Rg;
  const isGprBelowEtouch50 = GPR < Etouch50;
  const isGprBelowEtouch70 = GPR < Etouch70;
  const activeBodyWeight: 50 | 70 = input.bodyWeight === 50 ? 50 : 70;
  const activeEtouchForGpr = activeBodyWeight === 50 ? Etouch50 : Etouch70;
  if (IG > 0 && GPR >= activeEtouchForGpr) {
    addIssue(
      "WARNING",
      "GPR",
      `GPR (${GPR.toFixed(0)} V) >= tolerable touch limit Etouch${activeBodyWeight} (${activeEtouchForGpr.toFixed(0)} V); evaluate transferred potentials on outgoing cables/fences.`
    );
  }

  // --- STEP 8: Mesh & Step Potentials (Full na, nb, nc, nd + With/Without Rod Comparison) ---
  const na = (2 * Lc) / Lp;
  const nb = Math.sqrt(Lp / (4 * Math.sqrt(A_area)));
  const rectRatio = rectArea / A_area;
  const nc = Math.abs(rectRatio - 1) < 1e-6 ? 1.0 : Math.pow(rectRatio, (0.7 * A_area) / rectArea);
  const nd = Dm / diag;
  const rawN = na * nb * nc * nd;
  if (!Number.isFinite(rawN) || rawN < 2) {
    addIssue(
      "FATAL",
      "D / Lc",
      `Effective geometric conductor count n = ${Number.isFinite(rawN) ? rawN.toFixed(2) : "NaN"} < 2; IEEE 80 Eq. 92 step factor (1 - 0.5^(n-2)) becomes negative/invalid. Reduce mesh spacing D or add parallel grid conductors.`
    );
  } else if (rawN > 25) {
    addIssue(
      "WARNING",
      "D",
      `Effective parallel conductor count n = ${rawN.toFixed(2)} > 25 exceeds IEEE 80 empirical Km/Ks correlation bounds; verify mesh/step voltage with FEM.`
    );
  }
  const n = Math.max(1.0, Number.isFinite(rawN) ? rawN : 1.0);

  const Ki = 0.644 + 0.148 * n;
  const Kh = Math.sqrt(1 + h / 1.0);
  const d_m = Math.max(0.001, input.d_override !== undefined ? input.d_override : d_selected_raw);

  const computeKmAndEm = (withRodsScenario: boolean, scenarioLR: number, scenarioRodLen: number) => {
    const kii = resolveKiiFactor({
      withRods: withRodsScenario,
      n,
      standardMode: input.standardMode,
      reproductionMode: input.reproductionMode,
      overrideKii: input.overrideKii,
      applyOverride: withRodsScenario === (LR > 0),
    });

    let km: number;
    if (input.reproductionMode && withRodsScenario && input.overrideKmWithRods !== undefined) {
      km = input.overrideKmWithRods;
    } else if (input.reproductionMode && !withRodsScenario && input.overrideKmWithoutRods !== undefined) {
      km = input.overrideKmWithoutRods;
    } else if (input.overrideKm !== undefined && withRodsScenario === (LR > 0)) {
      km = input.overrideKm;
    } else {
      const termA = Math.pow(D, 2) / (16 * h * d_m);
      const termB = Math.pow(D + 2 * h, 2) / (8 * D * d_m);
      const termC = h / (4 * d_m);
      const ln1 = Math.log(Math.max(0.001, termA + termB - termC));
      const ln2 = Math.log(Math.max(0.0001, 8 / (Math.PI * (2 * n - 1))));
      km = Math.max(0.005, (1 / (2 * Math.PI)) * (ln1 + (kii / Kh) * ln2));
    }

    const rodFactor = withRodsScenario ? 1.55 + 1.22 * (Math.max(0, scenarioRodLen) / diag) : 1.0;
    const lm = withRodsScenario ? Lc + rodFactor * scenarioLR : Lc;
    const em = (rho * km * Ki * IG) / Math.max(1, lm);
    return { kii, km, lm, em };
  };

  const Kii = resolveKiiFactor({
    withRods: LR > 0,
    n,
    standardMode: input.standardMode,
    reproductionMode: input.reproductionMode,
    overrideKii: input.overrideKii,
    applyOverride: true,
  });

  let Km: number;
  if (input.reproductionMode && LR > 0 && input.overrideKmWithRods !== undefined) {
    Km = input.overrideKmWithRods;
    activeClauses.add(EARTHMAT_REGISTRY.earthmatExcelReproQuirks);
  } else if (input.reproductionMode && LR === 0 && input.overrideKmWithoutRods !== undefined) {
    Km = input.overrideKmWithoutRods;
    activeClauses.add(EARTHMAT_REGISTRY.earthmatExcelReproQuirks);
  } else if (input.overrideKm !== undefined) {
    Km = input.overrideKm;
  } else {
    const termA = Math.pow(D, 2) / (16 * h * d_m);
    const termB = Math.pow(D + 2 * h, 2) / (8 * D * d_m);
    const termC = h / (4 * d_m);
    const ln1 = Math.log(Math.max(0.001, termA + termB - termC));
    const ln2 = Math.log(Math.max(0.0001, 8 / (Math.PI * (2 * n - 1))));
    const rawKm = (1 / (2 * Math.PI)) * (ln1 + (Kii / Kh) * ln2);
    if (rawKm <= 0) {
      addIssue(
        "WARNING",
        "Km",
        `Computed mesh factor Km (${rawKm.toFixed(4)}) <= 0: grid D=${D} m, h=${h} m, n=${n.toFixed(1)} fall outside IEEE 80 empirical range; verify with FEM.`
      );
      Km = 0.005;
    } else {
      Km = rawKm;
    }
  }

  const termKs1 = 1 / (2 * h);
  const termKs2 = 1 / (D + h);
  const termKs3 = (1 / D) * Math.max(0, 1 - Math.pow(0.5, Math.max(2, n) - 2));
  let Ks = Math.max(0.001, (1 / Math.PI) * (termKs1 + termKs2 + termKs3));
  if (input.overrideKs !== undefined) {
    Ks = input.overrideKs;
  } else if (input.reproductionMode && !useIeee80Mode) {
    Ks = Math.round(Ks * 1000) / 1000;
  }

  const rodFactor = 1.55 + 1.22 * (Math.max(0, input.Leb) / diag);
  const Lm = Lc + rodFactor * LR;
  const Ls = 0.75 * Lc + 0.85 * LR;

  const Em = (rho * Km * Ki * IG) / Lm;
  const Es = (rho * Ks * Ki * IG) / Ls;

  // --- Side-by-side With Rods vs Without Rods Matrix (Page 10 & 15) ---
  const compRodCount = LR > 0 ? Math.max(1, input.Neb) : recommendedPerimeterRods;
  const compRodLen = LR > 0 ? Math.max(0.5, input.Leb) : 3.0;
  const compLR = compRodCount * compRodLen;

  const noRodCalc = computeKmAndEm(false, 0, 0);
  const withRodCalc = computeKmAndEm(true, compLR, compRodLen);
  const Ls_noRod = 0.75 * Lc;
  const Es_noRod = (rho * Ks * Ki * IG) / Math.max(1, Ls_noRod);
  const Ls_withRod = 0.75 * Lc + 0.85 * compLR;
  const Es_withRod = (rho * Ks * Ki * IG) / Math.max(1, Ls_withRod);
  const Rg_noRod =
    LR === 0 && input.reproductionMode && input.overrideRg !== undefined
      ? input.overrideRg
      : sverakNoRods.rg;
  const Rg_withRod =
    LR > 0 && input.reproductionMode && input.overrideRg !== undefined
      ? input.overrideRg
      : LR > 0
      ? Rg
      : sverakWithRods.rg;

  const withoutRodsSummary: RodScenarioSummary = {
    label: "Without Ground Rods (Grid Only)",
    LT_m: Lc,
    Rg_ohm: Rg_noRod,
    GPR_V: IG * Rg_noRod,
    Kii: noRodCalc.kii,
    Km: noRodCalc.km,
    Lm_m: noRodCalc.lm,
    Em_V: noRodCalc.em,
    Ls_m: Ls_noRod,
    Es_V: Es_noRod,
    touchSafe50: noRodCalc.em <= Etouch50,
    touchSafe70: noRodCalc.em <= Etouch70,
    stepSafe50: Es_noRod <= Estep50,
    stepSafe70: Es_noRod <= Estep70,
  };

  const withRodsSummary: RodScenarioSummary = {
    label: `With ${compRodCount} × ${compRodLen} m Ground Rods`,
    LT_m: Lc + compLR,
    Rg_ohm: Rg_withRod,
    GPR_V: IG * Rg_withRod,
    Kii: withRodCalc.kii,
    Km: withRodCalc.km,
    Lm_m: withRodCalc.lm,
    Em_V: withRodCalc.em,
    Ls_m: Ls_withRod,
    Es_V: Es_withRod,
    touchSafe50: withRodCalc.em <= Etouch50,
    touchSafe70: withRodCalc.em <= Etouch70,
    stepSafe50: Es_withRod <= Estep50,
    stepSafe70: Es_withRod <= Estep70,
  };

  // --- STEP 9: Safety Verdict (driven by active bodyWeight: 50 kg or 70 kg) ---
  const hasFatalErrors = fatalErrors.length > 0;
  const touchSafe50 = !hasFatalErrors && Em <= Etouch50;
  const touchSafe70 = !hasFatalErrors && Em <= Etouch70;
  const stepSafe50 = !hasFatalErrors && Es <= Estep50;
  const stepSafe70 = !hasFatalErrors && Es <= Estep70;
  const overallSafe50 = touchSafe50 && stepSafe50 && isConductorSafe;
  const overallSafe70 = touchSafe70 && stepSafe70 && isConductorSafe;
  const overallSafe = activeBodyWeight === 50 ? overallSafe50 : overallSafe70;

  const touchMargin50 = Etouch50 - Em;
  const touchMargin70 = Etouch70 - Em;
  const stepMargin50 = Estep50 - Es;
  const stepMargin70 = Estep70 - Es;

  const activeTouchSafe = activeBodyWeight === 50 ? touchSafe50 : touchSafe70;
  const activeStepSafe = activeBodyWeight === 50 ? stepSafe50 : stepSafe70;
  const activeTouchLimit = activeBodyWeight === 50 ? Etouch50 : Etouch70;
  const activeStepLimit = activeBodyWeight === 50 ? Estep50 : Estep70;
  const touchMargin = activeBodyWeight === 50 ? touchMargin50 : touchMargin70;
  const stepMargin = activeBodyWeight === 50 ? stepMargin50 : stepMargin70;

  if (!isConductorSafe) {
    reasons.push(
      `Conductor effective area after corrosion (${effectiveArea_mm2.toFixed(1)} mm²) is below required thermal area (${A_req_mm2.toFixed(1)} mm²).`
    );
  }
  if (!activeTouchSafe) {
    reasons.push(
      `Mesh potential Em (${Em.toFixed(1)} V) exceeds tolerable touch voltage Etouch${activeBodyWeight} (${activeTouchLimit.toFixed(1)} V, ${activeBodyWeight} kg) by ${Math.abs(touchMargin).toFixed(1)} V.`
    );
  }
  if (!activeStepSafe) {
    reasons.push(
      `Step potential Es (${Es.toFixed(1)} V) exceeds tolerable step voltage Estep${activeBodyWeight} (${activeStepLimit.toFixed(1)} V, ${activeBodyWeight} kg) by ${Math.abs(stepMargin).toFixed(1)} V.`
    );
  }

  if (input.reproductionMode) {
    activeClauses.add(EARTHMAT_REGISTRY.earthmatExcelReproQuirks);
  }

  // --- Auto-Optimization Suggestions (Step 11) ---
  const recommendations: OptimizationRecommendation[] = [];
  if (!overallSafe && !input.skipOptimization) {
    if (!isConductorSafe) {
      const sizeCatalog = input.approvedConductorSizes ?? DEFAULT_APPROVED_CONDUCTOR_SIZES;
      const keepRatio = Math.max(0.01, 1 - corrPct / 100);
      let condPatch: Partial<EarthmatInput>;
      let condLabel: string;

      if (input.conductorShape === "flat") {
        const sortedFlats = [...sizeCatalog.flat].sort(
          (a, b) => a.width_mm * a.thickness_mm - b.width_mm * b.thickness_mm
        );
        const match = sortedFlats.find((s) => s.width_mm * s.thickness_mm * keepRatio >= A_req_mm2);
        if (match) {
          condPatch = {
            conductorShape: "flat",
            conductorWidth: match.width_mm,
            conductorThickness: match.thickness_mm,
            d_override: undefined,
          };
          condLabel = match.label ?? `${match.width_mm}×${match.thickness_mm} mm Flat Strip (${(match.width_mm * match.thickness_mm).toFixed(0)} mm²)`;
        } else {
          const minGrossArea = Math.ceil((A_req_mm2 / keepRatio) * 10) / 10;
          const tFallback = Math.max(input.conductorThickness || 6, 10);
          const wFallback = Math.ceil(minGrossArea / tFallback);
          condPatch = {
            conductorShape: "flat",
            conductorWidth: wFallback,
            conductorThickness: tFallback,
            d_override: undefined,
          };
          condLabel = `${wFallback}×${tFallback} mm Custom Flat Strip (${(wFallback * tFallback).toFixed(0)} mm²)`;
        }
      } else {
        const sortedRounds = [...sizeCatalog.round].sort((a, b) => a - b);
        const matchDia = sortedRounds.find((dia) => ((Math.PI * dia * dia) / 4) * keepRatio >= A_req_mm2);
        const minDiaReq = Math.ceil(Math.sqrt((4 * (A_req_mm2 / keepRatio)) / Math.PI));
        const chosenDia = matchDia ?? minDiaReq;
        condPatch = {
          conductorShape: "round",
          conductorDiameter: chosenDia,
          d_override: undefined,
        };
        condLabel = `${chosenDia} mm Round Conductor (${(((Math.PI * chosenDia * chosenDia) / 4)).toFixed(1)} mm²)`;
      }

      const condOptInput: EarthmatInput = {
        ...input,
        ...condPatch,
        bodyWeight: activeBodyWeight,
        skipOptimization: true,
        reproductionMode: false,
        overrideRg: undefined,
        overrideKm: undefined,
        overrideKmWithRods: undefined,
        overrideKmWithoutRods: undefined,
        overrideKii: undefined,
      };
      const condOptResult = calculateEarthmat(condOptInput);
      recommendations.push({
        type: "INCREASE_CONDUCTOR",
        description: `Upgrade earthing conductor to ${condLabel} (effective post-corrosion area ${condOptResult.step2.effectiveArea_mm2.toFixed(1)} mm² >= ${A_req_mm2.toFixed(1)} mm²)`,
        parameters: condPatch,
        result: {
          Rg: condOptResult.step5.Rg,
          Em: condOptResult.step8.Em,
          Es: condOptResult.step8.Es,
          bodyWeight: activeBodyWeight,
          effectiveArea_mm2: condOptResult.step2.effectiveArea_mm2,
          touchMargin70: condOptResult.verdict.touchMargin70,
          isSafe70: condOptResult.verdict.overallSafe70,
          touchMarginForWeight: condOptResult.verdict.touchMargin,
          isSafeForWeight: condOptResult.verdict.overallSafe,
        },
      });
    }

    if (!activeTouchSafe || !activeStepSafe) {
      const optLeb = input.Leb > 0 ? input.Leb : 3.0;
      const rodsOptNeb = Math.max(input.Neb ?? 0, recommendedPerimeterRods, 40);
      const rods40Input: EarthmatInput = {
        ...input,
        bodyWeight: activeBodyWeight,
        Neb: rodsOptNeb,
        Leb: optLeb,
        skipOptimization: true,
        reproductionMode: false,
        overrideRg: undefined,
        overrideKm: undefined,
        overrideKmWithRods: undefined,
        overrideKmWithoutRods: undefined,
        overrideKii: undefined,
      };
      const rods40Result = calculateEarthmat(rods40Input);
      recommendations.push({
        type: "ADD_RODS",
        description: `Install ${rods40Input.Neb} ground rods of ${optLeb.toFixed(1)} m length around perimeter`,
        parameters: { Neb: rods40Input.Neb, Leb: optLeb },
        result: {
          Rg: rods40Result.step5.Rg,
          Em: rods40Result.step8.Em,
          Es: rods40Result.step8.Es,
          bodyWeight: activeBodyWeight,
          touchMargin70: rods40Result.verdict.touchMargin70,
          isSafe70: rods40Result.verdict.overallSafe70,
          touchMarginForWeight: rods40Result.verdict.touchMargin,
          isSafeForWeight: rods40Result.verdict.overallSafe,
        },
      });

      const reducedD = Math.min(5.0, D * 0.7);
      const d5Input: EarthmatInput = {
        ...input,
        bodyWeight: activeBodyWeight,
        D: reducedD,
        LcOverride_m: input.LcOverride_m,
        skipOptimization: true,
        reproductionMode: false,
        overrideRg: undefined,
        overrideKm: undefined,
        overrideKmWithRods: undefined,
        overrideKmWithoutRods: undefined,
        overrideKii: undefined,
      };
      const d5Result = calculateEarthmat(d5Input);
      recommendations.push({
        type: "REDUCE_SPACING",
        description: `Reduce grid mesh spacing from ${input.D} m to ${reducedD.toFixed(1)} m`,
        parameters: {
          D: reducedD,
          ...(input.LcOverride_m !== undefined ? { LcOverride_m: input.LcOverride_m } : {}),
        },
        result: {
          Rg: d5Result.step5.Rg,
          Em: d5Result.step8.Em,
          Es: d5Result.step8.Es,
          bodyWeight: activeBodyWeight,
          touchMargin70: d5Result.verdict.touchMargin70,
          isSafe70: d5Result.verdict.overallSafe70,
          touchMarginForWeight: d5Result.verdict.touchMargin,
          isSafeForWeight: d5Result.verdict.overallSafe,
        },
      });

      const combinedNeb = Math.max(input.Neb ?? 0, recommendedPerimeterRods, 20);
      const combinedInput: EarthmatInput = {
        ...input,
        bodyWeight: activeBodyWeight,
        D: reducedD,
        LcOverride_m: input.LcOverride_m,
        Neb: combinedNeb,
        Leb: optLeb,
        skipOptimization: true,
        reproductionMode: false,
        overrideRg: undefined,
        overrideKm: undefined,
        overrideKmWithRods: undefined,
        overrideKmWithoutRods: undefined,
        overrideKii: undefined,
      };
      const combinedResult = calculateEarthmat(combinedInput);
      recommendations.push({
        type: "COMBINED",
        description: `Combined optimization: D = ${reducedD.toFixed(1)} m mesh spacing + ${combinedNeb} ground rods of ${optLeb.toFixed(1)} m`,
        parameters: {
          D: reducedD,
          ...(input.LcOverride_m !== undefined ? { LcOverride_m: input.LcOverride_m } : {}),
          Neb: combinedNeb,
          Leb: optLeb,
        },
        result: {
          Rg: combinedResult.step5.Rg,
          Em: combinedResult.step8.Em,
          Es: combinedResult.step8.Es,
          bodyWeight: activeBodyWeight,
          touchMargin70: combinedResult.verdict.touchMargin70,
          isSafe70: combinedResult.verdict.overallSafe70,
          touchMarginForWeight: combinedResult.verdict.touchMargin,
          isSafeForWeight: combinedResult.verdict.overallSafe,
        },
      });
    }
  }

  // --- Verification Trace Rows ---
  const traceRows: EarthmatTraceRow[] = [
    {
      key: step1Fault?.lvTransferApplicable
        ? "fault_lv"
        : input.faultSource?.faultMode === "sequence_llg"
        ? "fault_llg"
        : "fault_lg",
      name: step1Fault?.lvTransferApplicable
        ? "LV Transferred SLG Fault Current (3I0)"
        : input.faultSource?.faultMode === "sequence_llg"
        ? "DLG Zero-Sequence Fault Current (3I0)"
        : "SLG Sequence Fault Current (3I0)",
      symbol: step1Fault?.lvTransferApplicable
        ? "I_f(LV)"
        : input.faultSource?.faultMode === "sequence_llg"
        ? "I_f(L-L-G)"
        : "I_f(L-G)",
      value: step1Fault
        ? Number(
            (step1Fault.lvTransferApplicable && step1Fault.If_lv_A !== null
              ? step1Fault.If_lv_A
              : input.faultSource?.faultMode === "sequence_llg"
              ? step1Fault.If_llg_A
              : step1Fault.If_lg_A
            ).toFixed(2)
          )
        : null,
      applicable: Boolean(step1Fault),
      unit: "A",
      clauseRef: step1Fault?.lvTransferApplicable
        ? EARTHMAT_REGISTRY.earthmatHvLvImpedanceTransfer
        : input.faultSource?.faultMode === "sequence_llg"
        ? EARTHMAT_REGISTRY.earthmatFaultCurrentLlg
        : EARTHMAT_REGISTRY.earthmatFaultCurrentLg,
      verification:
        EARTHMAT_CLAUSE_META[
          step1Fault?.lvTransferApplicable
            ? EARTHMAT_REGISTRY.earthmatHvLvImpedanceTransfer
            : input.faultSource?.faultMode === "sequence_llg"
            ? EARTHMAT_REGISTRY.earthmatFaultCurrentLlg
            : EARTHMAT_REGISTRY.earthmatFaultCurrentLg
        ].verification,
    },
    {
      key: "sizing_req",
      name: "Required Conductor Cross-Section",
      symbol: "A_req",
      value: Number(A_req_mm2.toFixed(2)),
      applicable: true,
      unit: "mm²",
      clauseRef: EARTHMAT_REGISTRY.earthmatConductorSizingKcmil,
      verification: EARTHMAT_CLAUSE_META[EARTHMAT_REGISTRY.earthmatConductorSizingKcmil].verification,
    },
    {
      key: "surface_cs",
      name: "Surface Layer Derating Factor",
      symbol: "C_s",
      value: Number(Cs.toFixed(4)),
      applicable: true,
      unit: "",
      clauseRef: EARTHMAT_REGISTRY.earthmatReflectionCs,
      verification: EARTHMAT_CLAUSE_META[EARTHMAT_REGISTRY.earthmatReflectionCs].verification,
    },
    {
      key: `etouch${activeBodyWeight}`,
      name: `Tolerable Touch Voltage (${activeBodyWeight} kg criteria)`,
      symbol: `E_touch${activeBodyWeight}`,
      value: Number(activeTouchLimit.toFixed(2)),
      applicable: true,
      unit: "V",
      clauseRef: EARTHMAT_REGISTRY.earthmatTolerableStepTouch,
      verification: EARTHMAT_CLAUSE_META[EARTHMAT_REGISTRY.earthmatTolerableStepTouch].verification,
    },
    {
      key: "sverak_rg",
      name: "Substation Grid Resistance (Sverak)",
      symbol: "R_g",
      value: Number(Rg.toFixed(4)),
      applicable: true,
      unit: "Ω",
      clauseRef: EARTHMAT_REGISTRY.earthmatSverakRg,
      verification: EARTHMAT_CLAUSE_META[EARTHMAT_REGISTRY.earthmatSverakRg].verification,
    },
    {
      key: "df_factor",
      name: "DC Offset Decrement Factor",
      symbol: "D_f",
      value: Number(Df.toFixed(4)),
      applicable: true,
      unit: "",
      clauseRef:
        dfFormulaUsed === "LEGACY_1TF"
          ? EARTHMAT_REGISTRY.earthmatDecrementLegacy
          : EARTHMAT_REGISTRY.earthmatDecrementFactor,
      verification:
        dfFormulaUsed === "LEGACY_1TF"
          ? "APPROXIMATE"
          : EARTHMAT_CLAUSE_META[EARTHMAT_REGISTRY.earthmatDecrementFactor].verification,
    },
    {
      key: "mesh_em",
      name: "Attainable Mesh Voltage",
      symbol: "E_m",
      value: Number(Em.toFixed(2)),
      applicable: true,
      unit: "V",
      clauseRef:
        input.reproductionMode && (input.overrideKm !== undefined || input.overrideKmWithRods !== undefined)
          ? EARTHMAT_REGISTRY.earthmatExcelReproQuirks
          : EARTHMAT_REGISTRY.earthmatGeometricFactors,
      verification:
        input.reproductionMode && (input.overrideKm !== undefined || input.overrideKmWithRods !== undefined)
          ? "APPROXIMATE"
          : EARTHMAT_CLAUSE_META[EARTHMAT_REGISTRY.earthmatGeometricFactors].verification,
    },
    {
      key: "step_es",
      name: "Attainable Step Voltage",
      symbol: "E_s",
      value: Number(Es.toFixed(2)),
      applicable: true,
      unit: "V",
      clauseRef: EARTHMAT_REGISTRY.earthmatStepVoltageEs,
      verification: EARTHMAT_CLAUSE_META[EARTHMAT_REGISTRY.earthmatStepVoltageEs].verification,
    },
    ...(isJointLimitUnverified
      ? [
          {
            key: "joint_tm",
            name: `Joint Limiting Temperature (${jointSpec.label})`,
            symbol: "T_m(joint)",
            value: effectiveTm_C,
            applicable: true,
            unit: "°C",
            clauseRef: "IEEE80_JOINT_LIMIT_RECALLED_UNVERIFIED" as const,
            verification: "UNVERIFIED_CANDIDATE" as const,
          },
        ]
      : []),
  ];

  const activeList = Array.from(activeClauses);
  const verificationTags = activeList.map((id) => EARTHMAT_CLAUSE_META[id].verification);
  if (isJointLimitUnverified) {
    verificationTags.push("UNVERIFIED_CANDIDATE");
  }
  const worstCaseVerification = deriveWorstCaseVerification(verificationTags);

  return {
    inputs: input,
    material: mat,
    step1Fault,
    step2: {
      K0,
      TCAP,
      Kf_used: mat.Kf ?? 7.0,
      sizingCurrent_kA: effectiveIF,
      kcmilToMm2Factor_used: kcmilFactor,
      effectiveTm_C,
      jointTypeUsed,
      isJointLimitUnverified,
      Akcmil,
      A_req_mm2,
      A_req_mm2_si,
      A_selected_mm2: A_selected_raw,
      d_calc_mm,
      d_selected_mm,
      isConductorSafe,
      corrosionAreaLoss_mm2,
      effectiveArea_mm2,
      materialTableUsed: useIeee80Mode ? "IEEE80_2000" : "LEGACY_COMPAT",
      valueEngineering: valueEngineeringResult,
    },
    step3: {
      reflectionK,
      Cs,
      effectiveRhoS_ohm_m: rho_s,
      Etouch50,
      Estep50,
      Etouch70,
      Estep70,
    },
    step4: {
      nA,
      nB,
      Lc,
      LR,
      LT,
      Lp,
      Dm,
      A_area,
      isIrregularArea,
      recommendedPerimeterRods,
    },
    step5: {
      Rg,
      Rg_theoretical: sverakActive.rg,
      term1_invLT: sverakActive.term1_invLT,
      term2_denom: sverakActive.term2_denom,
      term2_inner: sverakActive.term2_inner,
      term2: sverakActive.term2,
      isBelowTarget,
    },
    step6: {
      Df,
      dfFormulaUsed,
      tau_s,
      effectiveXR_used: effectiveXR,
      Cp_used: Cp,
      Ig,
      IG,
      baseCurrentUsed_A,
    },
    step7: {
      GPR,
      isGprBelowEtouch50,
      isGprBelowEtouch70,
    },
    step8: {
      na,
      nb,
      nc,
      nd,
      n,
      Ki,
      Kh,
      Kii,
      Km,
      Ks,
      d_m,
      Lm,
      Ls,
      Em,
      Es,
    },
    rodComparison: {
      withoutRods: withoutRodsSummary,
      withRods: withRodsSummary,
    },
    verdict: {
      bodyWeight: activeBodyWeight,
      conductorSafe: isConductorSafe,
      touchSafe50,
      touchSafe70,
      stepSafe50,
      stepSafe70,
      overallSafe50,
      overallSafe70,
      overallSafe,
      touchMargin50,
      touchMargin70,
      stepMargin50,
      stepMargin70,
      touchMargin,
      stepMargin,
      hasFatalErrors,
      fatalErrors,
      validationIssues,
      summaryStatus: hasFatalErrors ? "INVALID" : overallSafe ? "SAFE" : "NOT_SAFE",
      reasons,
      warnings,
    },
    recommendations,
    activeClauses: activeList,
    traceRows,
    worstCaseVerification,
  };
}
