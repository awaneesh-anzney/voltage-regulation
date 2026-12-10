import type { ClauseVerificationMeta } from "./airClearancesRegistry";

/**
 * Registry of clauses, formulas, and standard tables for Phase 2:
 * Direct Stroke Lightning Protection (IEEE Std 998-1996 / R2002) &
 * Building Lightning Risk Assessment (IEC 62305-2:2010 / IEC 62305-3).
 */
export const LIGHTNING_PROTECTION_REGISTRY = {
  // IEEE Std 998-1996 (R2002) — Verified directly from 400 kV Gilgel Gibe II DSLP PDF
  ieee998BundleEqRadius:        "IEEE998_EQ_C5_BUNDLE_RADIUS_VERIFIED",
  ieee998CoronaRadius:          "IEEE998_EQ_C1_CORONA_RADIUS_VERIFIED",
  ieee998SurgeImpedanceBundle:  "IEEE998_EQ_C7_ZS_BUNDLE_VERIFIED",
  ieee998SurgeImpedanceSingle:  "IEEE998_EQ_C7_ZS_SINGLE_VERIFIED",
  ieee998AllowableCurrent:      "IEEE998_EQ_5_2A_IS_VERIFIED",
  ieee998StrikeDistanceRsm:     "IEEE998_EQ_5_1B_STRIKE_DISTANCE_VERIFIED",
  ieee998TwoShieldWiresGeo:     "IEEE998_TWO_SHIELD_WIRES_GEOMETRY_VERIFIED",

  // IEEE Std 998 Extensions (Masts, Outer Zone, Multi-Bundle, Sag) — Analytical Derivations
  ieee998MultiBundleEqRadius:   "IEEE998_MULTI_BUNDLE_R0_ANALYTICAL_DERIVATION",
  ieee998MastProtectionFactor:  "IEEE998_MAST_FACTOR_K12_ANALYTICAL_DERIVATION",
  ieee998OuterReachGeometry:    "IEEE998_OUTER_REACH_ZONE_ANALYTICAL_DERIVATION",
  ieee998MultiMastDiagonal:     "IEEE998_FOUR_MAST_DIAGONAL_ANALYTICAL_DERIVATION",

  // IEC 62305-2:2010 & IEC 62305-3 — Verified directly from ATL AP 23-page DSLP PDF
  iec62305FlashDensity:         "IEC62305_EQ_A1_NG_VERIFIED",
  iec62305CollectionAreaAd:     "IEC62305_EQ_A2_AD_VERIFIED",
  iec62305DangerousEventsNd:    "IEC62305_EQ_A4_ND_VERIFIED",
  iec62305NearEventsNm:         "IEC62305_EQ_A6_A7_NM_VERIFIED",
  iec62305AdjacentEventsNdj:    "IEC62305_EQ_A5_NDJ_VERIFIED",
  iec62305ProbabilityPa:        "IEC62305_EQ_B1_PA_VERIFIED",
  iec62305ProbabilityPc:        "IEC62305_EQ_B2_PC_VERIFIED",
  iec62305LossShockLa:          "IEC62305_EQ_C1_LA_VERIFIED",
  iec62305LossPhysicalLb:       "IEC62305_EQ_C3_LB_VERIFIED",
  iec62305RiskComponentRx:      "IEC62305_EQ_5_RX_VERIFIED",
  iec62305TolerableRiskRt:       "IEC62305_TABLE_4_RT_VERIFIED",
  iec62305DownConductors:       "IEC62305_3_TABLE_4_DOWN_CONDUCTORS_VERIFIED",

  // IEC 62305 Reproduction Quirk / Discrepancy
  iec62305LfTableC8Mismatch:    "IEC62305_LF_TABLE_C8_REPRO_APPROXIMATE",
} as const;

export type LightningProtectionClauseId =
  (typeof LIGHTNING_PROTECTION_REGISTRY)[keyof typeof LIGHTNING_PROTECTION_REGISTRY];

export interface LightningClauseMeta extends Omit<ClauseVerificationMeta, "id"> {
  id: LightningProtectionClauseId;
}

export const LIGHTNING_PROTECTION_CLAUSE_META: Record<
  LightningProtectionClauseId,
  LightningClauseMeta
