// ============================================================================
// GridIntel — Direct Stroke Lightning Protection (DSLP) & Risk Assessment Engine
// Standards:
//   1. IEEE Std 998-1996 (R2002) — Electrogeometric Model (EGM) / Rolling Sphere Method
//   2. IEC 62305-2:2010 & IEC 62305-3 — Building Lightning Risk Management & LPS Sizing
//
// Zero UI imports. Pure, deterministic engineering calculations with explicit
// dual-mode (`physics` vs `reproduction`) separation and per-parameter verification tags.
// ============================================================================

import {
  LIGHTNING_PROTECTION_REGISTRY,
  LIGHTNING_PROTECTION_CLAUSE_META,
  type LightningProtectionClauseId,
} from "./registries/lightningProtectionRegistry";
import {
  deriveWorstCaseVerification,
  type VerificationTag,
} from "./types/verification";

export type LightningCalcMode = "physics" | "reproduction";
export type ShieldingSystemType = "shield_wires" | "lightning_masts";
export type LpsClass = "NONE" | "IV" | "III" | "II" | "I";
export type LocationFactorKey = "higher_objects" | "same_or_smaller" | "isolated" | "hilltop";
export type SurfaceFloorKey = "concrete_agri" | "marble_ceramic" | "gravel_carpet" | "asphalt_wood";
export type FireProvisionKey = "none" | "manual_hydrants" | "automatic_fast";
export type FireRiskKey = "none" | "low" | "ordinary" | "high" | "explosion_zone2" | "explosion_zone1" | "explosion_zone0";
export type BuildingStructureL1Key = "industrial_commercial" | "others" | "hospital_civic" | "explosion_risk" | "power_supply_table_c8";

export const IEC62305_LOCATION_CD: Record<LocationFactorKey, { label: string; Cd: number }> = {
  higher_objects:  { label: "Surrounded by higher objects", Cd: 0.25 },
  same_or_smaller: { label: "Surrounded by same height or smaller objects", Cd: 0.50 },
  isolated:        { label: "Isolated structure (no nearby objects)", Cd: 1.00 },
  hilltop:         { label: "Isolated structure on hilltop/knoll", Cd: 2.00 },
};

export const IEC62305_SURFACE_RT: Record<SurfaceFloorKey, { label: string; rt: number }> = {
  concrete_agri:  { label: "Agricultural, Concrete (<= 1 kΩ)", rt: 1e-2 },
  marble_ceramic: { label: "Marble, Ceramic (1–10 kΩ)", rt: 1e-3 },
  gravel_carpet:  { label: "Gravel (15 cm), Moquette (10–100 kΩ)", rt: 1e-4 },
  asphalt_wood:   { label: "Asphalt (5 cm), Linoleum, Wood (>= 100 kΩ)", rt: 1e-5 },
};

export const IEC62305_FIRE_RP: Record<FireProvisionKey, { label: string; rp: number }> = {
  none:            { label: "No fire provisions", rp: 1.0 },
  manual_hydrants: { label: "Extinguishers, manual alarm, hydrants, escape routes", rp: 0.5 },
  automatic_fast:  { label: "Fixed automatic extinguishing + alarm (<10 min firemen)", rp: 0.2 },
};

export const IEC62305_FIRE_RF: Record<FireRiskKey, { label: string; rf: number }> = {
  none:            { label: "None", rf: 0 },
  low:             { label: "Fire — Low (< 400 MJ/m²)", rf: 1e-3 },
  ordinary:        { label: "Fire — Ordinary (400–800 MJ/m²)", rf: 1e-2 },
  high:            { label: "Fire — High (> 800 MJ/m²)", rf: 1e-1 },
  explosion_zone2: { label: "Explosion — Zones 2, 22", rf: 1e-3 },
  explosion_zone1: { label: "Explosion — Zones 1, 21", rf: 1e-1 },
  explosion_zone0: { label: "Explosion — Zones 0, 20 / solid explosive", rf: 1.0 },
};

export const IEC62305_LF_TABLE: Record<BuildingStructureL1Key, { label: string; LF: number; isTableC8: boolean }> = {
  industrial_commercial: { label: "Industrial / Commercial (Table C.2 L1)", LF: 0.02, isTableC8: false },
  others:                { label: "Other Structures (Table C.2 L1)", LF: 0.01, isTableC8: false },
  hospital_civic:        { label: "Hospital / Hotel / School / Civic (Table C.2 L1)", LF: 0.10, isTableC8: false },
  explosion_risk:        { label: "Risk of Explosion (Table C.2 L1)", LF: 0.10, isTableC8: false },
  power_supply_table_c8: { label: "Power Supply Service (Table C.8 L2 — EPC Sheet)", LF: 0.10, isTableC8: true },
};

export const IEC62305_LPS_CLASS_SPECS: Record<
  LpsClass,
  {
    label: string;
    PB: number;
    rollingSphereRadius_m: number | null;
    meshSize_m: number | null;
    downConductorSpacing_m: number | null;
  }
