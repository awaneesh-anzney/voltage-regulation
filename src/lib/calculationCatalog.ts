import type { ModuleId } from "@/components/v2/Sidebar";
import { deriveWorstCaseVerification, type VerificationTag } from "./types/verification";
import {
  AIR_CLEARANCES_CLAUSE_META,
  AIR_CLEARANCES_REGISTRY,
  type AirClearancesClauseId,
} from "./registries/airClearancesRegistry";
import {
  LIGHTNING_PROTECTION_CLAUSE_META,
  LIGHTNING_PROTECTION_REGISTRY,
  type LightningProtectionClauseId,
} from "./registries/lightningProtectionRegistry";
import {
  REACTOR_CLEARANCES_CLAUSE_META,
  REACTOR_CLEARANCES_REGISTRY,
  type ReactorClearancesClauseId,
} from "./registries/reactorClearancesRegistry";
import {
  EARTHMAT_CLAUSE_META,
  EARTHMAT_REGISTRY,
  type EarthmatClauseId,
} from "./registries/earthmatRegistry";
import { CLAUSE_REGISTRY, getClauseVerificationTag } from "./clauseRegistry";
import { FAULT_SOLVER_REGISTRY } from "./registries/faultSolverRegistry";
import { SAG_TENSION_REGISTRY } from "./registries/sagTensionRegistry";

export interface CalculationCatalogEntry {
  id: ModuleId;
  title: string;
  domain: "Electrical" | "Mechanical" | "Output";
  standards: string[];
  description: string;
  clauseTags: VerificationTag[];
  overallVerification: VerificationTag;
  phase?: number;
}

const AIR_CLEARANCES_TAGS: VerificationTag[] = Object.values(AIR_CLEARANCES_CLAUSE_META).map(
  (m) => m.verification
);

const LIGHTNING_TAGS: VerificationTag[] = Object.values(LIGHTNING_PROTECTION_CLAUSE_META).map(
  (m) => m.verification
);

const REACTOR_TAGS: VerificationTag[] = Object.values(REACTOR_CLEARANCES_CLAUSE_META).map(
  (m) => m.verification
);

const EARTHMAT_TAGS: VerificationTag[] = Object.values(EARTHMAT_CLAUSE_META).map(
  (m) => m.verification
);

const SC_FORCES_TAGS: VerificationTag[] = [
  "VERIFIED",
  "APPROXIMATE",
  getClauseVerificationTag(CLAUSE_REGISTRY.Ffd),
];

const FAULT_TAGS: VerificationTag[] = Object.values(FAULT_SOLVER_REGISTRY).map((id) =>
  getClauseVerificationTag(id)
);

const SAG_TAGS: VerificationTag[] = Object.values(SAG_TENSION_REGISTRY).map((id) =>
  getClauseVerificationTag(id)
);

/**
 * Central catalog of implemented engineering calculation modules.
 * Each entry automatically derives its worst-case verification badge from its clause tags.
 */
