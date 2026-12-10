import type { VerificationTag } from "../types/verification";

/**
 * Registry of all clauses, standard formulas, and fallback tables used in the
 * Air Clearances & Insulation Coordination module.
 */
export const AIR_CLEARANCES_REGISTRY = {
  // BS EN 50341-1:2012 — Verified directly from pp. 178-179 (Table E.5 & Section E.4.1)
  enFastFrontDel:         "EN50341_TABLE_E5_FAST_FRONT_DEL_VERIFIED",
  enFastFrontDelString:   "EN50341_TABLE_E5_FAST_FRONT_STRING_VERIFIED",
  enFastFrontDpp:         "EN50341_TABLE_E5_FAST_FRONT_DPP_VERIFIED",
  enFastFrontGapFactor:   "EN50341_TABLE_E5_KG_FF_VERIFIED",
  enSlowFrontDel:         "EN50341_TABLE_E5_SLOW_FRONT_DEL_VERIFIED",
  enSlowFrontDpp:         "EN50341_TABLE_E5_SLOW_FRONT_DPP_VERIFIED",
  enPowerFreqPe:          "EN50341_TABLE_E5_50HZ_PE_VERIFIED",
  enPowerFreqPp:          "EN50341_TABLE_E5_50HZ_PP_VERIFIED",
  enPowerFreqGapFactor:   "EN50341_TABLE_E5_KG_PF_VERIFIED",
  enGapFactorsTableE4:    "EN50341_TABLE_E4_GAP_FACTORS_VERIFIED",
  enKaSpotTableE2:        "EN50341_TABLE_E2_SPOT_KA_VERIFIED",

  // Missing EN 50341 Tables — Analytical derivations / approximations from IEC 60071-2
  iecAltitudeFormulaKa:   "IEC60071_ALTITUDE_KA_ANALYTICAL_DERIVATION",
  iecSlowFrontExponentM:  "IEC60071_FIG9_SLOW_FRONT_M_APPROXIMATE",
  iecKcsDefault:          "IEC60071_KCS_DEFAULT_ANALYTICAL_DERIVATION",
  enInsulatorGapFactor:   "EN50341_KG_FF_IS_DEFAULT_APPROXIMATE",

  // IEEE Std 1427-2020 Annex B — Verified directly from Tutorial Session 4 slides
  ieeeTravelTime:         "IEEE1427_ANNEX_B_TRAVEL_TIME_VERIFIED",
  ieeePowerFreqBias:      "IEEE1427_ANNEX_B_VPF_VERIFIED",
  ieeeSurgeSteepness:     "IEEE1427_ANNEX_B_STEEPNESS_VERIFIED",
  ieeeConductorKsTable:   "IEEE1427_TABLE_B5_KS_VERIFIED",
  ieeeTimeToCrest:        "IEEE1427_ANNEX_B_TT_VERIFIED",
  ieeeBilNonSelfRestoring:"IEEE1427_ANNEX_B_BIL_NON_SELF_VERIFIED",
  ieeeBilSelfRestoring:   "IEEE1427_ANNEX_B_BIL_SELF_VERIFIED",
  ieeeAirDensityDelta:    "IEEE1427_ANNEX_B_DELTA_VERIFIED",
  ieeeBilClearancePg:     "IEEE1427_EQ3_BIL_SPG_VERIFIED",
  ieeeBilClearancePp:     "IEEE1427_ANNEX_B_BIL_SPP_VERIFIED",
  ieeeBslStatistical:     "IEEE1427_ANNEX_B_BSL_STAT_VERIFIED",
  ieeePhasePhaseCFOp:     "IEEE1427_ANNEX_B_CFOP_VERIFIED",
  ieeeGalletPpEq13:       "IEEE1427_EQ13_GALLET_SPP_VERIFIED",

  // IEEE 1427 / Hileman missing excerpt items & discrepancy handling
  ieeeGalletPgEq7:        "IEEE1427_EQ7_GALLET_SPG_ANALYTICAL_DERIVATION",
  ieeeAltitudeModeRepro:  "IEEE1427_SLIDE23_ALTITUDE_REPRO_APPROXIMATE",
  hilemanTravelingWave:   "HILEMAN_TRAVELING_WAVE_ET_EB_ANALYTICAL_DERIVATION",
  ieeeTableB8Defaults:    "IEEE1427_TABLE_B8_GAP_DEFAULTS_ANALYTICAL_DERIVATION",

  // CEA Schedule-2 Regulatory Benchmark
  ceaSchedule2:           "CEA_SCHEDULE_2_CLEARANCES_VERIFIED",
} as const;

