import { ClauseId } from "../clauseRegistry";

export type VerificationTag =
  | "VERIFIED"
  | "ANALYTICAL_DERIVATION"
  | "APPROXIMATE"
  | "UNVERIFIED_CANDIDATE"
  | "NOT_YET_ASSESSED";

export const VERIFICATION_SEVERITY: Record<VerificationTag, number> = {
  VERIFIED: 0,
  ANALYTICAL_DERIVATION: 1,
  APPROXIMATE: 2,
  UNVERIFIED_CANDIDATE: 3,
  NOT_YET_ASSESSED: 4,
};

/**
 * Derives the conservative worst-case verification tag from a collection of formula/table tags.
 */
export function deriveWorstCaseVerification(tags: VerificationTag[]): VerificationTag {
  if (tags.length === 0) return "NOT_YET_ASSESSED";
  return tags.reduce((worst, tag) =>
    VERIFICATION_SEVERITY[tag] > VERIFICATION_SEVERITY[worst] ? tag : worst
  , tags[0]);
}

export interface TraceableParameter {
  name: string;
  symbol: string;
  value: number | null;      // null = not applicable in this configuration
  applicable: boolean;       // explicit, so UI never has to guess from null alone
  unit: string;
  clauseRef: ClauseId;
  verification: VerificationTag;
  notes?: string;
  evidence?: string;         // e.g. "Matches IEC test case to 3 decimals"
}

export type SCTraceKey =
  | "k" | "Fprime" | "r" | "deltam_deg" | "Ftd" | "Ffd" | "Ffd_ocrRecon" | "Ffd_aiCandidate"
  | "v2" | "v3" | "eta" | "Fpi" | "clearance";

export interface GoverningForce {
  symbol: "Ftd" | "Ffd" | "Fpi";
  value: number;
  verification: VerificationTag;
  tiedWith?: ("Ftd" | "Ffd" | "Fpi")[];   // present only when a tie occurred
}

export interface EngineTraceOutput {
  parameters: Record<SCTraceKey, TraceableParameter>;
  governingForce: GoverningForce;
}
