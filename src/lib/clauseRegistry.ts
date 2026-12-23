// ⚠️ FROZEN — PHASE 1 STATE (as of Step 6a audit)
// All values below are INTERNAL PLACEHOLDER IDs, not real IEC 60865-1 clause/equation numbers.
// They exist so the codebase has a consistent way to reference "where a formula conceptually
// comes from" without asserting a citation we cannot verify.
//
// DO NOT bind these to real clause numbers without:
//   1. Access to a clean/paid copy of IEC 60865-1 (edition explicitly noted, e.g. :2011 or :2020)
//   2. Cross-checking each formula against the actual clause text (not just OCR/searched TOC)
//   3. Updating the corresponding VerificationTag from UNVERIFIED_CANDIDATE where applicable
//
// This is Step 6b — currently BLOCKED, no target date, pending external standard access.

import { FAULT_SOLVER_REGISTRY } from "./registries/faultSolverRegistry";
import { SAG_TENSION_REGISTRY } from "./registries/sagTensionRegistry";
import {
  AIR_CLEARANCES_REGISTRY,
  AIR_CLEARANCES_CLAUSE_META,
  type AirClearancesClauseId,
} from "./registries/airClearancesRegistry";
import {
  LIGHTNING_PROTECTION_REGISTRY,
  LIGHTNING_PROTECTION_CLAUSE_META,
  type LightningProtectionClauseId,
} from "./registries/lightningProtectionRegistry";
import {
  REACTOR_CLEARANCES_REGISTRY,
  REACTOR_CLEARANCES_CLAUSE_META,
  type ReactorClearancesClauseId,
} from "./registries/reactorClearancesRegistry";
import {
  EARTHMAT_REGISTRY,
  EARTHMAT_CLAUSE_META,
  type EarthmatClauseId,
} from "./registries/earthmatRegistry";
import type { VerificationTag } from "./types/verification";

export const CLAUSE_REGISTRY = {
  k:        "IEC60865_PEAKFACTOR_STYLE",
  Fprime:   "IEC60865_AMPERELAW_STYLE",
  r:        "IEC60865_LOADPARAM_STYLE",
  deltam:   "IEC60865_SWINGANGLE_STYLE",
  Ftd:      "IEC60865_TENSILE_SWING_STYLE",
  Ffd:      "IEC60865_DROPFORCE_UNCONFIRMED",
  v2:       "IEC60865_ANNEXA7_STYLE",
  v3:       "IEC60865_FIG10_STYLE",
  eta:      "IEC60865_FIG12_STYLE",
  Fpi:      "IEC60865_PINCH_STYLE",
  clearance:"IEC60865_CLEARANCE_STYLE",
  
  // SC Forces Inputs
  ik3:      "IEC60865_IK3_UNCONFIRMED",
  ceaClearance: "CEA_SCHEDULE_2_UNCONFIRMED",
  lspan:    "IEC60865_LSPAN_UNCONFIRMED",
  Fst:      "IEC60865_FST_UNCONFIRMED",
  tk1:      "IEC60865_TK1_UNCONFIRMED",

  // Fault Module Inputs
  cFactor:  "IEC60909_CFACTOR_UNCONFIRMED",
  tkFault:  "IEC60909_TK_UNCONFIRMED",
  tMinDelay:"IEC60909_TMINDELAY_UNCONFIRMED",
  motorX:   "IEC60909_MOTORX_UNCONFIRMED",
  iec60909: "IEC60909_GENERAL_UNCONFIRMED",
} as const;

export {
  AIR_CLEARANCES_REGISTRY,
  AIR_CLEARANCES_CLAUSE_META,
  LIGHTNING_PROTECTION_REGISTRY,
  LIGHTNING_PROTECTION_CLAUSE_META,
  REACTOR_CLEARANCES_REGISTRY,
  REACTOR_CLEARANCES_CLAUSE_META,
  EARTHMAT_REGISTRY,
  EARTHMAT_CLAUSE_META,
};

export type ClauseId =
  | (typeof CLAUSE_REGISTRY)[keyof typeof CLAUSE_REGISTRY]
  | (typeof FAULT_SOLVER_REGISTRY)[keyof typeof FAULT_SOLVER_REGISTRY]
  | (typeof SAG_TENSION_REGISTRY)[keyof typeof SAG_TENSION_REGISTRY]
  | AirClearancesClauseId
  | LightningProtectionClauseId
  | ReactorClearancesClauseId
  | EarthmatClauseId;

/**
 * Resolves the VerificationTag for any ClauseId across all registries.
 */