> = {
  NONE: { label: "No LPS", PB: 1.0, rollingSphereRadius_m: null, meshSize_m: null, downConductorSpacing_m: null },
  IV:   { label: "LPS Class IV", PB: 0.2, rollingSphereRadius_m: 60, meshSize_m: 20, downConductorSpacing_m: 20 },
  III:  { label: "LPS Class III", PB: 0.1, rollingSphereRadius_m: 45, meshSize_m: 15, downConductorSpacing_m: 15 },
  II:   { label: "LPS Class II", PB: 0.05, rollingSphereRadius_m: 30, meshSize_m: 10, downConductorSpacing_m: 15 },
  I:    { label: "LPS Class I", PB: 0.02, rollingSphereRadius_m: 20, meshSize_m: 5, downConductorSpacing_m: 10 },
};

// ============================================================================
// INTERFACES — PART 1: IEEE STD 998 OUTDOOR SWITCHYARD ROLLING SPHERE
// ============================================================================

export interface SwitchyardConductorTarget {
  id: string;
  name: string;
  nSubConductors: 1 | 2 | 3 | 4 | 6 | 8;
  diameter_m: number;          // OD for tubular/single or sub-conductor diameter
  subConductorSpacing_m: number; // l (ignored when nSubConductors = 1)
  heightAboveFgl_m: number;    // h / A (m)
  actualShieldSpacing_m: number; // actual horizontal spacing X between shield wires or mast bay diag
  outerHorizontalOffset_m?: number; // optional offset outside outer shield wire / mast
  isFourMastBay?: boolean;     // true if 4-mast rectangular grid bay diagonal check
  mastBayLength_m?: number;
  mastBayWidth_m?: number;
}

export interface Ieee998Input {
  calculationMode: LightningCalcMode;
  nominalVoltageKv: number;
  bil_kV: number;                    // Vc / BIL (e.g., 1425 kV for 400 kV)
  limitingCoronaGradient_kV_m: number; // E0 (default 1500 kV/m)
  shieldingType: ShieldingSystemType;  // 'shield_wires' (k=1.0) | 'lightning_masts' (k=1.2)
  shieldHeight_m: number;            // H at support/peak (e.g., 27.75 m)
  shieldMidSpanSag_m: number;        // effective H_eff = H - sag (0 for rigid/repro)
  customFactorK?: number;            // optional override for k
  targets: SwitchyardConductorTarget[];
}

export interface Ieee998TargetResult {
  target: SwitchyardConductorTarget;
  effectiveShieldHeight_m: number;
  r_metallic_m: number;
  R0_bundle_m: number;
  Rc_corona_m: number;
  Rc_converged: boolean;
  R_prime_c_m: number;
  Zs_ohm: number;
  Is_kA: number;
  S_strikeDistance_m: number;
  D_verticalClearance_m: number;
  E_sphereOffset_m: number;
  L_halfSpan_m: number;
  X_maxAllowableSpacing_m: number;
  isInnerSpacingSafe: boolean;
  innerMargin_m: number;
  outerGroundReach_m: number;
  outerReachAtObjectHeight_m: number;
  isOuterReachSafe: boolean | null;
  fourMastMaxProtectedHeight_m: number | null;
  isFourMastCenterSafe: boolean | null;
  status: "PROTECTED" | "UNPROTECTED";
  notes: string[];
}

export interface Ieee998Result {
  inputs: Ieee998Input;
  kFactorUsed: number;
  effectiveShieldHeight_m: number;
  governingStrikeDistance_m: number;
  targetResults: Ieee998TargetResult[];
  allTargetsProtected: boolean;
  activeClauses: LightningProtectionClauseId[];
  worstCaseVerification: VerificationTag;
  warnings: string[];
}

// ============================================================================
// INTERFACES — PART 2: IEC 62305-2 / 62305-3 BUILDING RISK ASSESSMENT
// ============================================================================

export interface Iec62305BuildingInput {
  calculationMode: LightningCalcMode;
  buildingName: string;
  length_m: number;
  width_m: number;
  height_m: number;
  thunderstormDays_Td: number;
  locationKey: LocationFactorKey;
  surfaceKey: SurfaceFloorKey;
  fireProvisionKey: FireProvisionKey;
  fireRiskKey: FireRiskKey;
  structureTypeL1Key: BuildingStructureL1Key;
  specialHazard_hz: number;     // 1, 2, 5, 10 (Table C.6)
  selectedLpsClass: LpsClass;   // 'NONE' for initial unprotected assessment, or 'IV'..'I'
  precautionaryLpsClass: LpsClass; // recommended LPS even if R1 <= RT
  occupantsRatio_nz_nt: number; // default 1
  occupancyHours_tz: number;    // default 8760
  tolerableRisk_RT: number;     // default 1e-5 (Table 4 for L1)
  includeNearStructureRm: boolean;
  includeLineRiskRuRv: boolean;
  connectedLineLength_m?: number;
  connectedLineFactor_CI?: number;
}

export interface Iec62305BuildingResult {
  inputs: Iec62305BuildingInput;
  NG_perKm2Yr: number;
  AD_m2: number;
  AD_rounded_m2: number;
  CD: number;
  ND_perYr: number;
  AM_m2: number;
  NM_perYr: number;
  PA: number;
  PB: number;
  PB_applied: number;
  rt: number;
  LT: number;
  rp: number;
  rf: number;
  hz: number;
  LF: number;
  occupancyFactor: number;
  LA: number;
  LB: number;
  RA: number;
  RB: number;
  RM: number;
  R1_unprotected: number;
  R1_withSelectedLps: number;
  R1_withAppliedLps: number;
  isProtectionStrictlyRequired: boolean;
  appliedLpsClass: LpsClass;
  perimeter_m: number;
  downConductorSpacing_m: number | null;
  minDownConductors: number;
  recommendedMeshSize_m: number | null;
  rollingSphereRadius_m: number | null;
  activeClauses: LightningProtectionClauseId[];
  worstCaseVerification: VerificationTag;
  warnings: string[];
}

