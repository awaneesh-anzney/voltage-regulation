import { FaultInput, FaultResults } from "@/lib/faultSolver";
import { SCInputs, getDefaultInputs as getDefaultScInputs } from "@/lib/scForcesEngine";
import { SagTensionInputs, getDefaultSagTensionInputs } from "@/lib/sagTensionEngine";
import { Bus, Branch, LoadFlowResult } from "@/lib/loadFlowSolver";
import { getDefaultBuses, getDefaultBranches } from "@/components/v2/LoadFlowModule";
import { LossesInputs, getDefaultLossesInputs } from "@/components/v2/LossesModule";
import { CTSizingInputs, getDefaultCTSizingInputs } from "@/lib/ctSizingEngine";
import { ProtectionInputs, getDefaultProtectionInputs } from "@/lib/protectionEngine";
import { AirClearancesUnifiedInput, getDefaultAirClearancesInput } from "@/lib/airClearancesEngine";
import { LightningUnifiedInput, getDefaultLightningInput } from "@/lib/lightningProtectionEngine";
import { ReactorClearanceInput, getDefaultReactorInput } from "@/lib/reactorClearanceEngine";
import { type EarthmatInput, getEarthmatPreset } from "@/lib/earthmatEngine";
import type { EarthmatFaultLinkSnapshot } from "@/lib/earthmatFaultLink";
import { type ConductorSizingState, getDefaultConductorSizingState } from "@/lib/conductorSizingEngine";

export const CURRENT_WORKSPACE_SCHEMA_VERSION = 2;

export interface ProjectState {
  schemaVersion?: number;
  projectName: string;
  faultInputs: FaultInput;
  faultResults: FaultResults | null;
  scInputs: SCInputs;
  sagInputs: SagTensionInputs;
  lfBuses: Bus[];
  lfBranches: Branch[];
  lfResult: LoadFlowResult | null;
  lfBaseMva: number;
  lossesInputs: LossesInputs;
  ctInputs: CTSizingInputs;
  protectionInputs: ProtectionInputs;
  earthmatInputs?: EarthmatInput;
  airClearancesInputs?: AirClearancesUnifiedInput;
  lightningInputs?: LightningUnifiedInput;
  reactorInputs?: ReactorClearanceInput;
  conductorSizingInputs?: ConductorSizingState;
  hasLinkedFault: boolean;
  hasLinkedSag: boolean;
  faultLinkedValues: { ik3: number; xr: number } | null;
  sagLinkedValues: { fst_kg: number; span: number } | null;
  earthmatFaultLink?: EarthmatFaultLinkSnapshot | null;
}

export interface Case {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  state: ProjectState;
  isBaseCase?: boolean;
}

export interface Study {
  id: string;
  name: string;
  description: string;
  cases: Case[];
  activeCaseId: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  studies: Study[];
  activeStudyId: string;
}

export interface Workspace {
  schemaVersion?: number;
  projects: Project[];
  activeProjectId: string;
}

export function getInitialProjectState(projectName: string = "Riyadh North 220kV Feeder"): ProjectState {
  return {
    schemaVersion: CURRENT_WORKSPACE_SCHEMA_VERSION,
    projectName,
    faultInputs: {
      voltageKv: 220, sourceMva: 1000, lineLengthKm: 15,
      lineRPerKm: 0.0687, lineXPerKm: 0.320,
      zeroSeqRMultiplier: 3.0, zeroSeqXMultiplier: 3.0, cFactor: 1.1,
      sourceGroundingType: "solid",
      sourceR0Mult: 2.0,
      sourceX0Mult: 2.0,
      faultLocationKm: 15,
      includeTransformer: false,
      transformerMva: 100,
      transformerReactancePct: 12.5,
      tk1: 1.0,
    },
    faultResults: null,
    scInputs: getDefaultScInputs(),
    sagInputs: getDefaultSagTensionInputs(),
    lfBuses: getDefaultBuses(),
    lfBranches: getDefaultBranches(),
    lfResult: null,
    lfBaseMva: 100,
    lossesInputs: getDefaultLossesInputs(),
    ctInputs: getDefaultCTSizingInputs(),
    protectionInputs: getDefaultProtectionInputs(),
    earthmatInputs: getEarthmatPreset("33kv_substation", "physics"),
    airClearancesInputs: getDefaultAirClearancesInput("220kv"),
    lightningInputs: getDefaultLightningInput("400kv_gilgel"),
    reactorInputs: getDefaultReactorInput("400kv_shunt"),
    conductorSizingInputs: getDefaultConductorSizingState(),
    hasLinkedFault: false,
    hasLinkedSag: false,
    faultLinkedValues: null,
    sagLinkedValues: null,
    earthmatFaultLink: null,
  };
}

