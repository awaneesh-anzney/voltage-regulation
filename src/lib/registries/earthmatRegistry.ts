import type { ClauseVerificationMeta } from "./airClearancesRegistry";

/**
 * Registry of clauses, formulas, and standard tables for Phase 4:
 * Enhanced Earthmat & Earthing Resistance Design (IEEE Std 80-2000 & CBIP 223)
 * incorporating the 19-page IEEE 80 calculation workbook.
 */
export const EARTHMAT_REGISTRY = {
  // Fault Current & Sequence Impedance Calculations (PDF Section C.1, p. 3, 8, 12)
  earthmatFaultCurrentLg:        "IEEE80_C1_EQ1_SLG_FAULT_VERIFIED",
  earthmatFaultCurrentLlg:       "IEEE80_C1_EQ2_DLG_FAULT_ANALYTICAL_DERIVATION",
  earthmatHvLvImpedanceTransfer: "IEEE80_HV_LV_TX_IMPEDANCE_TRANSFER_VERIFIED",

  // Conductor Thermal Sizing & IEEE 80 Table 1 / Table 2 (PDF p. 1, 3, 8, 9)
  earthmatMaterialTable1:        "IEEE80_TABLE1_2_CONDUCTOR_MATERIALS_VERIFIED",
  earthmatConductorSizingSi:     "IEEE80_EQ3_CONDUCTOR_SIZING_SI_VERIFIED",
  earthmatConductorSizingKcmil:  "IEEE80_EQ4_CONDUCTOR_SIZING_KCMIL_VERIFIED",

  // Surface Layer Derating & Step/Touch Tolerable Criteria (PDF Table 7, Eq. 5–10)
  earthmatSurfaceTable7:         "IEEE80_TABLE7_SURFACE_RESISTIVITIES_VERIFIED",
  earthmatReflectionCs:          "IEEE80_EQ5_EQ6_SURFACE_DERATING_CS_VERIFIED",
  earthmatTolerableStepTouch:    "IEEE80_EQ7_EQ10_STEP_TOUCH_50_70KG_VERIFIED",

  // Sverak Grid Resistance, Grid Current & Table 10 Decrement Factor (PDF Eq. 11–12)
  earthmatSverakRg:              "IEEE80_EQ11_SVERAK_GRID_RESISTANCE_VERIFIED",
  earthmatDecrementFactor:       "IEEE80_TABLE10_EQ79_DECREMENT_DF_VERIFIED",
  earthmatMaxGridCurrent:        "IEEE80_EQ12_MAX_GRID_CURRENT_VERIFIED",

  // Mesh & Step Potentials Including L-Shaped nc/nd & With/Without Rod (PDF Eq. 13–18)
  earthmatGeometricFactors:      "IEEE80_EQ13_EQ15_MESH_NC_ND_VERIFIED",
  earthmatStepVoltageEs:         "IEEE80_EQ16_EQ18_STEP_VOLTAGE_ES_VERIFIED",

  // Legacy Compatibility & Excel Reproduction Quirks / Typo Disclosures
  earthmatDecrementLegacy:       "IEEE80_LEGACY_DF_APPROXIMATE",
  earthmatExcelReproQuirks:      "IEEE80_PDF_WORKBOOK_QUIRKS_APPROXIMATE",
} as const;

export type EarthmatClauseId =
  (typeof EARTHMAT_REGISTRY)[keyof typeof EARTHMAT_REGISTRY];

export interface EarthmatClauseMeta extends Omit<ClauseVerificationMeta, "id"> {
  id: EarthmatClauseId;
}