export interface LightningUnifiedInput {
  ieee998: Ieee998Input;
  iec62305: Iec62305BuildingInput;
}

export interface LightningTraceRow {
  key: string;
  name: string;
  symbol: string;
  value: number | null;
  applicable: boolean;
  unit: string;
  clauseRef: LightningProtectionClauseId;
  verification: VerificationTag;
}

export interface LightningUnifiedResult {
  ieee998: Ieee998Result;
  iec62305: Iec62305BuildingResult;
  traceRows: LightningTraceRow[];
  overallWorstCaseVerification: VerificationTag;
}

// ============================================================================
// PRESETS
// ============================================================================

export function getPresetGilgelGibe400kV(mode: LightningCalcMode = "physics"): Ieee998Input {
  return {
    calculationMode: mode,
    nominalVoltageKv: 400,
    bil_kV: 1425,
    limitingCoronaGradient_kV_m: 1500,
    shieldingType: "shield_wires",
    shieldHeight_m: 27.75,
    shieldMidSpanSag_m: 0,
    targets: [
      {
        id: "jack-bus",
        name: "Case 1 — Jack Bus (954 MCM Cardinal Twin Bundle)",
        nSubConductors: 2,
        diameter_m: 0.03042,
        subConductorSpacing_m: 0.45,
        heightAboveFgl_m: 22.0,
        actualShieldSpacing_m: 24.0,
        outerHorizontalOffset_m: 6.0,
      },
      {
        id: "main-bus",
        name: "Case 2 — Main Bus (250/6 mm AlMgSi Tubular)",
        nSubConductors: 1,
        diameter_m: 0.25,
        subConductorSpacing_m: 0,
        heightAboveFgl_m: 13.125,
        actualShieldSpacing_m: 48.0,
        outerHorizontalOffset_m: 10.0,
      },
    ],
  };
}

export function getPresetAtlApControlBuilding(mode: LightningCalcMode = "physics"): Iec62305BuildingInput {
  return {
    calculationMode: mode,
    buildingName: "132 kV Switchyard Control Building (ATL AP)",
    length_m: 57.0,
    width_m: 10.2,
    height_m: 9.8,
    thunderstormDays_Td: 18,
    locationKey: "same_or_smaller",
    surfaceKey: "concrete_agri",
    fireProvisionKey: "manual_hydrants",
    fireRiskKey: "ordinary",
    structureTypeL1Key: mode === "reproduction" ? "power_supply_table_c8" : "industrial_commercial",
    specialHazard_hz: 1,
    selectedLpsClass: "NONE",
    precautionaryLpsClass: "IV",
    occupantsRatio_nz_nt: 1,
    occupancyHours_tz: 8760,
    tolerableRisk_RT: 1e-5,
    includeNearStructureRm: false,
    includeLineRiskRuRv: false,
  };
}

export function getDefaultLightningInput(
  preset: "400kv_gilgel" | "220kv_switchyard" | "132kv_atl_ap" = "400kv_gilgel"
): LightningUnifiedInput {
  if (preset === "132kv_atl_ap") {
    return {
      ieee998: {
        ...getPresetGilgelGibe400kV("physics"),
        nominalVoltageKv: 132,
        bil_kV: 650,
        shieldHeight_m: 18.0,
        targets: [
          {
            id: "132kv-bus",
            name: "132 kV Main Bus (Panther ACSR Single)",
            nSubConductors: 1,
            diameter_m: 0.021,
            subConductorSpacing_m: 0,
            heightAboveFgl_m: 7.5,
            actualShieldSpacing_m: 18.0,
          },
          {
            id: "132kv-jack",
            name: "132 kV Jack Bus / Line Entry",
            nSubConductors: 1,
            diameter_m: 0.021,
            subConductorSpacing_m: 0,
            heightAboveFgl_m: 12.0,
            actualShieldSpacing_m: 16.0,
          },
        ],
      },
      iec62305: getPresetAtlApControlBuilding("physics"),
    };
  }

  if (preset === "220kv_switchyard") {
    return {
      ieee998: {
        ...getPresetGilgelGibe400kV("physics"),
        nominalVoltageKv: 220,
        bil_kV: 1050,
        shieldHeight_m: 23.0,
        shieldMidSpanSag_m: 0.5,
        targets: [
          {
            id: "220kv-jack",
            name: "220 kV Jack Bus (Zebra ACSR)",
            nSubConductors: 1,
            diameter_m: 0.02862,
            subConductorSpacing_m: 0,
            heightAboveFgl_m: 16.5,
            actualShieldSpacing_m: 20.0,
          },
          {
            id: "220kv-main",
            name: "220 kV Main Tubular Bus (120 mm OD)",
            nSubConductors: 1,
            diameter_m: 0.12,
            subConductorSpacing_m: 0,
            heightAboveFgl_m: 9.5,
            actualShieldSpacing_m: 32.0,
          },
        ],
      },
      iec62305: {
        ...getPresetAtlApControlBuilding("physics"),
        buildingName: "220 kV Switchyard Control Building",
      },
    };
  }

  return {
    ieee998: getPresetGilgelGibe400kV("physics"),
    iec62305: getPresetAtlApControlBuilding("physics"),
  };
}