export type AirClearancesClauseId =
  (typeof AIR_CLEARANCES_REGISTRY)[keyof typeof AIR_CLEARANCES_REGISTRY];

export interface ClauseVerificationMeta {
  id: AirClearancesClauseId;
  standard: string;
  reference: string;
  verification: VerificationTag;
  description: string;
}

export const AIR_CLEARANCES_CLAUSE_META: Record<AirClearancesClauseId, ClauseVerificationMeta> = {
  [AIR_CLEARANCES_REGISTRY.enFastFrontDel]: {
    id: AIR_CLEARANCES_REGISTRY.enFastFrontDel,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.5 — Fast-Front Del",
    verification: "VERIFIED",
    description: "Fast-front phase-to-earth minimum air clearance using U90%_ff_is.",
  },
  [AIR_CLEARANCES_REGISTRY.enFastFrontDelString]: {
    id: AIR_CLEARANCES_REGISTRY.enFastFrontDelString,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.5 — Fast-Front Del (Insulator String)",
    verification: "VERIFIED",
    description: "Fast-front phase-to-earth air clearance derived from insulator string length d_is.",
  },
  [AIR_CLEARANCES_REGISTRY.enFastFrontDpp]: {
    id: AIR_CLEARANCES_REGISTRY.enFastFrontDpp,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.5 — Fast-Front Dpp",
    verification: "VERIFIED",
    description: "Fast-front phase-to-phase minimum air clearance (1.2× U90%_ff_is).",
  },
  [AIR_CLEARANCES_REGISTRY.enFastFrontGapFactor]: {
    id: AIR_CLEARANCES_REGISTRY.enFastFrontGapFactor,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.5 — Kg_ff",
    verification: "VERIFIED",
    description: "Lightning impulse gap factor Kg_ff = 0.74 + 0.26 × Kg_sf.",
  },
  [AIR_CLEARANCES_REGISTRY.enSlowFrontDel]: {
    id: AIR_CLEARANCES_REGISTRY.enSlowFrontDel,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.5 — Slow-Front Del",
    verification: "VERIFIED",
    description: "Slow-front (switching) phase-to-earth exponential clearance formula.",
  },
  [AIR_CLEARANCES_REGISTRY.enSlowFrontDpp]: {
    id: AIR_CLEARANCES_REGISTRY.enSlowFrontDpp,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.5 — Slow-Front Dpp",
    verification: "VERIFIED",
    description: "Slow-front (switching) phase-to-phase exponential clearance formula.",
  },
  [AIR_CLEARANCES_REGISTRY.enPowerFreqPe]: {
    id: AIR_CLEARANCES_REGISTRY.enPowerFreqPe,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.5 — Power Frequency D50Hz_p_e",
    verification: "VERIFIED",
    description: "Power-frequency phase-to-earth minimum air clearance.",
  },
  [AIR_CLEARANCES_REGISTRY.enPowerFreqPp]: {
    id: AIR_CLEARANCES_REGISTRY.enPowerFreqPp,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.5 — Power Frequency D50Hz_p_p",
    verification: "VERIFIED",
    description: "Power-frequency phase-to-phase minimum air clearance.",
  },
  [AIR_CLEARANCES_REGISTRY.enPowerFreqGapFactor]: {
    id: AIR_CLEARANCES_REGISTRY.enPowerFreqGapFactor,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.5 — Kg_pf",
    verification: "VERIFIED",
    description: "Power-frequency gap factor Kg_pf = 1.35×Kg_sf - 0.35×Kg_sf².",
  },
  [AIR_CLEARANCES_REGISTRY.enGapFactorsTableE4]: {
    id: AIR_CLEARANCES_REGISTRY.enGapFactorsTableE4,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.4 (p. 179)",
    verification: "VERIFIED",
    description: "Switching impulse gap factors Kg_sf (1.30, 1.25, 1.45, 1.60).",
  },
  [AIR_CLEARANCES_REGISTRY.enKaSpotTableE2]: {
    id: AIR_CLEARANCES_REGISTRY.enKaSpotTableE2,
    standard: "BS EN 50341-1:2012",
    reference: "Section E.4.1 / Table E.2 (1000 m)",
    verification: "VERIFIED",
    description: "Spot atmospheric factors at 1000 m (0.946, 0.959, 0.938) verified from p. 179.",
  },
  [AIR_CLEARANCES_REGISTRY.iecAltitudeFormulaKa]: {
    id: AIR_CLEARANCES_REGISTRY.iecAltitudeFormulaKa,
    standard: "IEC 60071-2",
    reference: "Altitude Factor ka = exp(-m × H / 8150)",
    verification: "ANALYTICAL_DERIVATION",
    description: "Analytical IEC 60071-2 altitude derating used when full Table E.2 is not provided.",
  },
  [AIR_CLEARANCES_REGISTRY.iecSlowFrontExponentM]: {
    id: AIR_CLEARANCES_REGISTRY.iecSlowFrontExponentM,
    standard: "IEC 60071-2",
    reference: "Fig. 9 Empirical Curve Fit",
    verification: "APPROXIMATE",
    description: "Empirical approximation of altitude exponent m for air gaps when Table E.2 is absent.",
  },
  [AIR_CLEARANCES_REGISTRY.iecKcsDefault]: {
    id: AIR_CLEARANCES_REGISTRY.iecKcsDefault,
    standard: "IEC 60071-2 / EN 50341-1",
    reference: "Table E.3 Statistical Factor Kcs",
    verification: "ANALYTICAL_DERIVATION",
    description: "Standard statistical co-ordination factor default Kcs = 1.05 (Table E.3 not in PDF excerpt).",
  },
  [AIR_CLEARANCES_REGISTRY.enInsulatorGapFactor]: {
    id: AIR_CLEARANCES_REGISTRY.enInsulatorGapFactor,
    standard: "BS EN 50341-1:2012",
    reference: "Table E.5 — Kg_ff_is default",
    verification: "APPROXIMATE",
    description: "Typical cap-and-pin insulator string lightning gap factor (1.08) pending string datasheet.",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeTravelTime]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeTravelTime,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Table B.1",
    verification: "VERIFIED",
    description: "Surge propagation time T = Distance / 300 m/µs.",
  },
  [AIR_CLEARANCES_REGISTRY.ieeePowerFreqBias]: {
    id: AIR_CLEARANCES_REGISTRY.ieeePowerFreqBias,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Power Frequency Voltage Bias",
    verification: "VERIFIED",
    description: "V_PF = sqrt(2/3) × kV_LL × KPF (KPF = 0.7 horizontal/unknown, 0.4 vertical).",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeSurgeSteepness]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeSurgeSteepness,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Incoming Surge Steepness",
    verification: "VERIFIED",
    description: "S = round(Ks / dm) with dm = 1 / (BFR × MTBS).",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeConductorKsTable]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeConductorKsTable,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Table B.5",
    verification: "VERIFIED",
    description: "Bundle steepness constant Ks (700, 1000, 1700, 2500).",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeTimeToCrest]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeTimeToCrest,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Transformer Crest Time tT",
    verification: "VERIFIED",
    description: "tT = pi × sqrt((TA+TT)(Z×CT + TT + TA)) + EA/S (with Z×CT converted to µs).",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeBilNonSelfRestoring]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeBilNonSelfRestoring,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Non-Self-Restoring BIL",
    verification: "VERIFIED",
    description: "Transformer internal BIL determination with safety factor SF (1.20) and tT <= 3.0 µs boundary.",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeBilSelfRestoring]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeBilSelfRestoring,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Self-Restoring BIL",
    verification: "VERIFIED",
    description: "External air/bushing BIL with relative air density altitude correction delta.",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeAirDensityDelta]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeAirDensityDelta,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Air Density Factor delta",
    verification: "VERIFIED",
    description: "Relative air density delta = exp(-A / 8.6) with elevation A in km.",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeBilClearancePg]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeBilClearancePg,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Eq. (3) BIL P-G Clearance",
    verification: "VERIFIED",
    description: "Minimum phase-to-ground clearance based on BIL: Sp-g = BIL / 526.",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeBilClearancePp]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeBilClearancePp,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — BIL P-P Clearance",
    verification: "VERIFIED",
    description: "Minimum phase-to-phase clearance based on BIL: Sp-p = 1.1 × Sp-g.",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeBslStatistical]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeBslStatistical,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Statistical CFO & BSL",
    verification: "VERIFIED",
    description: "V3 = CFO - 3σ and BSL (10% flashover) = CFO × (1 - 1.28 × σ/CFO).",
  },
  [AIR_CLEARANCES_REGISTRY.ieeePhasePhaseCFOp]: {
    id: AIR_CLEARANCES_REGISTRY.ieeePhasePhaseCFOp,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Phase-to-Phase CFOp",
    verification: "VERIFIED",
    description: "CFOp = CFO0 / (1 - α × (1 - KL)) (fixing tutorial slide typo σ -> α).",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeGalletPpEq13]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeGalletPpEq13,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Eq. (13) Gallet P-P",
    verification: "VERIFIED",
    description: "Phase-to-phase switching clearance Sp-p = 8 / (3400×Kg×δ^m / CFOp-p - 1) with Kg = 1.35.",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeGalletPgEq7]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeGalletPgEq7,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Eq. (7) Gallet P-G",
    verification: "ANALYTICAL_DERIVATION",
    description: "Phase-to-ground Gallet equation reconstructed from Eq. (13) form & verified at sea level (1.34 m).",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeAltitudeModeRepro]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeAltitudeModeRepro,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Slide 23/26 Altitude Factors",
    verification: "APPROXIMATE",
    description: "Reproduction mode applies tutorial effective altitude factors (0.820 p-g, 0.811 p-p) to match 1.69 m & 1.98 m.",
  },
  [AIR_CLEARANCES_REGISTRY.hilemanTravelingWave]: {
    id: AIR_CLEARANCES_REGISTRY.hilemanTravelingWave,
    standard: "A.R. Hileman (1999) / IEEE 1427",
    reference: "Traveling-Wave Arrester Reflection",
    verification: "ANALYTICAL_DERIVATION",
    description: "Analytical estimate for surge voltages Et, Eb, Ej when Table B.3 / EMTP values are not supplied.",
  },
  [AIR_CLEARANCES_REGISTRY.ieeeTableB8Defaults]: {
    id: AIR_CLEARANCES_REGISTRY.ieeeTableB8Defaults,
    standard: "IEEE Std 1427-2020",
    reference: "Annex B — Table B.8 Gap Factors",
    verification: "ANALYTICAL_DERIVATION",
    description: "Standard substation gap defaults (Kg_pg=1.30, Kg_pp=1.35, KL=0.67, alpha=0.50).",
  },
  [AIR_CLEARANCES_REGISTRY.ceaSchedule2]: {
    id: AIR_CLEARANCES_REGISTRY.ceaSchedule2,
    standard: "CEA Schedule-2",
    reference: "Substation Clearances Clause 4.1(i)",
    verification: "VERIFIED",
    description: "Statutory CEA Schedule-2 minimum switchyard air clearances.",
  },
};
