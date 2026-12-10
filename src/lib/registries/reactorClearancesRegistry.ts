import type { ClauseVerificationMeta } from "./airClearancesRegistry";

/**
 * Registry of clauses, formulas, and engineering rules for Phase 3:
 * Air Core Reactors — Magnetic Clearances, Electrical Connection & Support Grounding
 * (Trench Limited Technical Paper by D. Caverly et al. & IEEE C57.16 / IEC 60076-6).
 */
export const REACTOR_CLEARANCES_REGISTRY = {
  // Electromagnetic Theory — Verified directly from Trench Paper pp. 4–8
  reactorFarFieldDipole:        "TRENCH_EQ2_EQ4_FAR_FIELD_DIPOLE_VERIFIED",
  reactorSkinDepth:             "TRENCH_EQ5_SKIN_DEPTH_VERIFIED",
  reactorEddyLossThinPlate:     "TRENCH_EQ6_EDDY_LOSS_PLATE_VERIFIED",
  reactorFaradayLoopEmf:        "TRENCH_EQ7_EQ10_LOOP_EMF_VERIFIED",
  reactorLorentzVirtualWork:    "TRENCH_EQ11_EQ20_SC_VIBRATION_VERIFIED",

  // Clearances & Standards — Verified from Trench Paper pp. 8–10, 15–19 & IEEE C57.16
  reactorMagneticMc1Mc2:        "TRENCH_FIG6_MC1_MC2_CLEARANCES_VERIFIED",
  reactorVentilationClearance:  "TRENCH_FIG6_VENTILATION_1_5T_VERIFIED",
  reactorUnfencedElevation:     "TRENCH_SEC33_ELEVATION_2600MM_VERIFIED",
  reactorTerminalTempIeeeC5716: "IEEEC5716_TABLE5_TERMINAL_TEMP_VERIFIED",
  reactorHeatSinkAmpacity:      "TRENCH_SEC31_HEATSINK_AMPACITY_VERIFIED",
  reactorSupportGrounding:      "TRENCH_FIG21_SINGLE_POINT_GROUNDING_VERIFIED",
  reactorFenceSectionalizing:   "TRENCH_FIG19_FENCE_SECTIONALIZING_VERIFIED",

  // Guardrails, Analytical Derivations & Approximations
  reactorNearFieldGuard:        "TRENCH_EQ2_NEAR_FIELD_APPROXIMATE",
  reactorLoopInductanceModel:   "TRENCH_CASE_STUDY_LOOP_L_ANALYTICAL_DERIVATION",
  reactorFlagLossOptimization:  "TRENCH_FIG9_FLAG_THICKNESS_APPROXIMATE",
} as const;

export type ReactorClearancesClauseId =
  (typeof REACTOR_CLEARANCES_REGISTRY)[keyof typeof REACTOR_CLEARANCES_REGISTRY];

export interface ReactorClauseMeta extends Omit<ClauseVerificationMeta, "id"> {
  id: ReactorClearancesClauseId;
}

export const REACTOR_CLEARANCES_CLAUSE_META: Record<
  ReactorClearancesClauseId,
  ReactorClauseMeta