export function createDefaultWorkspace(): Workspace {
  const defaultCase: Case = {
    id: "case-default-1",
    name: "Base Case",
    description: "Initial starting state",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    state: getInitialProjectState(),
    isBaseCase: true
  };

  const defaultStudy: Study = {
    id: "study-default-1",
    name: "Initial Study",
    description: "Default study configuration",
    cases: [defaultCase],
    activeCaseId: defaultCase.id
  };

  const defaultProject: Project = {
    id: "proj-default-1",
    name: "Default Project",
    description: "My first project",
    studies: [defaultStudy],
    activeStudyId: defaultStudy.id
  };

  return {
    schemaVersion: CURRENT_WORKSPACE_SCHEMA_VERSION,
    projects: [defaultProject],
    activeProjectId: defaultProject.id
  };
}

/**
 * Migrates a single ProjectState from earlier schema versions to CURRENT_WORKSPACE_SCHEMA_VERSION (v2).
 * - Preserves new hvSideVoltage_V / lvSideVoltage_V if already set; otherwise maps inverted legacy
 *   txSecondaryVoltage_V (HV) / txPrimaryVoltage_V (LV) aliases into unambiguous names.
 * - Ensures Earthmat bodyWeight defaults cleanly.
 */
export function migrateProjectStateSchema(state: ProjectState): ProjectState {
  if (!state) return getInitialProjectState();

  let earthmatInputs = state.earthmatInputs;
  if (earthmatInputs) {
    let faultSource = earthmatInputs.faultSource;
    if (faultSource) {
      const hv = faultSource.hvSideVoltage_V ?? faultSource.txSecondaryVoltage_V;
      const lv = faultSource.lvSideVoltage_V ?? faultSource.txPrimaryVoltage_V;
      if (hv !== faultSource.hvSideVoltage_V || lv !== faultSource.lvSideVoltage_V) {
        faultSource = {
          ...faultSource,
          ...(hv !== undefined ? { hvSideVoltage_V: hv } : {}),
          ...(lv !== undefined ? { lvSideVoltage_V: lv } : {}),
        };
      }
    }
    earthmatInputs = {
      ...earthmatInputs,
      bodyWeight: earthmatInputs.bodyWeight ?? 70,
      ...(faultSource ? { faultSource } : {}),
    };
  }

  return {
    ...state,
    schemaVersion: CURRENT_WORKSPACE_SCHEMA_VERSION,
    earthmatFaultLink: state.earthmatFaultLink ?? null,
    ...(earthmatInputs ? { earthmatInputs } : {}),
  };
}

interface LegacyWorkspaceShape {
  schemaVersion?: number;
  activeProjectId?: string;
  projects?: Array<{
    id: string;
    name: string;
    description?: string;
    cases?: Case[];
    activeCaseId?: string;
    studies?: Study[];
    activeStudyId?: string;
  }>;
}

/**
 * Migrates persisted Workspaces from schema v1 (Project->Case & legacy txPrimary/Secondary fields)
 * to CURRENT_WORKSPACE_SCHEMA_VERSION (v2).
 */
export function migrateWorkspaceSchema(raw: unknown): Workspace {
  if (!raw || typeof raw !== "object") return createDefaultWorkspace();
  const parsed = raw as LegacyWorkspaceShape;
  if (!parsed.projects || !parsed.activeProjectId) return createDefaultWorkspace();

  const migratedProjects: Project[] = parsed.projects.map((p) => {
    let studies: Study[];
    let activeStudyId = p.activeStudyId || "";

    if (!p.studies) {
      const legacyCases = p.cases || [];
      const defaultStudyId = `study-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      studies = [
        {
          id: defaultStudyId,
          name: "Imported Study",
          description: "Legacy cases converted to study",
          cases:
            legacyCases.length > 0
              ? legacyCases
              : createDefaultWorkspace().projects[0].studies[0].cases,
          activeCaseId: p.activeCaseId || legacyCases[0]?.id || "",
        },
      ];
      activeStudyId = defaultStudyId;
    } else {
      studies = p.studies;
      if (!activeStudyId && studies.length > 0) activeStudyId = studies[0].id;
    }

    return {
      id: p.id,
      name: p.name,
      description: p.description || "",
      activeStudyId,
      studies: studies.map((st) => ({
        ...st,
        cases: (st.cases || []).map((c) => ({
          ...c,
          state: migrateProjectStateSchema(c.state),
        })),
      })),
    };
  });

  return {
    schemaVersion: CURRENT_WORKSPACE_SCHEMA_VERSION,
    projects: migratedProjects,
    activeProjectId: parsed.activeProjectId,
  };
}
