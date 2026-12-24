// ============================================================================
// GridIntel — Air Core Reactor Magnetic Clearances, Electrical Connection &
// Support Grounding Engine
//
// Primary Reference:
//   David Caverly, Klaus Pointner, Ross Presta, Peter Griebler, Helmut Reisinger,
//   Otto Haslehner (Trench Limited) — "Air Core Reactors: Magnetic Clearances,
//   Electrical Connection, and Grounding of their Supports"
//   + IEEE C57.16-2011 Table 5 / IEC 60076-6:2007 Table 1
//   + CEA Schedule-2 Electrical Clearances
//
// Zero UI imports. Pure, deterministic calculations with dual-mode support
// (`physics` vs `reproduction`) and numerical validity guards.
// ============================================================================

import { getClearanceSpec, type ClearanceSpec } from "./ceaClearances";
import {
  REACTOR_CLEARANCES_REGISTRY,
  REACTOR_CLEARANCES_CLAUSE_META,
  type ReactorClearancesClauseId,
} from "./registries/reactorClearancesRegistry";
import {
  deriveWorstCaseVerification,
  type VerificationTag,
} from "./types/verification";

const MU0 = 4 * Math.PI * 1e-7; // H/m
const KCMIL_TO_MM2 = 0.506707;  // exact 1000 * pi/4 * (0.0254)^2

export type ReactorCalcMode = "physics" | "reproduction";
export type ReactorType = "shunt" | "series_current_limiting" | "filter" | "dc_smoothing";
export type TerminalPlating = "bare" | "tin" | "nickel_or_silver";
export type PlateMaterialKey = "AL_100C" | "AL_ALLOY_20C" | "COPPER_100C" | "SS_304_NONMAG" | "CARBON_STEEL";
export type LeadRoutingType = "radial_axial_stack" | "tangential_loop" | "opposite_sides";
export type SupportGroundingType = "single_point_star" | "daisy_chain_open" | "closed_ring";
export type RebarMitigationType = "mc2_clearance" | "rubber_hose_isolated" | "fiberglass_mesh" | "al_shield_plate" | "unmitigated_steel_grid";
export type FenceMitigationType = "non_metallic" | "sectionalized_5_15m_isolated" | "continuous_grounded_loop";

export interface PlateMaterialSpec {
  key: PlateMaterialKey;
  label: string;
  conductivity_MS_m: number; // MS/m (10^6 S/m)
  muRelative: number;
  isFerromagnetic: boolean;
}

export const REACTOR_PLATE_MATERIALS: Record<PlateMaterialKey, PlateMaterialSpec> = {
  AL_100C:       { key: "AL_100C",       label: "Aluminum @ 100°C (Paper Sec. I.1)",     conductivity_MS_m: 23.1, muRelative: 1,   isFerromagnetic: false },
  AL_ALLOY_20C:  { key: "AL_ALLOY_20C",  label: "Aluminum Alloy 6061/6063 (~28 MS/m)",   conductivity_MS_m: 28.0, muRelative: 1,   isFerromagnetic: false },
  COPPER_100C:   { key: "COPPER_100C",   label: "Copper @ 100°C",                        conductivity_MS_m: 44.0, muRelative: 1,   isFerromagnetic: false },
  SS_304_NONMAG: { key: "SS_304_NONMAG", label: "Austenitic Stainless Steel (Non-Mag)",  conductivity_MS_m: 1.39, muRelative: 1,   isFerromagnetic: false },
  CARBON_STEEL:  { key: "CARBON_STEEL",  label: "Carbon Steel (Ferromagnetic Warning)",  conductivity_MS_m: 7.0,  muRelative: 200, isFerromagnetic: true },
};

export const TERMINAL_TEMP_LIMITS_C: Record<
  TerminalPlating,
  { label: string; maxTemp_C: number; maxRise_C: number }
> = {
  bare:             { label: "Bare Cu / Cu-Alloy / Al-Alloy (in air)", maxTemp_C: 90,  maxRise_C: 50 },
  tin:              { label: "Tin-coated (in air)",                    maxTemp_C: 105, maxRise_C: 65 },
  nickel_or_silver: { label: "Nickel- or Silver-coated (in air)",      maxTemp_C: 115, maxRise_C: 75 },
};

export interface ReactorClearanceInput {
  calculationMode: ReactorCalcMode;
  reactorType: ReactorType;
  nominalVoltageKv: number;
  frequency_Hz: 50 | 60;
  ratedCurrent_A: number;
  inductance_mH: number;
  turns_n: number;
  outerDiameter_m: number;     // OD
  innerDiameter_m: number;     // ID
  windingLength_m: number;     // Lw

  // Stray magnetic field query point (Eq. 2–4)
  fieldCheckSurfaceDistance_m: number; // distance from outer winding surface
  fieldAngleTheta_deg: number;         // 0 = lateral mid-plane, 90 = vertical axis

  // Actual site clearances (from outer winding surface, except base elevation)
  actualRadialNonLoop_m: number;
  actualRadialLoop_m: number;
  actualVerticalBelow_m: number;
  actualVerticalAbove_m: number;
  isFenced: boolean;
  baseInsulatorBottomHeight_m: number; // >= 2.60 m if unfenced