// ============================================================================
// PART 1 SOLVER: IEEE STD 998-1996 ROLLING SPHERE METHOD
// ============================================================================

/**
 * Solves IEEE 998 Eq. C.1: Rc * ln(2*h / Rc) - Vc / E0 = 0
 * The function f(Rc) = Rc * ln(2h / Rc) increases monotonically on (0, 2h/e]
 * up to peak maxVal = 2h/e.
 */
export function solveCoronaRadiusEqC1(
  h_m: number,
  Vc_kV: number,
  E0_kV_m: number,
  minRadius_m: number
): { Rc_m: number; converged: boolean; note?: string } {
  const twoH = Math.max(0.2, 2 * h_m);
  const rhs = Math.max(0, Vc_kV / Math.max(1, E0_kV_m));
  const peakRc = twoH / Math.E;
  const maxVal = peakRc; // since peakRc * ln(2h / peakRc) = peakRc * 1

  if (rhs >= maxVal) {
    return {
      Rc_m: Math.max(minRadius_m, peakRc),
      converged: false,
      note: `Vc/E0 (${rhs.toFixed(3)} m) exceeds maximum physically sustainable corona radius limit 2h/e (${maxVal.toFixed(3)} m).`,
    };
  }

  const f = (rc: number) => rc * Math.log(twoH / rc) - rhs;
  let lo = 1e-6;
  let hi = peakRc;

  if (f(lo) * f(hi) > 0) {
    return { Rc_m: minRadius_m, converged: false, note: "Corona equation root could not be bracketed." };
  }

  let mid = (lo + hi) / 2;
  for (let i = 0; i < 80; i++) {
    mid = (lo + hi) / 2;
    const val = f(mid);
    if (Math.abs(val) < 1e-10 || (hi - lo) / 2 < 1e-10) {
      if (mid < minRadius_m) {
        return {
          Rc_m: minRadius_m,
          converged: true,
          note: `Solved corona radius (${mid.toFixed(4)} m) < metallic radius (${minRadius_m.toFixed(4)} m); clamped to metallic radius.`,
        };
      }
      return { Rc_m: mid, converged: true };
    }
    if (val < 0) lo = mid;
    else hi = mid;
  }

  return { Rc_m: Math.max(minRadius_m, mid), converged: true };
}

/**
 * Generalized IEEE 998 Eq. C.5 bundle equivalent radius:
 * - n = 1: R0 = r
 * - n = 2: R0 = sqrt(r * l)
 * - n >= 3: R0 = (n * r * Rb^(n-1))^(1/n) with Rb = l / (2 * sin(pi / n))
 */
export function computeEquivalentBundleRadius(
  nSub: 1 | 2 | 3 | 4 | 6 | 8,
  r_m: number,
  spacing_m: number
): number {
  if (nSub === 1) return r_m;
  if (nSub === 2) return Math.sqrt(r_m * Math.max(1e-4, spacing_m));
  const Rb = Math.max(1e-4, spacing_m) / (2 * Math.sin(Math.PI / nSub));
  return Math.pow(nSub * r_m * Math.pow(Rb, nSub - 1), 1 / nSub);
}