export const EARTHMAT_CLAUSE_META: Record<EarthmatClauseId, EarthmatClauseMeta> = {
  [EARTHMAT_REGISTRY.earthmatFaultCurrentLg]: {
    id: EARTHMAT_REGISTRY.earthmatFaultCurrentLg,
    standard: "IEEE Std 80-2000",
    reference: "Section C.1 Eq. (1) — Single Line-to-Ground Fault Current",
    verification: "VERIFIED",
    description: "I0 = E / (3Rf + R1 + R2 + R0 + j(X1 + X2 + X0)), symmetrical SLG fault current If = 3I0.",
  },
  [EARTHMAT_REGISTRY.earthmatFaultCurrentLlg]: {
    id: EARTHMAT_REGISTRY.earthmatFaultCurrentLlg,
    standard: "IEEE Std 80-2000",
    reference: "Section C.1 Eq. (2) — Double Line-to-Ground Fault Current (Typo Corrected)",
    verification: "ANALYTICAL_DERIVATION",
    description: "Exact symmetrical-component DLG current with X2*X0 product in denominator (correcting PDF print typo '+(X2+X0)').",
  },
  [EARTHMAT_REGISTRY.earthmatHvLvImpedanceTransfer]: {
    id: EARTHMAT_REGISTRY.earthmatHvLvImpedanceTransfer,
    standard: "IEEE Std 80-2000",
    reference: "Worked Example p. 8/12 — Delta-Wye HV→LV Impedance Transfer",
    verification: "VERIFIED",
    description: "Transfers HV positive/negative sequence system impedance by turns-ratio squared (V_LV / V_HV)^2 + LV transformer Z.",
  },
  [EARTHMAT_REGISTRY.earthmatMaterialTable1]: {
    id: EARTHMAT_REGISTRY.earthmatMaterialTable1,
    standard: "IEEE Std 80-2000",
    reference: "Table 1 & Table 2 — Grounding Conductor Material Constants",
    verification: "VERIFIED",
    description: "All 13 standard conductors including Copper, CCS (40%/30%/20%), Aluminium EC/5005/6201, Al-clad steel, Steel 1020, GI, and SS304 with Kf.",
  },
  [EARTHMAT_REGISTRY.earthmatConductorSizingSi]: {
    id: EARTHMAT_REGISTRY.earthmatConductorSizingSi,
    standard: "IEEE Std 80-2000",
    reference: "Eq. (3) / Eq. 37 — SI Adiabatic Conductor Thermal Sizing",
    verification: "VERIFIED",
    description: "Amm2 = I / sqrt((TCAP*1e-4)/(tc*alpha_r*rho_r) * ln((K0+Tm)/(K0+Ta))) (Value Engineering metric equation).",
  },
  [EARTHMAT_REGISTRY.earthmatConductorSizingKcmil]: {
    id: EARTHMAT_REGISTRY.earthmatConductorSizingKcmil,
    standard: "IEEE Std 80-2000",
    reference: "Eq. (4) — English Circular-Mil Conductor Sizing",
    verification: "VERIFIED",
    description: "Akcmil = I * Kf * sqrt(tc) using Table 2 fusing constant Kf (converted via 0.506707 mm2/kcmil in physics mode).",
  },
  [EARTHMAT_REGISTRY.earthmatSurfaceTable7]: {
    id: EARTHMAT_REGISTRY.earthmatSurfaceTable7,
    standard: "IEEE Std 80-2000",
    reference: "Table 7 — Typical Surface Layer Material Resistivities",
    verification: "VERIFIED",
    description: "11 standard dry/wet substation surfacing rocks, gravel grades (#4, #3, #57, pea), limestone, asphalt, and concrete.",
  },
  [EARTHMAT_REGISTRY.earthmatReflectionCs]: {
    id: EARTHMAT_REGISTRY.earthmatReflectionCs,
    standard: "IEEE Std 80-2000",
    reference: "Eq. (5)–(6) / Eq. 27 — Reflection Factor K & Surface Derating Cs",
    verification: "VERIFIED",
    description: "K = (rho - rho_s)/(rho + rho_s) and Cs = 1 - 0.09*(1 - rho/rho_s)/(2*hs + 0.09).",
  },
  [EARTHMAT_REGISTRY.earthmatTolerableStepTouch]: {
    id: EARTHMAT_REGISTRY.earthmatTolerableStepTouch,
    standard: "IEEE Std 80-2000",
    reference: "Eq. (7)–(10) — Tolerable Step & Touch Potentials (50 kg & 70 kg)",
    verification: "VERIFIED",
    description: "Estep50/70 and Etouch50/70 for both 50 kg (k=0.116) and 70 kg (k=0.157) body weight criteria.",
  },
  [EARTHMAT_REGISTRY.earthmatSverakRg]: {
    id: EARTHMAT_REGISTRY.earthmatSverakRg,
    standard: "IEEE Std 80-2000",
    reference: "Eq. (11) / Eq. 52 — Sverak Substation Grid Resistance (Rg)",
    verification: "VERIFIED",
    description: "Rg = rho * [1/LT + 1/sqrt(20*A) * (1 + 1/(1 + h*sqrt(20/A)))].",
  },
  [EARTHMAT_REGISTRY.earthmatDecrementFactor]: {
    id: EARTHMAT_REGISTRY.earthmatDecrementFactor,
    standard: "IEEE Std 80-2000",
    reference: "Table 10 / Eq. 79 — Decrement Factor (Df = sqrt(1 + (Ta/tf)*(1 - exp(-2*tf/Ta))))",
    verification: "VERIFIED",
    description: "Corrected IEEE 80 Eq. 79 decrement factor matching Table 10 (X/R = 10..40, tf = 0.05..1.0 s).",
  },
  [EARTHMAT_REGISTRY.earthmatMaxGridCurrent]: {
    id: EARTHMAT_REGISTRY.earthmatMaxGridCurrent,
    standard: "IEEE Std 80-2000",
    reference: "Eq. (12) — Maximum Grid Current (IG)",
    verification: "VERIFIED",
    description: "IG = Df * Sf * Cp * 3I0 accounting for fault current split factor and DC offset decrement.",
  },
  [EARTHMAT_REGISTRY.earthmatGeometricFactors]: {
    id: EARTHMAT_REGISTRY.earthmatGeometricFactors,
    standard: "IEEE Std 80-2000",
    reference: "Eq. (13)–(15) — Mesh Voltage Em, Km & Full Geometry Factors (na, nb, nc, nd)",
    verification: "VERIFIED",
    description: "Evaluates full nc = (Lx*Ly/A)^(0.7*A/(Lx*Ly)), nd = Dm/sqrt(Lx^2+Ly^2), Kii, Kh, Km, and LM with/without rods.",
  },
  [EARTHMAT_REGISTRY.earthmatStepVoltageEs]: {
    id: EARTHMAT_REGISTRY.earthmatStepVoltageEs,
    standard: "IEEE Std 80-2000",
    reference: "Eq. (16)–(18) — Step Voltage Es, Ks & Effective Length Ls",
    verification: "VERIFIED",
    description: "Ks spacing factor, Ls = 0.75*Lc + 0.85*LR, and outer-corner step voltage Es.",
  },
  [EARTHMAT_REGISTRY.earthmatDecrementLegacy]: {
    id: EARTHMAT_REGISTRY.earthmatDecrementLegacy,
    standard: "Legacy Earthmat Baseline",
    reference: "Legacy exp(-tf/Ta) Compatibility Mode",
    verification: "APPROXIMATE",
    description: "Preserves earlier engine exp(-tf/Ta) formula or legacy CCS_30 constants for backward-compatible audit tests.",
  },
  [EARTHMAT_REGISTRY.earthmatExcelReproQuirks]: {
    id: EARTHMAT_REGISTRY.earthmatExcelReproQuirks,
    standard: "IEEE 80 Excel Workbook",
    reference: "Workbook Print Quirks (115/220 kV mix, L-cutout override, swapped Km/50kg labels)",
    verification: "APPROXIMATE",
    description: "Reproduces worked Excel sheet outputs (Em 1021.50 V / 631.08 V, Rg 0.52 Ω) with explicit typo/override disclosures.",
  },
};