  // Eddy current & skin depth plate check (Eq. 5–6)
  plateMaterial: PlateMaterialKey;
  plateThickness_mm: number;           // d (mm)
  plateHeight_mm: number;              // h (mm)
  eddyFieldPeak_mT: number;            // B_peak (mT)

  // Closed loop & case study parameters (Eq. 7–10)
  loopRadialField_mT_rms: number;      // e.g. 30.5 mT_rms
  loopLength_m: number;                // e.g. 1.5 m
  loopCableSpacing_m: number;          // e.g. 0.10 m
  loopCableOD_mm: number;              // e.g. 41.1 mm
  loopCableDcRes_mOhm_km: number;      // e.g. 28.9 mOhm/km

  // Terminal, connector & heat-sink (Last 10 ft)
  ambientTemp_C: number;
  terminalPlating: TerminalPlating;
  connectorFlagThickness_mm: number;   // <= 12 mm recommended
  connectorVerticalInPlane: boolean;   // true = vertical/in-plane
  jointOffsetFromWinding_mm: number;   // >= 200 mm (8 in) recommended
  leadRouting: LeadRoutingType;
  connectionMedium: "cable" | "busbar";
  providedCableTotal_MCM: number;
  providedBusbarArea_mm2: number;

  // Support & grounding compliance checklist
  supportGrounding: SupportGroundingType;
  rebarMitigation: RebarMitigationType;
  fenceMitigation: FenceMitigationType;
  fenceGroundInterval_m: number;       // 5–15 m typical
}

export interface ReactorStrayFieldResult {
  meanDiameter_m: number;
  radialBuild_T_m: number;
  LwOverD: number;
  r_center_m: number;
  rOverD: number;
  isFarFieldValid: boolean;
  dipoleValidityStatus: "FAR_FIELD_VALID" | "NEAR_FIELD_APPROXIMATION";
  f_theta: number;
  B_rms_mT: number;
  B_peak_mT: number;
  B_at_MC1_mT: number;
  B_at_MC2_mT: number;
}

export interface ReactorEddyLossResult {
  conductivity_MS_m: number;
  muRelative: number;
  isFerromagnetic: boolean;
  skinDepth_mm: number;
  gamma: number;
  isThinPlateValid: boolean;
  specificEddyLoss_W_m: number;
}

export interface ReactorLoopCurrentResult {
  loopArea_m2: number;
  inducedEmf_V_rms: number;
  R_loop_ohm: number;
  L_loop_uH: number;
  X_loop_ohm: number;
  Z_loop_ohm: number;
  analyticalLoopCurrent_A_rms: number;
  effectiveCurrentForSelectedRouting_A_rms: number;
  mechanicalVibrationFreq_Hz: number;
  mockupTangentialBenchmark_A_rms: number | null;
  mockupRadialBenchmark_A_rms: number | null;
}

export interface ReactorClearanceCheckResult {
  ceaSpec: ClearanceSpec;
  electricalPg_m: number;
  electricalPp_m: number;
  ventilation_1_5T_m: number;
  MC1_m: number;
  MC2_m: number;
  unfencedMinBaseHeight_m: number;
  governingRadialNonLoop_m: number;
  governingRadialLoop_m: number;
  governingVerticalBelow_m: number;
  governingDriver: "ELECTRICAL" | "MC2_MAGNETIC" | "VENTILATION";
  radialNonLoopOk: boolean;
  radialLoopOk: boolean;
  verticalBelowOk: boolean;
  verticalAboveOk: boolean;
  personnelElevationOk: boolean;
}

export interface ReactorConnectionAuditResult {
  terminalMaxTemp_C: number;
  terminalMaxRise_C: number;
  effectiveAllowableRise_C: number;
  requiredCable_MCM: number;
  requiredCable_mm2: number;
  requiredBusbar_in2: number;
  requiredBusbar_mm2: number;
  isAmpacityHeatSinkOk: boolean;
  isFlagThicknessOk: boolean;
  isJointOffsetOk: boolean;
  isOrientationOk: boolean;
  isLeadRoutingOk: boolean;
  estimatedFlagOptimalThickness_mm: number;
}

export interface ReactorGroundingAuditResult {
  isSupportGroundingOk: boolean;
  isRebarMitigationOk: boolean;
  isFenceMitigationOk: boolean;
  overallChecklistPass: boolean;
}

export interface ReactorTraceRow {
  key: string;
  name: string;
  symbol: string;
  value: number | null;
  applicable: boolean;
  unit: string;
  clauseRef: ReactorClearancesClauseId;
  verification: VerificationTag;
}

export interface ReactorClearanceResult {
  inputs: ReactorClearanceInput;
  reactance_ohm: number;
  reactivePower_Mvar_singlePhase: number;
  strayField: ReactorStrayFieldResult;
  eddyLoss: ReactorEddyLossResult;
  loopCurrent: ReactorLoopCurrentResult;
  clearances: ReactorClearanceCheckResult;
  connection: ReactorConnectionAuditResult;
  grounding: ReactorGroundingAuditResult;
  overallStatus: "PASS" | "WARNING" | "FAIL";
  traceRows: ReactorTraceRow[];
  activeClauses: ReactorClearancesClauseId[];
  worstCaseVerification: VerificationTag;
  warnings: string[];
}