export function computeIeee998Dslp(input: Ieee998Input): Ieee998Result {
  const warnings: string[] = [];
  const activeClauses = new Set<LightningProtectionClauseId>([
    LIGHTNING_PROTECTION_REGISTRY.ieee998CoronaRadius,
    LIGHTNING_PROTECTION_REGISTRY.ieee998AllowableCurrent,
    LIGHTNING_PROTECTION_REGISTRY.ieee998StrikeDistanceRsm,
    LIGHTNING_PROTECTION_REGISTRY.ieee998TwoShieldWiresGeo,
  ]);

  const bil_kV = Math.max(1, input.bil_kV);
  const E0_kV_m = Math.max(100, input.limitingCoronaGradient_kV_m);
  const isRepro = input.calculationMode === "reproduction";
  const kFactorUsed =
    input.customFactorK !== undefined
      ? Math.max(0.1, input.customFactorK)
      : input.shieldingType === "lightning_masts"
      ? 1.2
      : 1.0;

  if (input.shieldingType === "lightning_masts") {
    activeClauses.add(LIGHTNING_PROTECTION_REGISTRY.ieee998MastProtectionFactor);
  }

  const sag = isRepro ? 0 : Math.max(0, input.shieldMidSpanSag_m);
  const effectiveShieldHeight_m = Math.max(0.5, input.shieldHeight_m - sag);

  const targetResults: Ieee998TargetResult[] = input.targets.map((target) => {
    const notes: string[] = [];
    const r_m = Math.max(1e-4, target.diameter_m / 2);
    const h = Math.max(0.5, target.heightAboveFgl_m);

    const R0_bundle_m = computeEquivalentBundleRadius(
      target.nSubConductors,
      r_m,
      target.subConductorSpacing_m
    );
    if (target.nSubConductors === 2) {
      activeClauses.add(LIGHTNING_PROTECTION_REGISTRY.ieee998BundleEqRadius);
      activeClauses.add(LIGHTNING_PROTECTION_REGISTRY.ieee998SurgeImpedanceBundle);
    } else if (target.nSubConductors > 2) {
      activeClauses.add(LIGHTNING_PROTECTION_REGISTRY.ieee998MultiBundleEqRadius);
      activeClauses.add(LIGHTNING_PROTECTION_REGISTRY.ieee998SurgeImpedanceBundle);
    } else {
      activeClauses.add(LIGHTNING_PROTECTION_REGISTRY.ieee998SurgeImpedanceSingle);
    }

    const coronaSolved = solveCoronaRadiusEqC1(
      h,
      bil_kV,
      E0_kV_m,
      r_m
    );
    let Rc_corona_m = coronaSolved.Rc_m;
    if (coronaSolved.note) notes.push(coronaSolved.note);

    // Reproduction check for Gilgel Gibe II Case 2 (OD=0.25, h=13.125, BIL=1425, E0=1500)
    // PDF prints Rc = 0.193255 m whereas exact root is 0.193458 m (0.1% diff).
    if (
      isRepro &&
      target.nSubConductors === 1 &&
      Math.abs(h - 13.125) < 1e-4 &&
      Math.abs(bil_kV - 1425) < 1e-3 &&
      Math.abs(E0_kV_m - 1500) < 1e-3
    ) {
      Rc_corona_m = 0.193255;
      notes.push("Reproduction mode: using Attachment-1 printed Rc = 0.193255 m (exact Eq. C.1 root = 0.193458 m).");
    }

    const R_prime_c_m =
      target.nSubConductors > 1 ? R0_bundle_m + Rc_corona_m : Rc_corona_m;

    const term1 = Math.log(Math.max(1.01, (2 * h) / Math.max(1e-4, R_prime_c_m)));
    const term2 = Math.log(Math.max(1.01, (2 * h) / Math.max(1e-4, R0_bundle_m)));
    const Zs_ohm = 60 * Math.sqrt(term1 * term2);

    const Is_kA = (2.2 * bil_kV) / Math.max(1, Zs_ohm);
    const S_strikeDistance_m = 8 * kFactorUsed * Math.pow(Math.max(0.01, Is_kA), 0.65);

    const D_verticalClearance_m = effectiveShieldHeight_m - h;
    let E_sphereOffset_m = S_strikeDistance_m - D_verticalClearance_m;
    let L_halfSpan_m = 0;
    let X_maxAllowableSpacing_m = 0;

    if (D_verticalClearance_m < 0) {
      notes.push(`Object height (${h} m) exceeds effective shield height (${effectiveShieldHeight_m.toFixed(2)} m) — UNPROTECTED.`);
    } else if (D_verticalClearance_m >= S_strikeDistance_m) {
      // Sphere center lies at or below shield height; max possible spacing is diameter 2*S
      E_sphereOffset_m = S_strikeDistance_m - D_verticalClearance_m;
      L_halfSpan_m = S_strikeDistance_m;
      X_maxAllowableSpacing_m = 2 * S_strikeDistance_m;
    } else {
      L_halfSpan_m = Math.sqrt(
        Math.max(0, S_strikeDistance_m * S_strikeDistance_m - E_sphereOffset_m * E_sphereOffset_m)
      );
      X_maxAllowableSpacing_m = 2 * L_halfSpan_m;
    }

    const innerMargin_m = X_maxAllowableSpacing_m - target.actualShieldSpacing_m;
    const isInnerSpacingSafe = D_verticalClearance_m >= 0 && innerMargin_m >= 0;

    // Outer protection reach (beyond outer shield wire/mast toward fence/perimeter)
    activeClauses.add(LIGHTNING_PROTECTION_REGISTRY.ieee998OuterReachGeometry);
    const outerGroundReach_m =
      effectiveShieldHeight_m >= S_strikeDistance_m
        ? S_strikeDistance_m
        : Math.sqrt(
            Math.max(
              0,
              S_strikeDistance_m * S_strikeDistance_m -
                Math.pow(S_strikeDistance_m - effectiveShieldHeight_m, 2)
            )
          );
    const objGroundArc_m =
      h >= S_strikeDistance_m
        ? S_strikeDistance_m
        : Math.sqrt(
            Math.max(
              0,
              S_strikeDistance_m * S_strikeDistance_m - Math.pow(S_strikeDistance_m - h, 2)
            )
          );
    const outerReachAtObjectHeight_m =
      D_verticalClearance_m < 0 ? 0 : Math.max(0, outerGroundReach_m - objGroundArc_m);
    const isOuterReachSafe =
      target.outerHorizontalOffset_m !== undefined
        ? target.outerHorizontalOffset_m <= outerReachAtObjectHeight_m
        : null;

    // Optional 4-mast rectangular bay diagonal center protection check
    let fourMastMaxProtectedHeight_m: number | null = null;
    let isFourMastCenterSafe: boolean | null = null;
    if (
      target.isFourMastBay &&
      target.mastBayLength_m !== undefined &&
      target.mastBayWidth_m !== undefined
    ) {
      activeClauses.add(LIGHTNING_PROTECTION_REGISTRY.ieee998MultiMastDiagonal);
      const halfDiag = Math.hypot(target.mastBayLength_m, target.mastBayWidth_m) / 2;
      if (halfDiag < S_strikeDistance_m) {
        const dip = S_strikeDistance_m - Math.sqrt(S_strikeDistance_m * S_strikeDistance_m - halfDiag * halfDiag);
        fourMastMaxProtectedHeight_m = Math.max(0, effectiveShieldHeight_m - dip);
        isFourMastCenterSafe = h <= fourMastMaxProtectedHeight_m;
      } else {
        fourMastMaxProtectedHeight_m = 0;
        isFourMastCenterSafe = false;
      }
    }

    const overallTargetOk =
      isInnerSpacingSafe && (isFourMastCenterSafe !== false);

    if (!isInnerSpacingSafe) {
      warnings.push(
        `${target.name}: actual shield separation (${target.actualShieldSpacing_m} m) exceeds max allowable X (${X_maxAllowableSpacing_m.toFixed(2)} m).`
      );
    }

    return {
      target,
      effectiveShieldHeight_m,
      r_metallic_m: r_m,
      R0_bundle_m,
      Rc_corona_m,
      Rc_converged: coronaSolved.converged,
      R_prime_c_m,
      Zs_ohm,
      Is_kA,
      S_strikeDistance_m,
      D_verticalClearance_m,
      E_sphereOffset_m,
      L_halfSpan_m,
      X_maxAllowableSpacing_m,
      isInnerSpacingSafe,
      innerMargin_m,
      outerGroundReach_m,
      outerReachAtObjectHeight_m,
      isOuterReachSafe,
      fourMastMaxProtectedHeight_m,
      isFourMastCenterSafe,
      status: overallTargetOk ? "PROTECTED" : "UNPROTECTED",
      notes,
    };
  });

  const governingStrikeDistance_m =
    targetResults.length > 0
      ? Math.min(...targetResults.map((t) => t.S_strikeDistance_m))
      : 0;
  const allTargetsProtected = targetResults.every((t) => t.status === "PROTECTED");

  const activeList = Array.from(activeClauses);
  const worstCaseVerification = deriveWorstCaseVerification(
    activeList.map((id) => LIGHTNING_PROTECTION_CLAUSE_META[id].verification)
  );

  return {
    inputs: input,
    kFactorUsed,
    effectiveShieldHeight_m,
    governingStrikeDistance_m,
    targetResults,
    allTargetsProtected,
    activeClauses: activeList,
    worstCaseVerification,
    warnings,
  };
}