export const CALCULATION_CATALOG: CalculationCatalogEntry[] = [
  {
    id: "fault",
    title: "Fault Analysis",
    domain: "Electrical",
    standards: ["IEC 60909"],
    description: "3-Phase, SLG, and L-L short-circuit currents, peak withstand (ip), and breaker rating checks.",
    clauseTags: FAULT_TAGS,
    overallVerification: deriveWorstCaseVerification(FAULT_TAGS),
  },
  {
    id: "loadflow",
    title: "Load Flow",
    domain: "Electrical",
    standards: ["Newton-Raphson AC"],
    description: "Meshed network bus voltages, branch loading, and active/reactive power losses.",
    clauseTags: ["VERIFIED"],
    overallVerification: deriveWorstCaseVerification(["VERIFIED"]),
  },
  {
    id: "losses",
    title: "Losses & ROI",
    domain: "Electrical",
    standards: ["Technical & Financial"],
    description: "Annual energy loss valuation and conductor/compensation ROI.",
    clauseTags: ["ANALYTICAL_DERIVATION"],
    overallVerification: deriveWorstCaseVerification(["ANALYTICAL_DERIVATION"]),
  },
  {
    id: "contingency",
    title: "N-1 Contingency",
    domain: "Electrical",
    standards: ["Reliability Criterion"],
    description: "Single-branch outage voltage and thermal limit assessment.",
    clauseTags: ["ANALYTICAL_DERIVATION"],
    overallVerification: deriveWorstCaseVerification(["ANALYTICAL_DERIVATION"]),
  },
  {
    id: "protection",
    title: "Protection Coord.",
    domain: "Electrical",
    standards: ["IEC 60255 IDMT"],
    description: "Overcurrent & earth-fault grading margins and TCC curve coordination.",
    clauseTags: ["VERIFIED"],
    overallVerification: deriveWorstCaseVerification(["VERIFIED"]),
  },
  {
    id: "ctsizing",
    title: "CT Sizing",
    domain: "Electrical",
    standards: ["IS 2705", "IEC 61869"],
    description: "Knee-point voltage, secondary burden, and saturation checks.",
    clauseTags: ["VERIFIED"],
    overallVerification: deriveWorstCaseVerification(["VERIFIED"]),
  },
  {
    id: "earthmat",
    title: "Earthmat Design",
    domain: "Electrical",
    standards: ["IEEE Std 80-2000", "CBIP 223"],
    description: "SLG/DLG fault currents, 13 Table-1 conductor sizing, surface gravel derating, Sverak Rg, irregular L-grid Em/Es & 50/70 kg verification.",
    clauseTags: EARTHMAT_TAGS,
    overallVerification: deriveWorstCaseVerification(EARTHMAT_TAGS),
    phase: 4,
  },
  {
    id: "airclearances",
    title: "Air Clearances & Insulation",
    domain: "Electrical",
    standards: ["BS EN 50341-1:2012 Table E.5", "IEEE Std 1427-2020 Annex B", "CEA Schedule-2"],
    description:
      "Overhead line clearances (Del, Dpp, D50Hz), substation BIL/BSL & Gallet clearances, and statutory CEA checks.",
    clauseTags: AIR_CLEARANCES_TAGS,
    overallVerification: deriveWorstCaseVerification(AIR_CLEARANCES_TAGS),
    phase: 1,
  },
  {
    id: "lightning",
    title: "Lightning Protection (DSLP)",
    domain: "Electrical",
    standards: ["IEEE Std 998-1996", "IEC 62305-2:2010", "IEC 62305-3"],
    description:
      "Outdoor switchyard Rolling Sphere Method (EGM, corona Zs, shield wires/masts) and control building lightning risk assessment.",
    clauseTags: LIGHTNING_TAGS,
    overallVerification: deriveWorstCaseVerification(LIGHTNING_TAGS),
    phase: 2,
  },
  {
    id: "conductorsizing",
    title: "Conductor Sizing",
    domain: "Mechanical",
    standards: ["IEEE 738", "IEC 60865-1"],
    description: "Continuous ampacity thermal balance and short-circuit thermal withstand.",
    clauseTags: ["VERIFIED"],
    overallVerification: deriveWorstCaseVerification(["VERIFIED"]),
  },
  {
    id: "sagtension",
    title: "Sag-Tension",
    domain: "Mechanical",
    standards: ["IS 802:2015", "IEC 60826"],
    description: "Catenary sag-tension state-change engine across wind/ice/temperature cases.",
    clauseTags: SAG_TAGS,
    overallVerification: deriveWorstCaseVerification(SAG_TAGS),
  },
  {
    id: "scforces",
    title: "SC Forces",
    domain: "Mechanical",
    standards: ["IEC 60865-1", "IEC 61936-1"],
    description: "Electrodynamic swing tensile, drop, and bundle pinch forces.",
    clauseTags: SC_FORCES_TAGS,
    overallVerification: deriveWorstCaseVerification(SC_FORCES_TAGS),
  },
  {
    id: "reactorclearances",
    title: "Reactor Clearances",
    domain: "Mechanical",
    standards: ["Trench Paper (Caverly et al.)", "IEEE C57.16-2011", "IEC 60076-6"],
    description:
      "Air-core reactor stray magnetic fields, MC1/MC2 clearances, eddy losses, closed-loop currents, heat-sink sizing & support grounding.",
    clauseTags: REACTOR_TAGS,
    overallVerification: deriveWorstCaseVerification(REACTOR_TAGS),
    phase: 3,
  },
];

/**
 * Derives the runtime worst-case verification tag for a list of active Air Clearances clause IDs.
 */
export function deriveRuntimeClearancesVerification(clauseIds: AirClearancesClauseId[]): VerificationTag {
  const tags = clauseIds.map((id) => AIR_CLEARANCES_CLAUSE_META[id]?.verification ?? "NOT_YET_ASSESSED");
  return deriveWorstCaseVerification(tags);
}

/**
 * Derives the runtime worst-case verification tag for active Lightning Protection clause IDs.
 */
export function deriveRuntimeLightningVerification(clauseIds: LightningProtectionClauseId[]): VerificationTag {
  const tags = clauseIds.map((id) => LIGHTNING_PROTECTION_CLAUSE_META[id]?.verification ?? "NOT_YET_ASSESSED");
  return deriveWorstCaseVerification(tags);
}

/**
 * Derives the runtime worst-case verification tag for active Reactor Clearances clause IDs.
 */
export function deriveRuntimeReactorVerification(clauseIds: ReactorClearancesClauseId[]): VerificationTag {
  const tags = clauseIds.map((id) => REACTOR_CLEARANCES_CLAUSE_META[id]?.verification ?? "NOT_YET_ASSESSED");
  return deriveWorstCaseVerification(tags);
}

/**
 * Derives the runtime worst-case verification tag for active Earthmat Design clause IDs.
 */
export function deriveRuntimeEarthmatVerification(clauseIds: EarthmatClauseId[]): VerificationTag {
  const tags = clauseIds.map((id) => EARTHMAT_CLAUSE_META[id]?.verification ?? "NOT_YET_ASSESSED");
  return deriveWorstCaseVerification(tags);
}

export function getCatalogEntry(id: ModuleId): CalculationCatalogEntry | undefined {
  return CALCULATION_CATALOG.find((entry) => entry.id === id);
}

export { AIR_CLEARANCES_REGISTRY, LIGHTNING_PROTECTION_REGISTRY, REACTOR_CLEARANCES_REGISTRY, EARTHMAT_REGISTRY };