export interface ReactorFieldSweepPoint {
  surfaceDistance_m: number;
  centerRadius_m: number;
  B_rms_mT: number;
  isFarFieldValid: boolean;
}

export interface FlagThicknessLossPoint {
  thickness_mm: number;
  i2rLoss_W: number;
  eddyLoss_W: number;
  totalLoss_W: number;
}

// ============================================================================
// PRESETS
// ============================================================================

export function getPresetReactorEddyBenchmark(mode: ReactorCalcMode = "physics"): ReactorClearanceInput {
  return {
    calculationMode: mode,
    reactorType: "shunt",
    nominalVoltageKv: 132,
    frequency_Hz: 50,
    ratedCurrent_A: 418,
    inductance_mH: 303,
    turns_n: 450,
    outerDiameter_m: 2.76,
    innerDiameter_m: 2.36,
    windingLength_m: 2.70,
    fieldCheckSurfaceDistance_m: 7.0, // > 3*D (7.68 m center -> r > 3D valid)
    fieldAngleTheta_deg: 0,
    actualRadialNonLoop_m: 1.5,
    actualRadialLoop_m: 3.0,
    actualVerticalBelow_m: 2.8,
    actualVerticalAbove_m: 2.8,
    isFenced: true,
    baseInsulatorBottomHeight_m: 2.6,
    plateMaterial: "AL_100C",
    plateThickness_mm: 10,
    plateHeight_mm: 100,
    eddyFieldPeak_mT: 100, // Page 5 worked example -> 95 W/m
    loopRadialField_mT_rms: 30.5,
    loopLength_m: 1.5,
    loopCableSpacing_m: 0.10,
    loopCableOD_mm: 41.1,
    loopCableDcRes_mOhm_km: 28.9,
    ambientTemp_C: 40,
    terminalPlating: "bare",
    connectorFlagThickness_mm: 12,
    connectorVerticalInPlane: true,
    jointOffsetFromWinding_mm: 200,
    leadRouting: "radial_axial_stack",
    connectionMedium: "cable",
    providedCableTotal_MCM: 1000,
    providedBusbarArea_mm2: 1600,
    supportGrounding: "single_point_star",
    rebarMitigation: "mc2_clearance",
    fenceMitigation: "sectionalized_5_15m_isolated",
    fenceGroundInterval_m: 10,
  };
}

export function getPresetReactorTcrCaseStudy(mode: ReactorCalcMode = "physics"): ReactorClearanceInput {
  return {
    calculationMode: mode,
    reactorType: "shunt",
    nominalVoltageKv: 220,
    frequency_Hz: 60,
    ratedCurrent_A: 3283,
    inductance_mH: 21.1, // 7.955 ohm at 60 Hz
    turns_n: 58.5,
    outerDiameter_m: 3.275,
    innerDiameter_m: 2.305,
    windingLength_m: 1.20,
    fieldCheckSurfaceDistance_m: 1.6375, // MC1 check (0.5*OD -> triggers NEAR_FIELD_APPROXIMATION!)
    fieldAngleTheta_deg: 0,
    actualRadialNonLoop_m: 1.8,
    actualRadialLoop_m: 3.4,
    actualVerticalBelow_m: 3.5,
    actualVerticalAbove_m: 3.5,
    isFenced: false,
    baseInsulatorBottomHeight_m: 2.75,
    plateMaterial: "AL_ALLOY_20C",
    plateThickness_mm: 12,
    plateHeight_mm: 160,
    eddyFieldPeak_mT: 60,
    loopRadialField_mT_rms: 30.5,
    loopLength_m: 1.5,
    loopCableSpacing_m: 0.10,
    loopCableOD_mm: 41.1,
    loopCableDcRes_mOhm_km: 28.9,
    ambientTemp_C: 40,
    terminalPlating: "bare",
    connectorFlagThickness_mm: 12,
    connectorVerticalInPlane: true,
    jointOffsetFromWinding_mm: 200,
    leadRouting: "tangential_loop", // intentionally highlights the TCR case-study fault!
    connectionMedium: "cable",
    providedCableTotal_MCM: 5920, // 3 x 1000 mm2 ~ 5920 MCM (note 2*3283 = 6566 MCM!)
    providedBusbarArea_mm2: 4500,
    supportGrounding: "daisy_chain_open",
    rebarMitigation: "rubber_hose_isolated",
    fenceMitigation: "non_metallic",
    fenceGroundInterval_m: 10,
  };
}

export function getDefaultReactorInput(
  preset: "400kv_shunt" | "tcr_case_study" | "eddy_benchmark" = "400kv_shunt"
): ReactorClearanceInput {
  if (preset === "tcr_case_study") return getPresetReactorTcrCaseStudy("physics");
  if (preset === "eddy_benchmark") return getPresetReactorEddyBenchmark("physics");
  return {
    ...getPresetReactorEddyBenchmark("physics"),
    reactorType: "shunt",
    nominalVoltageKv: 400,
    frequency_Hz: 50,
    ratedCurrent_A: 2000,
    inductance_mH: 150,
    turns_n: 320,
    outerDiameter_m: 3.10,
    innerDiameter_m: 2.30,
    windingLength_m: 2.80,
    fieldCheckSurfaceDistance_m: 8.5,
    actualRadialNonLoop_m: 3.8,
    actualRadialLoop_m: 4.2,
    actualVerticalBelow_m: 3.3,
    actualVerticalAbove_m: 3.3,
    isFenced: true,
    baseInsulatorBottomHeight_m: 2.75,
    providedCableTotal_MCM: 4000,
    providedBusbarArea_mm2: 2600,
  };
}