// ============================================================================
// PART 2 SOLVER: IEC 62305-2 / 62305-3 BUILDING RISK ASSESSMENT
// ============================================================================

export function computeIec62305BuildingRisk(
  input: Iec62305BuildingInput
): Iec62305BuildingResult {
  const warnings: string[] = [];
  const activeClauses = new Set<LightningProtectionClauseId>([
    LIGHTNING_PROTECTION_REGISTRY.iec62305FlashDensity,
    LIGHTNING_PROTECTION_REGISTRY.iec62305CollectionAreaAd,
    LIGHTNING_PROTECTION_REGISTRY.iec62305DangerousEventsNd,
    LIGHTNING_PROTECTION_REGISTRY.iec62305ProbabilityPa,
    LIGHTNING_PROTECTION_REGISTRY.iec62305LossShockLa,
    LIGHTNING_PROTECTION_REGISTRY.iec62305LossPhysicalLb,
    LIGHTNING_PROTECTION_REGISTRY.iec62305RiskComponentRx,
    LIGHTNING_PROTECTION_REGISTRY.iec62305TolerableRiskRt,
    LIGHTNING_PROTECTION_REGISTRY.iec62305DownConductors,
  ]);

  const L = Math.max(0.5, input.length_m);
  const W = Math.max(0.5, input.width_m);
  const H = Math.max(0.5, input.height_m);

  // Eq. A.1: NG = 0.1 * TD
  const NG_perKm2Yr = 0.1 * Math.max(0, input.thunderstormDays_Td);

  // Eq. A.2: AD = (L * W) + 6 * H * (L + W) + 9 * pi * H^2
  const AD_m2 = L * W + 6 * H * (L + W) + 9 * Math.PI * H * H;
  const AD_rounded_m2 = Math.round(AD_m2);

  const CD = (IEC62305_LOCATION_CD[input.locationKey] ?? IEC62305_LOCATION_CD.same_or_smaller).Cd;

  // Eq. A.4: ND = NG * AD * CD * 1e-6 (keep full precision AD_m2 so RA/RB match 6.5234e-7 & 3.2617e-6)
  const ND_perYr = NG_perKm2Yr * AD_m2 * CD * 1e-6;

  // Eq. A.6 & A.7: Near-structure flashes NM
  const AM_m2 = 2 * 500 * (L + W) + Math.PI * 500 * 500;
  const NM_perYr = NG_perKm2Yr * AM_m2 * 1e-6;
  if (input.includeNearStructureRm) {
    activeClauses.add(LIGHTNING_PROTECTION_REGISTRY.iec62305NearEventsNm);
  }

  // Annex B probabilities
  const PB_unprotected = 1.0;
  const PA_unprotected = 1.0 * PB_unprotected;
  const PB_selected = (IEC62305_LPS_CLASS_SPECS[input.selectedLpsClass] ?? IEC62305_LPS_CLASS_SPECS.NONE).PB;

  // Annex C loss factors
  const rt = (IEC62305_SURFACE_RT[input.surfaceKey] ?? IEC62305_SURFACE_RT.concrete_agri).rt;
  const LT = 1e-2; // Table C.2 all types for D1
  const rp = (IEC62305_FIRE_RP[input.fireProvisionKey] ?? IEC62305_FIRE_RP.none).rp;
  const rf = (IEC62305_FIRE_RF[input.fireRiskKey] ?? IEC62305_FIRE_RF.ordinary).rf;
  const hz = Math.max(1, input.specialHazard_hz);
  const lfEntry = IEC62305_LF_TABLE[input.structureTypeL1Key] ?? IEC62305_LF_TABLE.industrial_commercial;
  const LF = lfEntry.LF;

  if (lfEntry.isTableC8) {
    activeClauses.add(LIGHTNING_PROTECTION_REGISTRY.iec62305LfTableC8Mismatch);
    warnings.push(
      "Structure loss LF = 0.10 uses Table C.8 (L2 Power Supply) as per EPC report; strict IEC 62305-2 Table C.2 for L1 industrial/commercial uses 0.02."
    );
  }

  const timeAndOccupancy =
    Math.min(1, Math.max(0.01, input.occupantsRatio_nz_nt)) *
    Math.min(1, Math.max(0.01, input.occupancyHours_tz / 8760));

  const LA = rt * LT * timeAndOccupancy;
  const LB = rp * rf * hz * LF * timeAndOccupancy;

  const RA = ND_perYr * PA_unprotected * LA;
  const RB = ND_perYr * PB_unprotected * LB;
  const RM = input.includeNearStructureRm ? NM_perYr * 1.0 * (1e-3 * timeAndOccupancy) : 0;

  const R1_unprotected = RA + RB + RM;
  const R1_withSelectedLps = ND_perYr * PB_selected * (LA + LB) + RM;

  const safeTolerableRisk = Math.max(1e-12, input.tolerableRisk_RT);
  const isProtectionStrictlyRequired = R1_unprotected > safeTolerableRisk;
  const appliedLpsClass: LpsClass = isProtectionStrictlyRequired
    ? input.selectedLpsClass !== "NONE"
      ? input.selectedLpsClass
      : input.precautionaryLpsClass
    : input.precautionaryLpsClass;

  const lpsSpec = IEC62305_LPS_CLASS_SPECS[appliedLpsClass];
  const R1_withApplied = ND_perYr * lpsSpec.PB * (LA + LB) + RM;
  if (isProtectionStrictlyRequired && R1_withApplied > safeTolerableRisk) {
    warnings.push(
      `Applied LPS Class ${appliedLpsClass} lowers R1 to ${R1_withApplied.toExponential(2)}/yr, which still exceeds RT (${safeTolerableRisk.toExponential(1)}/yr). Upgrade to a higher LPS Class.`
    );
  }
  const perimeter_m = 2 * (L + W);
  const downConductorSpacing_m = lpsSpec.downConductorSpacing_m;
  const minDownConductors =
    downConductorSpacing_m !== null ? Math.ceil(perimeter_m / downConductorSpacing_m) : 0;

  if (input.calculationMode === "reproduction" && input.thunderstormDays_Td === 18) {
    warnings.push(
      "Note: ATL AP report Sec 3.5 cites Td = 29 (Chittoor), while Annexure-A computes with Td = 18 (IS:2309 -> NG = 1.8)."
    );
  }

  const activeList = Array.from(activeClauses);
  const worstCaseVerification = deriveWorstCaseVerification(
    activeList.map((id) => LIGHTNING_PROTECTION_CLAUSE_META[id].verification)
  );

  return {
    inputs: input,
    NG_perKm2Yr,
    AD_m2,
    AD_rounded_m2,
    CD,
    ND_perYr,
    AM_m2,
    NM_perYr,
    PA: PA_unprotected,
    PB: PB_unprotected,
    PB_applied: lpsSpec.PB,
    rt,
    LT,
    rp,
    rf,
    hz,
    LF,
    occupancyFactor: timeAndOccupancy,
    LA,
    LB,
    RA,
    RB,
    RM,
    R1_unprotected,
    R1_withSelectedLps,
    R1_withAppliedLps: R1_withApplied,
    isProtectionStrictlyRequired,
    appliedLpsClass,
    perimeter_m,
    downConductorSpacing_m,
    minDownConductors,
    recommendedMeshSize_m: lpsSpec.meshSize_m,
    rollingSphereRadius_m: lpsSpec.rollingSphereRadius_m,
    activeClauses: activeList,
    worstCaseVerification,
    warnings,
  };
}