> = {
  [LIGHTNING_PROTECTION_REGISTRY.ieee998BundleEqRadius]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998BundleEqRadius,
    standard: "IEEE Std 998-1996",
    reference: "Eq. C.5 — Twin Bundle Equivalent Radius",
    verification: "VERIFIED",
    description: "Equivalent geometric radius R0 = sqrt(r × l) for twin sub-conductor bundles.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.ieee998CoronaRadius]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998CoronaRadius,
    standard: "IEEE Std 998-1996",
    reference: "Eq. C.1 — Corona Radius Rc",
    verification: "VERIFIED",
    description: "Implicit corona radius equation Rc × ln(2h / Rc) = Vc / E0 solved iteratively.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.ieee998SurgeImpedanceBundle]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998SurgeImpedanceBundle,
    standard: "IEEE Std 998-1996",
    reference: "Eq. C.7 — Bundle Surge Impedance Zs",
    verification: "VERIFIED",
    description: "Surge impedance under corona Zs = 60 × sqrt(ln(2h/R'c) × ln(2h/R0)).",
  },
  [LIGHTNING_PROTECTION_REGISTRY.ieee998SurgeImpedanceSingle]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998SurgeImpedanceSingle,
    standard: "IEEE Std 998-1996",
    reference: "Eq. C.7 — Single Conductor Surge Impedance Zs",
    verification: "VERIFIED",
    description: "Single/tubular surge impedance under corona Zs = 60 × sqrt(ln(2h/Rc) × ln(2h/r)).",
  },
  [LIGHTNING_PROTECTION_REGISTRY.ieee998AllowableCurrent]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998AllowableCurrent,
    standard: "IEEE Std 998-1996",
    reference: "Eq. 5-2A — Allowable Stroke Current Is",
    verification: "VERIFIED",
    description: "Critical return stroke current Is = 2.2 × BIL / Zs.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.ieee998StrikeDistanceRsm]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998StrikeDistanceRsm,
    standard: "IEEE Std 998-1996",
    reference: "Eq. 5-1B — Rolling Sphere Radius S",
    verification: "VERIFIED",
    description: "Strike distance / rolling sphere radius S = 8 × k × Is^0.65 (k=1.0 shield wire).",
  },
  [LIGHTNING_PROTECTION_REGISTRY.ieee998TwoShieldWiresGeo]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998TwoShieldWiresGeo,
    standard: "IEEE Std 998-1996",
    reference: "Combined Protection by Two Shield Wires",
    verification: "VERIFIED",
    description: "Max horizontal wire separation X = 2 × sqrt(S² - (S - (H - A))²).",
  },
  [LIGHTNING_PROTECTION_REGISTRY.ieee998MultiBundleEqRadius]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998MultiBundleEqRadius,
    standard: "IEEE Std 998-1996",
    reference: "Eq. C.5 Generalized — N-Conductor Bundle",
    verification: "ANALYTICAL_DERIVATION",
    description: "Generalized equivalent bundle radius R0 = (n × r × Rb^(n-1))^(1/n) for n >= 3 bundles.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.ieee998MastProtectionFactor]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998MastProtectionFactor,
    standard: "IEEE Std 998-1996",
    reference: "Lightning Mast Factor k = 1.2",
    verification: "ANALYTICAL_DERIVATION",
    description: "Rolling sphere mast termination factor k = 1.2 for single/multi-mast geometries.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.ieee998OuterReachGeometry]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998OuterReachGeometry,
    standard: "IEEE Std 998-1996",
    reference: "Outer Zone Ground-Tangent Reach",
    verification: "ANALYTICAL_DERIVATION",
    description: "Outer protection reach x_reach = sqrt(S²-(S-H)²) - sqrt(S²-(S-A)²).",
  },
  [LIGHTNING_PROTECTION_REGISTRY.ieee998MultiMastDiagonal]: {
    id: LIGHTNING_PROTECTION_REGISTRY.ieee998MultiMastDiagonal,
    standard: "IEEE Std 998-1996",
    reference: "4-Mast Rectangular Bay Diagonal Check",
    verification: "ANALYTICAL_DERIVATION",
    description: "Protected height at diagonal center of 4 masts: A_max = H - S + sqrt(S² - (D_diag/2)²).",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305FlashDensity]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305FlashDensity,
    standard: "IEC 62305-2:2010",
    reference: "Eq. A.1 — Ground Flash Density NG",
    verification: "VERIFIED",
    description: "Lightning ground flash density NG = 0.1 × TD (flashes/km²/year).",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305CollectionAreaAd]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305CollectionAreaAd,
    standard: "IEC 62305-2:2010",
    reference: "Eq. A.2 — Structure Collection Area AD",
    verification: "VERIFIED",
    description: "Rectangular structure collection area AD = (L×W) + 6H(L+W) + 9πH².",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305DangerousEventsNd]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305DangerousEventsNd,
    standard: "IEC 62305-2:2010",
    reference: "Eq. A.4 & Table A.1 — Dangerous Events ND",
    verification: "VERIFIED",
    description: "Annual dangerous flashes to structure ND = NG × AD × CD × 10^-6.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305NearEventsNm]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305NearEventsNm,
    standard: "IEC 62305-2:2010",
    reference: "Eq. A.6 & A.7 — Near-Structure Events NM",
    verification: "VERIFIED",
    description: "Annual flashes near structure within 500 m: AM = 2×500×(L+W) + π×500².",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305AdjacentEventsNdj]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305AdjacentEventsNdj,
    standard: "IEC 62305-2:2010",
    reference: "Eq. A.5 — Adjacent Structure Events NDJ",
    verification: "VERIFIED",
    description: "Dangerous events at far-end connected structure NDJ = NG × ADJ × CDJ × CT × 10^-6.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305ProbabilityPa]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305ProbabilityPa,
    standard: "IEC 62305-2:2010",
    reference: "Eq. B.1 & Table B.2 — Shock Probability PA",
    verification: "VERIFIED",
    description: "Probability of electric shock injury PA = PTA × PB.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305ProbabilityPc]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305ProbabilityPc,
    standard: "IEC 62305-2:2010",
    reference: "Eq. B.2 — Internal System Failure PC",
    verification: "VERIFIED",
    description: "Probability of LEMP internal system failure PC = PSPD × CLD.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305LossShockLa]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305LossShockLa,
    standard: "IEC 62305-2:2010",
    reference: "Eq. C.1 & Tables C.2/C.3 — Shock Loss LA",
    verification: "VERIFIED",
    description: "Consequent loss due to touch/step shock LA = rt × LT × (nz/nt) × (tz/8760).",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305LossPhysicalLb]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305LossPhysicalLb,
    standard: "IEC 62305-2:2010",
    reference: "Eq. C.3 & Tables C.4/C.5/C.6 — Physical Loss LB",
    verification: "VERIFIED",
    description: "Consequent loss due to physical damage LB = rp × rf × hz × LF × (nz/nt) × (tz/8760).",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305RiskComponentRx]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305RiskComponentRx,
    standard: "IEC 62305-2:2010",
    reference: "Cl. 6.1 Eq. 5 — Risk Evaluation R1",
    verification: "VERIFIED",
    description: "Partial risk RX = NX × PX × LX and total risk comparison against RT.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305TolerableRiskRt]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305TolerableRiskRt,
    standard: "IEC 62305-2:2010",
    reference: "Table 4 — Tolerable Risk RT",
    verification: "VERIFIED",
    description: "Typical tolerable risks: L1=10^-5, L2=10^-3, L3=10^-4, L4=10^-3.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305DownConductors]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305DownConductors,
    standard: "IEC 62305-3",
    reference: "Cl. 5.3 Table 4 — Down Conductors & LPS Mesh",
    verification: "VERIFIED",
    description: "Minimum down-conductors = ceil(Perimeter / Spacing) for Class I–IV LPS.",
  },
  [LIGHTNING_PROTECTION_REGISTRY.iec62305LfTableC8Mismatch]: {
    id: LIGHTNING_PROTECTION_REGISTRY.iec62305LfTableC8Mismatch,
    standard: "IEC 62305-2:2010",
    reference: "EPC Report LF = 0.1 (Table C.8 L2 value used for L1)",
    verification: "APPROXIMATE",
    description: "Reproduction mode mirrors EPC report LF=0.1 (Table C.8 power supply); strict L1 Table C.2 uses 0.02 (industrial) or 0.01 (others).",
  },
};