// ============================================================================
// MAIN CALCULATION ENGINE
// ============================================================================

export function computeReactorClearances(
  input: ReactorClearanceInput
): ReactorClearanceResult {
  const warnings: string[] = [];
  const activeClauses = new Set<ReactorClearancesClauseId>([
    REACTOR_CLEARANCES_REGISTRY.reactorFarFieldDipole,
    REACTOR_CLEARANCES_REGISTRY.reactorSkinDepth,
    REACTOR_CLEARANCES_REGISTRY.reactorEddyLossThinPlate,
    REACTOR_CLEARANCES_REGISTRY.reactorFaradayLoopEmf,
    REACTOR_CLEARANCES_REGISTRY.reactorLorentzVirtualWork,
    REACTOR_CLEARANCES_REGISTRY.reactorMagneticMc1Mc2,
    REACTOR_CLEARANCES_REGISTRY.reactorVentilationClearance,
    REACTOR_CLEARANCES_REGISTRY.reactorUnfencedElevation,
    REACTOR_CLEARANCES_REGISTRY.reactorTerminalTempIeeeC5716,
    REACTOR_CLEARANCES_REGISTRY.reactorHeatSinkAmpacity,
    REACTOR_CLEARANCES_REGISTRY.reactorSupportGrounding,
    REACTOR_CLEARANCES_REGISTRY.reactorFenceSectionalizing,
  ]);

  const omega = 2 * Math.PI * input.frequency_Hz;
  const ratedCurrent_A = Math.max(0, input.ratedCurrent_A);
  const turns_n = Math.max(0, input.turns_n);
  const inductance_mH = Math.max(0, input.inductance_mH);
  const OD = Math.max(0.2, input.outerDiameter_m);
  const ID = Math.max(0.05, Math.min(OD - 0.02, input.innerDiameter_m));
  const meanDiameter_m = (OD + ID) / 2;
  const radialBuild_T_m = (OD - ID) / 2;
  const Lw = Math.max(0.2, input.windingLength_m);

  // Electrical basics
  const L_H = inductance_mH / 1000;
  const reactance_ohm = omega * L_H;
  const reactivePower_Mvar_singlePhase =
    (ratedCurrent_A * ratedCurrent_A * reactance_ohm) / 1e6;

  // --- 1. Stray Magnetic Field (Eq. 2–4) with Far-Field Validity Guard ---
  const r_center_m = Math.max(0.1, OD / 2 + Math.max(0, input.fieldCheckSurfaceDistance_m));
  const LwOverD = Lw / meanDiameter_m;
  const rOverD = r_center_m / meanDiameter_m;
  const isFarFieldValid = Lw < 3 * meanDiameter_m && r_center_m > 3 * meanDiameter_m;
  const dipoleValidityStatus: ReactorStrayFieldResult["dipoleValidityStatus"] =
    isFarFieldValid ? "FAR_FIELD_VALID" : "NEAR_FIELD_APPROXIMATION";

  if (!isFarFieldValid) {
    activeClauses.add(REACTOR_CLEARANCES_REGISTRY.reactorNearFieldGuard);
    warnings.push(
      `Near-Field Approximation Warning: Dipole Eq. (2)–(4) strictly requires Lw < 3D (ratio=${LwOverD.toFixed(2)}) and r > 3D (ratio=${rOverD.toFixed(2)}). Use manufacturer FEM for exact near-coil B-field.`
    );
  }

  const thetaRad = (input.fieldAngleTheta_deg * Math.PI) / 180;
  const f_theta = Math.sqrt(
    Math.pow(Math.sin(thetaRad), 2) + Math.pow(Math.cos(thetaRad), 2) / 4
  );
  const calcDipoleB_mT = (r_m: number, fDir: number) =>
    ((MU0 * turns_n * ratedCurrent_A * meanDiameter_m * meanDiameter_m) /
      (8 * Math.pow(Math.max(0.1, r_m), 3))) *
    fDir *
    1000;

  const B_rms_mT = calcDipoleB_mT(r_center_m, f_theta);
  const B_peak_mT = B_rms_mT * Math.SQRT2;
  const MC1_m = 0.5 * OD;
  const MC2_m = 1.0 * OD;
  const B_at_MC1_mT = calcDipoleB_mT(OD / 2 + MC1_m, 0.5);
  const B_at_MC2_mT = calcDipoleB_mT(OD / 2 + MC2_m, 0.5);

  // --- 2. Skin Depth & Specific Eddy Losses (Eq. 5–6) ---
  const mat = REACTOR_PLATE_MATERIALS[input.plateMaterial];
  const kappa_S_m = mat.conductivity_MS_m * 1e6;
  const mu_H_m = MU0 * mat.muRelative;
  const skinDepth_m = Math.sqrt(2 / (omega * kappa_S_m * mu_H_m));
  const skinDepth_mm = skinDepth_m * 1000;
  const d_m = Math.max(0.0005, input.plateThickness_mm / 1000);
  const h_m = Math.max(0.001, input.plateHeight_mm / 1000);
  const gamma = d_m / skinDepth_m;
  const isThinPlateValid = !mat.isFerromagnetic && input.plateThickness_mm < skinDepth_mm;

  if (mat.isFerromagnetic) {
    warnings.push(
      `${mat.label} is ferromagnetic (μr=${mat.muRelative}): thin-plate Eq. (6) excludes hysteresis losses and reduced skin depth causes large errors.`
    );
  } else if (input.plateThickness_mm >= skinDepth_mm) {
    warnings.push(
      `Plate thickness (${input.plateThickness_mm} mm) >= skin depth δ (${skinDepth_mm.toFixed(1)} mm): thin-plate Eq. (6) over-predicts eddy loss.`
    );
  }

  const B_eddy_T = Math.max(0, input.eddyFieldPeak_mT) / 1000;
  const specificEddyLoss_W_m =
    (B_eddy_T * B_eddy_T * Math.pow(gamma, 3) * h_m) /
    (6 * MU0 * MU0 * kappa_S_m * skinDepth_m);

  // --- 3. Closed-Loop Induced Current & Forces (Eq. 7–10, 19–20) ---
  const effLoopLength_m = Math.max(0.05, input.loopLength_m);
  const effLoopSpacing_m = Math.max(0.005, input.loopCableSpacing_m);
  const loopArea_m2 = Math.max(0.001, effLoopLength_m * effLoopSpacing_m);
  const B_loop_T_rms = Math.max(0, input.loopRadialField_mT_rms) / 1000;
  const inducedEmf_V_rms = omega * B_loop_T_rms * loopArea_m2;

  const r_cable_m = Math.max(0.001, (Math.max(1, input.loopCableOD_mm) / 1000) / 2);
  const s_loop_m = Math.max(r_cable_m * 1.1, effLoopSpacing_m);
  const totalConductorLength_m = 2 * effLoopLength_m;
  const R_loop_ohm = (Math.max(0.01, input.loopCableDcRes_mOhm_km) / 1e6) * totalConductorLength_m;
  const L_loop_H = (MU0 / Math.PI) * Math.log(s_loop_m / r_cable_m) * effLoopLength_m;
  const L_loop_uH = L_loop_H * 1e6;
  const X_loop_ohm = omega * L_loop_H;
  const Z_loop_ohm = Math.hypot(R_loop_ohm, X_loop_ohm);
  const analyticalLoopCurrent_A_rms = inducedEmf_V_rms / Math.max(1e-7, Z_loop_ohm);
  activeClauses.add(REACTOR_CLEARANCES_REGISTRY.reactorLoopInductanceModel);

  const isTcrBenchmarkCase =
    Math.abs(input.loopRadialField_mT_rms - 30.5) < 0.2 &&
    input.frequency_Hz === 60 &&
    Math.abs(input.loopLength_m - 1.5) < 0.05;

  const mockupTangentialBenchmark_A_rms =
    input.calculationMode === "reproduction" && isTcrBenchmarkCase ? 4523 : null;
  const mockupRadialBenchmark_A_rms =
    input.calculationMode === "reproduction" && isTcrBenchmarkCase ? 23.5 : null;

  let effectiveCurrentForSelectedRouting_A_rms: number;
  if (input.leadRouting === "tangential_loop") {
    effectiveCurrentForSelectedRouting_A_rms =
      mockupTangentialBenchmark_A_rms ?? analyticalLoopCurrent_A_rms;
    warnings.push(
      `Tangential closed-loop cable routing links radial fringing flux (${effectiveCurrentForSelectedRouting_A_rms.toFixed(0)} A_rms induced loop current). Re-route leads radially & stack axially.`
    );
  } else if (input.leadRouting === "opposite_sides") {
    effectiveCurrentForSelectedRouting_A_rms = analyticalLoopCurrent_A_rms * 0.25;
    warnings.push(
      "Opposite-sides lead bolting creates a partial flux-linking loop (~25% higher terminal temperature rise in benchmark measurements). Stack leads on one face axially."
    );
  } else {
    // Radial routing reduces perpendicular flux linkage by ~99% (only minor axial misalignment loop remains)
    effectiveCurrentForSelectedRouting_A_rms =
      mockupRadialBenchmark_A_rms ?? analyticalLoopCurrent_A_rms * 0.008;
  }

  const mechanicalVibrationFreq_Hz = 2 * input.frequency_Hz;

  // --- 4. Clearances & Governing Comparison ---
  const { spec: ceaSpec } = getClearanceSpec(input.nominalVoltageKv);
  const electricalPg_m = ceaSpec.phaseToEarth.conductorStructure;
  const electricalPp_m = ceaSpec.phaseToPhase.conductorConductor;
  const ventilation_1_5T_m = 1.5 * radialBuild_T_m;
  const unfencedMinBaseHeight_m = 2.60; // 8'6" (2600 mm)

  const governingRadialNonLoop_m = Math.max(electricalPg_m, MC1_m);
  const governingRadialLoop_m = Math.max(electricalPg_m, MC2_m);
  const governingVerticalBelow_m = Math.max(ventilation_1_5T_m, MC2_m);

  let governingDriver: ReactorClearanceCheckResult["governingDriver"] = "MC2_MAGNETIC";
  if (electricalPg_m >= MC2_m && electricalPg_m >= ventilation_1_5T_m) {
    governingDriver = "ELECTRICAL";
  } else if (ventilation_1_5T_m > MC2_m) {
    governingDriver = "VENTILATION";
  }

  const radialNonLoopOk = input.actualRadialNonLoop_m >= governingRadialNonLoop_m;
  const radialLoopOk = input.actualRadialLoop_m >= governingRadialLoop_m;
  const verticalBelowOk = input.actualVerticalBelow_m >= governingVerticalBelow_m;
  const verticalAboveOk = input.actualVerticalAbove_m >= MC2_m;
  const personnelElevationOk =
    input.isFenced || input.baseInsulatorBottomHeight_m >= unfencedMinBaseHeight_m;

  if (!radialLoopOk) {
    warnings.push(
      `Closed-loop radial clearance (${input.actualRadialLoop_m.toFixed(2)} m) < governing requirement (${governingRadialLoop_m.toFixed(2)} m).`
    );
  }
  if (!personnelElevationOk) {
    warnings.push(
      `Unfenced reactor base insulator height (${input.baseInsulatorBottomHeight_m.toFixed(2)} m) < 2.60 m (8'6\") minimum.`
    );
  }

  // --- 5. Terminal, Connector Flag & Heat-Sink Sizing Audit ---
  const tempSpec = TERMINAL_TEMP_LIMITS_C[input.terminalPlating];
  const effectiveAllowableRise_C = Math.max(0, tempSpec.maxTemp_C - input.ambientTemp_C);
  if (input.ambientTemp_C >= tempSpec.maxTemp_C) {
    warnings.push(
      `Site ambient (${input.ambientTemp_C}°C) meets/exceeds max ${tempSpec.maxTemp_C}°C terminal rating!`
    );
  } else if (input.ambientTemp_C > 40) {
    warnings.push(
      `Site ambient (${input.ambientTemp_C}°C) > 40°C IEEE C57.16 baseline: allowable terminal rise derates from ${tempSpec.maxRise_C} K to ${effectiveAllowableRise_C.toFixed(0)} K.`
    );
  }
  const requiredCable_MCM = 2 * ratedCurrent_A;
  const requiredCable_mm2 = requiredCable_MCM * KCMIL_TO_MM2;
  const requiredBusbar_in2 = ratedCurrent_A / 500;
  const requiredBusbar_mm2 = ratedCurrent_A / 0.775;

  const isAmpacityHeatSinkOk =
    input.connectionMedium === "cable"
      ? input.providedCableTotal_MCM >= requiredCable_MCM
      : input.providedBusbarArea_mm2 >= requiredBusbar_mm2;

  if (!isAmpacityHeatSinkOk) {
    warnings.push(
      input.connectionMedium === "cable"
        ? `Heat-sink cable area (${input.providedCableTotal_MCM} MCM) < 2×I_rated requirement (${requiredCable_MCM.toFixed(0)} MCM).`
        : `Heat-sink bus-bar area (${input.providedBusbarArea_mm2} mm²) < J<=0.775 A/mm² requirement (${requiredBusbar_mm2.toFixed(0)} mm²).`
    );
  }

  const isFlagThicknessOk = input.connectorFlagThickness_mm <= 12.7; // <= 1/2 inch (12 mm)
  const isJointOffsetOk = input.jointOffsetFromWinding_mm >= 200; // >= 8 in (200 mm)
  const isOrientationOk = input.connectorVerticalInPlane;
  const isLeadRoutingOk = input.leadRouting === "radial_axial_stack";

  if (!isFlagThicknessOk) {
    warnings.push(`Connector flag thickness (${input.connectorFlagThickness_mm} mm) exceeds ~12 mm optimal eddy-loss threshold.`);
  }
  if (!isJointOffsetOk) {
    warnings.push(`Crimp/weld transition (${input.jointOffsetFromWinding_mm} mm) < 200 mm (8 in) recommended minimum from winding.`);
  }

  // --- 6. Grounding & Structural Compliance Audit ---
  const isSupportGroundingOk = input.supportGrounding !== "closed_ring";
  const isRebarMitigationOk = input.rebarMitigation !== "unmitigated_steel_grid";
  const isFenceMitigationOk =
    input.fenceMitigation !== "continuous_grounded_loop" &&
    (input.fenceMitigation === "non_metallic" ||
      (input.fenceGroundInterval_m >= 5 && input.fenceGroundInterval_m <= 15));

  if (!isSupportGroundingOk) {
    warnings.push("Closed grounding ring on support stand creates heavy circulating currents — convert to star-point or open daisy-chain.");
  }
  if (!isRebarMitigationOk) {
    warnings.push("Unmitigated steel rebar mesh under reactor forms closed loops — isolate crossovers or meet MC2.");
  }
  if (!isFenceMitigationOk) {
    warnings.push("Continuous grounded metallic fence creates horizontal/vertical closed loops — sectionalize at 5–15 m intervals.");
  }

  const overallChecklistPass =
    isSupportGroundingOk && isRebarMitigationOk && isFenceMitigationOk;

  // Overall status
  const criticalFailures =
    !radialLoopOk ||
    !personnelElevationOk ||
    !isSupportGroundingOk ||
    !isRebarMitigationOk ||
    input.leadRouting === "tangential_loop";
  const minorWarnings =
    !radialNonLoopOk ||
    !verticalBelowOk ||
    !verticalAboveOk ||
    !isAmpacityHeatSinkOk ||
    !isFlagThicknessOk ||
    !isJointOffsetOk ||
    !isOrientationOk ||
    !isFenceMitigationOk ||
    input.leadRouting === "opposite_sides";

  const overallStatus: ReactorClearanceResult["overallStatus"] = criticalFailures
    ? "FAIL"
    : minorWarnings
    ? "WARNING"
    : "PASS";

  // Trace Rows
  const traceRows: ReactorTraceRow[] = [
    {
      key: "stray_B",
      name: "Stray Magnetic Flux Density at Check Distance",
      symbol: "|B|_rms",
      value: B_rms_mT,
      applicable: true,
      unit: "mT",
      clauseRef: isFarFieldValid
        ? REACTOR_CLEARANCES_REGISTRY.reactorFarFieldDipole
        : REACTOR_CLEARANCES_REGISTRY.reactorNearFieldGuard,
      verification: isFarFieldValid ? "VERIFIED" : "APPROXIMATE",
    },
    {
      key: "skin_depth",
      name: "Skin / Penetration Depth",
      symbol: "δ",
      value: skinDepth_mm,
      applicable: true,
      unit: "mm",
      clauseRef: REACTOR_CLEARANCES_REGISTRY.reactorSkinDepth,
      verification: "VERIFIED",
    },
    {
      key: "eddy_loss",
      name: "Specific Eddy Current Loss",
      symbol: "p",
      value: specificEddyLoss_W_m,
      applicable: true,
      unit: "W/m",
      clauseRef: REACTOR_CLEARANCES_REGISTRY.reactorEddyLossThinPlate,
      verification: isThinPlateValid ? "VERIFIED" : "APPROXIMATE",
    },
    {
      key: "loop_current",
      name: "Closed-Loop Induced Current (Analytical)",
      symbol: "I_loop",
      value: analyticalLoopCurrent_A_rms,
      applicable: true,
      unit: "A_rms",
      clauseRef: REACTOR_CLEARANCES_REGISTRY.reactorLoopInductanceModel,
      verification: "ANALYTICAL_DERIVATION",
    },
    {
      key: "mc1",
      name: "Magnetic Clearance MC1 (Non-Loop)",
      symbol: "MC1",
      value: MC1_m,
      applicable: true,
      unit: "m",
      clauseRef: REACTOR_CLEARANCES_REGISTRY.reactorMagneticMc1Mc2,
      verification: "VERIFIED",
    },
    {
      key: "mc2",
      name: "Magnetic Clearance MC2 (Closed Loop)",
      symbol: "MC2",
      value: MC2_m,
      applicable: true,
      unit: "m",
      clauseRef: REACTOR_CLEARANCES_REGISTRY.reactorMagneticMc1Mc2,
      verification: "VERIFIED",
    },
    {
      key: "ventilation",
      name: "Ventilation Clearance (1.5T)",
      symbol: "1.5T",
      value: ventilation_1_5T_m,
      applicable: true,
      unit: "m",
      clauseRef: REACTOR_CLEARANCES_REGISTRY.reactorVentilationClearance,
      verification: "VERIFIED",
    },
    {
      key: "heatsink",
      name:
        input.connectionMedium === "cable"
          ? "Required Heat-Sink Cable Area (2×I)"
          : "Required Heat-Sink Bus-Bar Area",
      symbol: input.connectionMedium === "cable" ? "MCM_req" : "A_bus",
      value: input.connectionMedium === "cable" ? requiredCable_MCM : requiredBusbar_mm2,
      applicable: true,
      unit: input.connectionMedium === "cable" ? "MCM" : "mm²",
      clauseRef: REACTOR_CLEARANCES_REGISTRY.reactorHeatSinkAmpacity,
      verification: "VERIFIED",
    },
  ];

  const activeList = Array.from(activeClauses);
  const worstCaseVerification = deriveWorstCaseVerification(
    activeList.map((id) => REACTOR_CLEARANCES_CLAUSE_META[id].verification)
  );

  return {
    inputs: input,
    reactance_ohm,
    reactivePower_Mvar_singlePhase,
    strayField: {
      meanDiameter_m,
      radialBuild_T_m,
      LwOverD,
      r_center_m,
      rOverD,
      isFarFieldValid,
      dipoleValidityStatus,
      f_theta,
      B_rms_mT,
      B_peak_mT,
      B_at_MC1_mT,
      B_at_MC2_mT,
    },
    eddyLoss: {
      conductivity_MS_m: mat.conductivity_MS_m,
      muRelative: mat.muRelative,
      isFerromagnetic: mat.isFerromagnetic,
      skinDepth_mm,
      gamma,
      isThinPlateValid,
      specificEddyLoss_W_m,
    },
    loopCurrent: {
      loopArea_m2,
      inducedEmf_V_rms,
      R_loop_ohm,
      L_loop_uH,
      X_loop_ohm,
      Z_loop_ohm,
      analyticalLoopCurrent_A_rms,
      effectiveCurrentForSelectedRouting_A_rms,
      mechanicalVibrationFreq_Hz,
      mockupTangentialBenchmark_A_rms,
      mockupRadialBenchmark_A_rms,
    },
    clearances: {
      ceaSpec,
      electricalPg_m,
      electricalPp_m,
      ventilation_1_5T_m,
      MC1_m,
      MC2_m,
      unfencedMinBaseHeight_m,
      governingRadialNonLoop_m,
      governingRadialLoop_m,
      governingVerticalBelow_m,
      governingDriver,
      radialNonLoopOk,
      radialLoopOk,
      verticalBelowOk,
      verticalAboveOk,
      personnelElevationOk,
    },
    connection: {
      terminalMaxTemp_C: tempSpec.maxTemp_C,
      terminalMaxRise_C: tempSpec.maxRise_C,
      effectiveAllowableRise_C,
      requiredCable_MCM,
      requiredCable_mm2,
      requiredBusbar_in2,
      requiredBusbar_mm2,
      isAmpacityHeatSinkOk,
      isFlagThicknessOk,
      isJointOffsetOk,
      isOrientationOk,
      isLeadRoutingOk,
      estimatedFlagOptimalThickness_mm: 12,
    },
    grounding: {
      isSupportGroundingOk,
      isRebarMitigationOk,
      isFenceMitigationOk,
      overallChecklistPass,
    },
    overallStatus,
    traceRows,
    activeClauses: activeList,
    worstCaseVerification,
    warnings,
  };
}