export function getClauseVerificationTag(clauseId: ClauseId | string): VerificationTag {
  if (clauseId in AIR_CLEARANCES_CLAUSE_META) {
    return AIR_CLEARANCES_CLAUSE_META[clauseId as AirClearancesClauseId].verification;
  }
  if (clauseId in LIGHTNING_PROTECTION_CLAUSE_META) {
    return LIGHTNING_PROTECTION_CLAUSE_META[clauseId as LightningProtectionClauseId].verification;
  }
  if (clauseId in REACTOR_CLEARANCES_CLAUSE_META) {
    return REACTOR_CLEARANCES_CLAUSE_META[clauseId as ReactorClearancesClauseId].verification;
  }
  if (clauseId in EARTHMAT_CLAUSE_META) {
    return EARTHMAT_CLAUSE_META[clauseId as EarthmatClauseId].verification;
  }
  if (clauseId.endsWith("_VERIFIED")) return "VERIFIED";
  if (clauseId.endsWith("_ANALYTICAL_DERIVATION")) return "ANALYTICAL_DERIVATION";
  if (clauseId.endsWith("_APPROXIMATE") || clauseId.endsWith("_STYLE")) return "APPROXIMATE";
  if (clauseId.endsWith("_UNCONFIRMED") || clauseId.endsWith("_TABLE_DATA_UNAUDITED")) {
    return "UNVERIFIED_CANDIDATE";
  }
  return "NOT_YET_ASSESSED";
}

export function formatClauseDisplay(clauseId: ClauseId | string): string {
  if (clauseId === "IEEE80_JOINT_LIMIT_RECALLED_UNVERIFIED") {
    return "Utility Joint Limit (Recalled Cap) — Unverified Candidate (Confirm w/ Client Spec)";
  }
  if (clauseId in AIR_CLEARANCES_CLAUSE_META) {
    const meta = AIR_CLEARANCES_CLAUSE_META[clauseId as AirClearancesClauseId];
    return `${meta.standard} — ${meta.reference}`;
  }
  if (clauseId in LIGHTNING_PROTECTION_CLAUSE_META) {
    const meta = LIGHTNING_PROTECTION_CLAUSE_META[clauseId as LightningProtectionClauseId];
    return `${meta.standard} — ${meta.reference}`;
  }
  if (clauseId in REACTOR_CLEARANCES_CLAUSE_META) {
    const meta = REACTOR_CLEARANCES_CLAUSE_META[clauseId as ReactorClearancesClauseId];
    return `${meta.standard} — ${meta.reference}`;
  }
  if (clauseId in EARTHMAT_CLAUSE_META) {
    const meta = EARTHMAT_CLAUSE_META[clauseId as EarthmatClauseId];
    return `${meta.standard} — ${meta.reference}`;
  }

  // Determine the human-readable standard name from the prefix
  const standardName = clauseId.startsWith("IS802") ? "IS 802:2015"
    : clauseId.startsWith("IEC60909") ? "IEC 60909"
    : clauseId.startsWith("IEC60865") ? "IEC 60865-1"
    : clauseId.startsWith("IS2026") ? "IS 2026"
    : clauseId.startsWith("IS5613") ? "IS 5613"
    : clauseId.startsWith("CEA") ? "CEA Schedule"
    : clauseId.startsWith("EN50341") ? "BS EN 50341-1"
    : clauseId.startsWith("IEEE1427") ? "IEEE Std 1427"
    : clauseId.startsWith("IEEE998") ? "IEEE Std 998"
    : clauseId.startsWith("IEEE80") ? "IEEE Std 80-2000"
    : clauseId.startsWith("IEC62305") ? "IEC 62305"
    : clauseId.startsWith("IEEEC5716") ? "IEEE C57.16"
    : clauseId.startsWith("TRENCH") ? "Trench Air-Core Reactor Paper"
    : clauseId.startsWith("IEC60071") ? "IEC 60071-2"
    : clauseId.startsWith("HILEMAN") ? "Hileman (1999)"
    : null;

  // Route by suffix — each suffix maps to a distinct verification status
  if (clauseId.endsWith("_VERIFIED")) {
    return `${standardName ?? "Standard"} — Verified`;
  }
  if (clauseId.endsWith("_ANALYTICAL_DERIVATION")) {
    return `${standardName ?? "Standard"} — Analytical Derivation`;
  }
  if (clauseId.endsWith("_STYLE")) {
    return `${standardName ?? "Standard"} — Standard Principle (clause reference pending verification)`;
  }
  if (clauseId.endsWith("_UNCONFIRMED")) {
    return `${standardName ?? "Standard"} — Citation Unconfirmed`;
  }
  if (clauseId.endsWith("_NOT_ASSESSED")) {
    return `${standardName ?? "Standard"} — Pending Assessment`;
  }
  if (clauseId.endsWith("_APPROXIMATE")) {
    return `${standardName ?? "Standard"} — Approximate Value`;
  }
  if (clauseId.endsWith("_TABLE_DATA_UNAUDITED")) {
    return `${standardName ?? "Standard"} — Lookup Table Data Pending Expert Audit`;
  }
  if (clauseId.endsWith("_FLAG")) {
    return `${standardName ?? "Standard"} — Standard Selected`;
  }

  return clauseId; // Fallback for any legacy or non-registry strings (though typing should prevent this)
}