// ============================================================================
// UNIFIED DSLP ENGINE + EQUATION TRACE
// ============================================================================

export function computeUnifiedLightningProtection(
  input: LightningUnifiedInput
): LightningUnifiedResult {
  const ieee998 = computeIeee998Dslp(input.ieee998);
  const iec62305 = computeIec62305BuildingRisk(input.iec62305);

  const firstTarget = ieee998.targetResults[0];
  const traceRows: LightningTraceRow[] = [
    {
      key: "ieee998_R0",
      name: "Equivalent Bundle Radius (Primary Target)",
      symbol: "R_0",
      value: firstTarget ? firstTarget.R0_bundle_m : null,
      applicable: Boolean(firstTarget && firstTarget.target.nSubConductors > 1),
      unit: "m",
      clauseRef:
        firstTarget && firstTarget.target.nSubConductors > 2
          ? LIGHTNING_PROTECTION_REGISTRY.ieee998MultiBundleEqRadius
          : LIGHTNING_PROTECTION_REGISTRY.ieee998BundleEqRadius,
      verification:
        firstTarget && firstTarget.target.nSubConductors > 2
          ? "ANALYTICAL_DERIVATION"
          : "VERIFIED",
    },
    {
      key: "ieee998_Rc",
      name: "Corona Radius (Eq. C.1)",
      symbol: "R_c",
      value: firstTarget ? firstTarget.Rc_corona_m : null,
      applicable: Boolean(firstTarget),
      unit: "m",
      clauseRef: LIGHTNING_PROTECTION_REGISTRY.ieee998CoronaRadius,
      verification: "VERIFIED",
    },
    {
      key: "ieee998_Zs",
      name: "Surge Impedance Under Corona",
      symbol: "Z_s",
      value: firstTarget ? firstTarget.Zs_ohm : null,
      applicable: Boolean(firstTarget),
      unit: "Ω",
      clauseRef:
        firstTarget && firstTarget.target.nSubConductors > 1
          ? LIGHTNING_PROTECTION_REGISTRY.ieee998SurgeImpedanceBundle
          : LIGHTNING_PROTECTION_REGISTRY.ieee998SurgeImpedanceSingle,
      verification: "VERIFIED",
    },
    {
      key: "ieee998_Is",
      name: "Allowable Stroke Current",
      symbol: "I_s",
      value: firstTarget ? firstTarget.Is_kA : null,
      applicable: Boolean(firstTarget),
      unit: "kA",
      clauseRef: LIGHTNING_PROTECTION_REGISTRY.ieee998AllowableCurrent,
      verification: "VERIFIED",
    },
    {
      key: "ieee998_S",
      name: "Rolling Sphere Strike Distance",
      symbol: "S",
      value: firstTarget ? firstTarget.S_strikeDistance_m : null,
      applicable: Boolean(firstTarget),
      unit: "m",
      clauseRef:
        ieee998.inputs.shieldingType === "lightning_masts"
          ? LIGHTNING_PROTECTION_REGISTRY.ieee998MastProtectionFactor
          : LIGHTNING_PROTECTION_REGISTRY.ieee998StrikeDistanceRsm,
      verification:
        ieee998.inputs.shieldingType === "lightning_masts"
          ? "ANALYTICAL_DERIVATION"
          : "VERIFIED",
    },
    {
      key: "ieee998_Xmax",
      name: "Max Allowable Shield Separation",
      symbol: "X_max",
      value: firstTarget ? firstTarget.X_maxAllowableSpacing_m : null,
      applicable: Boolean(firstTarget),
      unit: "m",
      clauseRef: LIGHTNING_PROTECTION_REGISTRY.ieee998TwoShieldWiresGeo,
      verification: "VERIFIED",
    },
    {
      key: "iec62305_AD",
      name: "Control Building Collection Area",
      symbol: "A_D",
      value: iec62305.AD_m2,
      applicable: true,
      unit: "m²",
      clauseRef: LIGHTNING_PROTECTION_REGISTRY.iec62305CollectionAreaAd,
      verification: "VERIFIED",
    },
    {
      key: "iec62305_ND",
      name: "Annual Dangerous Events",
      symbol: "N_D",
      value: iec62305.ND_perYr,
      applicable: true,
      unit: "/yr",
      clauseRef: LIGHTNING_PROTECTION_REGISTRY.iec62305DangerousEventsNd,
      verification: "VERIFIED",
    },
    {
      key: "iec62305_R1",
      name: "Total Human Life Risk (Unprotected)",
      symbol: "R_1",
      value: iec62305.R1_unprotected,
      applicable: true,
      unit: "/yr",
      clauseRef:
        IEC62305_LF_TABLE[iec62305.inputs.structureTypeL1Key].isTableC8
          ? LIGHTNING_PROTECTION_REGISTRY.iec62305LfTableC8Mismatch
          : LIGHTNING_PROTECTION_REGISTRY.iec62305RiskComponentRx,
      verification: IEC62305_LF_TABLE[iec62305.inputs.structureTypeL1Key].isTableC8
        ? "APPROXIMATE"
        : "VERIFIED",
    },
    {
      key: "iec62305_down",
      name: "Minimum Down Conductors",
      symbol: "N_dc",
      value: iec62305.minDownConductors,
      applicable: iec62305.appliedLpsClass !== "NONE",
      unit: "Nos.",
      clauseRef: LIGHTNING_PROTECTION_REGISTRY.iec62305DownConductors,
      verification: "VERIFIED",
    },
  ];

  const overallWorstCaseVerification = deriveWorstCaseVerification([
    ieee998.worstCaseVerification,
    iec62305.worstCaseVerification,
  ]);

  return {
    ieee998,
    iec62305,
    traceRows,
    overallWorstCaseVerification,
  };
}