/**
 * Generates stray magnetic field decay curve (Eq. 2/4) from 0.5*OD up to 4*OD.
 */
export function computeReactorFieldSweep(
  input: ReactorClearanceInput,
  steps = 12
): ReactorFieldSweepPoint[] {
  const safeSteps = Math.max(1, Math.round(steps));
  const safeTurns = Math.max(0, input.turns_n);
  const safeCurrent = Math.max(0, input.ratedCurrent_A);
  const OD = Math.max(0.2, input.outerDiameter_m);
  const ID = Math.max(0.05, Math.min(OD - 0.02, input.innerDiameter_m));
  const D_mean = (OD + ID) / 2;
  const Lw = Math.max(0.2, input.windingLength_m);
  const minSurf = 0.25 * OD;
  const maxSurf = 4.0 * OD;
  const thetaRad = (input.fieldAngleTheta_deg * Math.PI) / 180;
  const f_theta = Math.sqrt(
    Math.pow(Math.sin(thetaRad), 2) + Math.pow(Math.cos(thetaRad), 2) / 4
  );

  const pts: ReactorFieldSweepPoint[] = [];
  for (let i = 0; i <= safeSteps; i++) {
    const sDist = minSurf + ((maxSurf - minSurf) * i) / safeSteps;
    const r_c = OD / 2 + sDist;
    const B =
      ((MU0 * safeTurns * safeCurrent * D_mean * D_mean) / (8 * Math.pow(r_c, 3))) *
      f_theta *
      1000;
    pts.push({
      surfaceDistance_m: Number(sDist.toFixed(2)),
      centerRadius_m: Number(r_c.toFixed(2)),
      B_rms_mT: Number(B.toFixed(3)),
      isFarFieldValid: Lw < 3 * D_mean && r_c > 3 * D_mean,
    });
  }
  return pts;
}