> = {
  [REACTOR_CLEARANCES_REGISTRY.reactorFarFieldDipole]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorFarFieldDipole,
    standard: "Trench Technical Paper",
    reference: "Eq. (2)–(4) — Stray Magnetic Field Dipole",
    verification: "VERIFIED",
    description: "Far-field loop approximation |B| = (μ0·n·I·D²)/(8r³)·f(θ), valid for Lw < 3D and r > 3D.",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorSkinDepth]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorSkinDepth,
    standard: "Trench Technical Paper",
    reference: "Eq. (5) — Skin / Penetration Depth δ",
    verification: "VERIFIED",
    description: "δ = sqrt(2 / (ω·κ·μ)); yields 14.8 mm at 50 Hz and 13.5 mm at 60 Hz for Al @ 100°C.",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorEddyLossThinPlate]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorEddyLossThinPlate,
    standard: "Trench Technical Paper",
    reference: "Eq. (6) — Thin Non-Magnetic Plate Eddy Loss",
    verification: "VERIFIED",
    description: "Specific loss p = B²γ³h / (6·μ0²·κ·δ) for non-magnetic plates with d < δ (95 W/m example).",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorFaradayLoopEmf]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorFaradayLoopEmf,
    standard: "Trench Technical Paper",
    reference: "Eq. (7)–(10) — Closed-Loop Induced Current",
    verification: "VERIFIED",
    description: "Faraday flux linkage EMF = ω·B_perp·A and loop current |I| = |EMF / Z_loop|.",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorLorentzVirtualWork]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorLorentzVirtualWork,
    standard: "Trench Technical Paper",
    reference: "Eq. (11)–(20) — SC Force & 2f Vibration",
    verification: "VERIFIED",
    description: "Electromagnetic force Fx = 0.5·I²·(dL/dx) oscillating at 2f (100 Hz or 120 Hz).",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorMagneticMc1Mc2]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorMagneticMc1Mc2,
    standard: "Trench Technical Paper",
    reference: "Section II / Fig. 6 — MC1 & MC2 Guidelines",
    verification: "VERIFIED",
    description: "Rule-of-thumb magnetic clearances: MC1 ≈ 0.5×OD (non-loop) and MC2 ≈ 1.0×OD (closed loops).",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorVentilationClearance]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorVentilationClearance,
    standard: "Trench Technical Paper",
    reference: "Fig. 6 — Ventilation Clearance 1.5T",
    verification: "VERIFIED",
    description: "Minimum unobstructed vertical airflow clearance ≈ 1.5 × radial winding thickness T.",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorUnfencedElevation]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorUnfencedElevation,
    standard: "Trench Technical Paper",
    reference: "Section III.3 — Unfenced Live-Part Elevation",
    verification: "VERIFIED",
    description: "Minimum elevation of live reactor base insulators >= 2600 mm (8'6\") above grade if unfenced.",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorTerminalTempIeeeC5716]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorTerminalTempIeeeC5716,
    standard: "IEEE C57.16-2011 / IEC 60076-6",
    reference: "Table 5 / Table 1 — Terminal Temp Limits",
    verification: "VERIFIED",
    description: "Max terminal temps at <=40°C ambient: 90°C bare, 105°C tin-coated, 115°C silver/nickel-coated.",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorHeatSinkAmpacity]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorHeatSinkAmpacity,
    standard: "Trench Technical Paper",
    reference: "Section III.1 — Last 10 ft Heat-Sink Sizing",
    verification: "VERIFIED",
    description: "Cable MCM >= 2 × I_rated; Bus-bar current density J <= 500 A/in² (0.775 A/mm²).",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorSupportGrounding]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorSupportGrounding,
    standard: "Trench Technical Paper",
    reference: "Fig. 20–21 — Support Stand Grounding",
    verification: "VERIFIED",
    description: "Single-point star or daisy-chain base grounding (never closed loop) and radial arms.",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorFenceSectionalizing]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorFenceSectionalizing,
    standard: "Trench Technical Paper / IEEE 80",
    reference: "Fig. 19 — Sectionalized Fence & Rebar Isolation",
    verification: "VERIFIED",
    description: "Double corner posts, 5–15 m sectional grounding (1 point/section), insulated rebar / fiberglass mesh.",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorNearFieldGuard]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorNearFieldGuard,
    standard: "Trench Technical Paper",
    reference: "Eq. (2) Near-Field Guard (r <= 3D or Lw >= 3D)",
    verification: "APPROXIMATE",
    description: "Dipole equation evaluated inside r <= 3D near-field region; exact magnitude requires 2D/3D FEM.",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorLoopInductanceModel]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorLoopInductanceModel,
    standard: "Trench Case Study / Electromagnetics",
    reference: "2-Wire Rectangular Loop Inductance",
    verification: "ANALYTICAL_DERIVATION",
    description: "Analytical 2-wire loop inductance L = (μ0/π)·ln(s/r_c)·l used to estimate induced loop current.",
  },
  [REACTOR_CLEARANCES_REGISTRY.reactorFlagLossOptimization]: {
    id: REACTOR_CLEARANCES_REGISTRY.reactorFlagLossOptimization,
    standard: "Trench Technical Paper",
    reference: "Fig. 9–10 — Connector Flag Optimization",
    verification: "APPROXIMATE",
    description: "Combined I²R + Eq. (6) eddy loss trend across flag thickness (minimum loss near 12 mm / 0.5 in).",
  },
};