/**
 * Generates Fig. 9 style I^2R vs Eddy Loss optimization curve across connector flag thickness (4–60 mm).
 */
export function computeFlagLossThicknessSweep(
  input: ReactorClearanceInput
): FlagThicknessLossPoint[] {
  const flagWidth_m = 0.16; // 160 mm vertical width (Page 11-12 benchmark)
  const flagLength_m = 0.30; // 300 mm radial length
  const sigma_MS = 28.0; // Al alloy
  const rho_ohm_m = 1 / (sigma_MS * 1e6);
  const freqScale = input.frequency_Hz === 60 ? 1.2 : 1.0; // Page 12: ~20% higher at 60 Hz
  const I_scale = Math.pow(input.ratedCurrent_A / 3160, 2);

  const thicknesses = [4, 6, 8, 10, 12, 16, 20, 25, 30, 40, 50, 60];
  return thicknesses.map((d_mm) => {
    const d_m = d_mm / 1000;
    // Calibration matching Fig. 9 (50 Hz, 3160 A -> I^2R ~ 55.7 W & P_eddy ~ 32 W at 12 mm -> P_tot ~ 88 W, min at 12 mm)
    const R_eff = (rho_ohm_m * flagLength_m) / (flagWidth_m * d_m);
    const i2rBase = Math.pow(3160, 2) * R_eff;
    const eddyBase = 32 * Math.pow(d_mm / 12, 2.2) * freqScale;
    const i2rLoss_W = Number((i2rBase * I_scale).toFixed(1));
    const eddyLoss_W = Number((eddyBase * I_scale).toFixed(1));
    return {
      thickness_mm: d_mm,
      i2rLoss_W,
      eddyLoss_W,
      totalLoss_W: Number((i2rLoss_W + eddyLoss_W).toFixed(1)),
    };
  });
}

