"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { Sidebar } from "@/components/v2/Sidebar";
import { TopBar } from "@/components/v2/TopBar";
import { BentoHome } from "@/components/v2/BentoHome";
import { calculateCTSizing } from "@/lib/ctSizingEngine";
import { calculateProtection } from "@/lib/protectionEngine";
import {
  buildHomeDashboardRollup,
  evaluateConductorSizingQuick,
  evaluateLossesQuick,
  type ReportTargetKey,
} from "@/lib/homeSummaryEngine";
import { SCForcesInspector, SCForcesCanvas } from "@/components/v2/SCForcesModule";
import { SagTensionInspector, SagTensionCanvas } from "@/components/v2/SagTensionModule";
import { FaultInspector, FaultCanvas } from "@/components/v2/FaultModule";
import { CommandPalette } from "@/components/v2/CommandPalette";
import { StaleWarning } from "@/components/v2/TrustWidgets";
import { HistoryModule } from "@/components/v2/HistoryModule";
import { ReportModule } from "@/components/v2/ReportModule";
import { LoadFlowInspector, LoadFlowCanvas } from "@/components/v2/LoadFlowModule";
import { LossesInspector, LossesCanvas } from "@/components/v2/LossesModule";
import { CTSizingInspector, CTSizingCanvas } from "@/components/v2/CTSizingModule";
import { ProtectionInspector, ProtectionCanvas } from "@/components/v2/ProtectionModule";
import { ContingencyCanvas } from "@/components/v2/ContingencyModule";
import { ProjectManagerModule } from "@/components/v2/ProjectManagerModule";
import { ConductorSizingCanvas, ConductorSizingInspector, getDefaultConductorSizingState, ConductorSizingState } from "@/components/v2/ConductorSizingModule";
import { EarthmatCanvas, EarthmatInspector, getDefaultEarthmatInputs } from "@/components/v2/EarthmatModule";
import { AirClearancesCanvas, AirClearancesInspector } from "@/components/v2/AirClearancesModule";
import {
  computeUnifiedAirClearances,
  getDefaultAirClearancesInput,
  type AirClearancesUnifiedInput,
} from "@/lib/airClearancesEngine";
import { LightningCanvas, LightningInspector } from "@/components/v2/LightningModule";
import {
  computeUnifiedLightningProtection,
  getDefaultLightningInput,
  type LightningUnifiedInput,
} from "@/lib/lightningProtectionEngine";
import { ReactorClearanceCanvas, ReactorClearanceInspector } from "@/components/v2/ReactorClearanceModule";
import {
  computeReactorClearances,
  getDefaultReactorInput,
  type ReactorClearanceInput,
} from "@/lib/reactorClearanceEngine";
import { calculateEarthmat, type EarthmatInput } from "@/lib/earthmatEngine";
import {
  evaluateEarthmatFaultLinkStatus,
  linkEarthmatFromFault,
  unlinkEarthmatFromFault,
} from "@/lib/earthmatFaultLink";
import type { ModuleId } from "@/components/v2/Sidebar";

import { computeSCForces } from "@/lib/scForcesEngine";
import { SCInputValidationError, type ValidationError } from "@/lib/scValidation";
import type { SCInputs } from "@/lib/types/scForcesTypes";
import { computeSagTension } from "@/lib/sagTensionEngine";
import type { SagTensionInputs } from "@/lib/sagTensionEngine";
import { calculateFaults } from "@/lib/faultSolver";
import type { FaultInput } from "@/lib/faultSolver";
import { runNewtonRaphsonLoadFlow } from "@/lib/loadFlowSolver";
import type { Bus, Branch } from "@/lib/loadFlowSolver";
import type { LossesInputs } from "@/components/v2/LossesModule";
import { useHistoryState } from "@/lib/useHistoryState";
import { autoFillSCForcesFields } from "@/lib/ceaClearances";
import type { CTSizingInputs } from "@/lib/ctSizingEngine";
import type { ProtectionInputs } from "@/lib/protectionEngine";

import {
  Network, DollarSign, Shield,
  Sparkles, FileText, Construction, ShieldAlert, FolderOpen, Scale, Compass, Maximize2, CloudLightning, Magnet
} from "lucide-react";

import { ProjectState, migrateProjectStateSchema, migrateWorkspaceSchema } from "@/lib/workspaceTypes";
import { useWorkspaceState } from "@/lib/useWorkspaceState";

// Placeholder for modules not yet integrated
function PlaceholderModule({ name, icon: Icon, description }: { name: string; icon: React.ElementType; description: string }) {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto mb-4">
          <Icon className="w-8 h-8 text-blue-400" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">{name}</h2>
        <p className="text-[13px] text-muted-foreground leading-relaxed">{description}</p>
        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-muted-foreground/80">
          <Construction className="w-3.5 h-3.5" />
          <span>Module integration in progress — engine already built</span>
        </div>
      </div>
    </div>
  );
}

const MODULE_CONFIG: Record<string, { name: string; icon: React.ElementType; description: string }> = {
  loadflow:    { name: "Meshed Load Flow", icon: Network, description: "Newton-Raphson load flow analysis for meshed transmission networks." },
  losses:      { name: "Losses & ROI", icon: DollarSign, description: "Technical and commercial loss analysis with return-on-investment calculator." },
  contingency: { name: "N-1 Contingency", icon: Shield, description: "System reliability assessment under single outage contingency (N-1 criterion)." },
  protection:  { name: "Protection Coordination", icon: ShieldAlert, description: "TCC curve coordination for primary and backup relays." },
  ctsizing:    { name: "CT Sizing", icon: ShieldAlert, description: "Knee Point Voltage and Burden calculation as per IS 2705 / IEC 61869." },
  conductorsizing: { name: "Conductor Sizing", icon: Scale, description: "Continuous ampacity heat balance & short-circuit thermal withstand check." },
  earthmat:    { name: "Earthmat Design", icon: Compass, description: "Substation grounding grid & earthmat design calculation as per IEEE Std 80-2000 & CBIP 223." },
  airclearances: { name: "Air Clearances & Insulation", icon: Maximize2, description: "Overhead & substation air clearances (BS EN 50341-1, IEEE 1427 & CEA Schedule-2)." },
  lightning:     { name: "Lightning Protection (DSLP)", icon: CloudLightning, description: "IEEE 998 Rolling Sphere shielding & IEC 62305-2/3 building risk assessment." },
  reactorclearances: { name: "Air-Core Reactors", icon: Magnet, description: "Magnetic clearances (MC1/MC2), thin-plate eddy losses, lead ampacity & support grounding." },
  ai:          { name: "AI Insights", icon: Sparkles, description: "AI-powered analysis recommendations across all modules." },
  report:      { name: "Engineering Report", icon: FileText, description: "Consolidated engineering report with calculation traces." },
  projects:    { name: "Projects & Cases", icon: FolderOpen, description: "Manage projects, studies, and cases." },
};

// Modules that have the Right Inspector panel
const MODULES_WITH_INSPECTOR: ModuleId[] = ["scforces", "sagtension", "conductorsizing", "fault", "loadflow", "losses", "ctsizing", "protection", "earthmat", "airclearances", "lightning", "reactorclearances"];

type WorkspaceHook = ReturnType<typeof useWorkspaceState>;

interface V2WorkspaceProps {
  ws: WorkspaceHook;
  activeModule: ModuleId;
  setActiveModule: (id: ModuleId) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (val: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  reportTarget: ReportTargetKey | "dashboard";
  reportSession: number;
  handleOpenReport: (target?: ReportTargetKey) => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mobileInspectorOpen: boolean;
  setMobileInspectorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onWorkspaceReload: () => void;
}

export default function V2Page() {
  // ─── Workspace State ───
  const ws = useWorkspaceState();

  // ─── Persisted UI state ───
  const [activeModule, setActiveModuleRaw] = useState<ModuleId>("home");
  const [sidebarCollapsed, setSidebarCollapsedRaw] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTargetKey | "dashboard">("dashboard");
  const [reportSession, setReportSession] = useState(0);
  const [workspaceEpoch, setWorkspaceEpoch] = useState(0);

  // ─── Mobile Responsiveness State ───
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  // Restore persisted UI state on mount (deferred via microtask so initial hydration stays SSR-identical)
  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => {
      try {
        const savedModule = localStorage.getItem("gridintel-v2-active-module");
        if (savedModule) setActiveModuleRaw(savedModule as ModuleId);
        const savedCollapsed = localStorage.getItem("gridintel-v2-sidebar-collapsed");
        if (savedCollapsed) setSidebarCollapsedRaw(savedCollapsed === "true");
      } catch {}
    });
  }, []);

  // Wrapped setters that persist to localStorage
  const setActiveModule = useCallback((id: ModuleId) => {
    setActiveModuleRaw(id);
    setReportTarget("dashboard");
    if (id === "report") {
      setReportSession((prev) => prev + 1);
    }
    if (typeof window !== "undefined") localStorage.setItem("gridintel-v2-active-module", id);
    setMobileSidebarOpen(false); // Auto-close sidebar on mobile when navigating
  }, []);

  const setSidebarCollapsed = useCallback((val: boolean) => {
    setSidebarCollapsedRaw(val);
    try { localStorage.setItem("gridintel-v2-sidebar-collapsed", String(val)); } catch {}
  }, []);

  const handleOpenReport = useCallback((target?: ReportTargetKey) => {
    setReportTarget(target ?? "dashboard");
    setReportSession((prev) => prev + 1);
    setActiveModuleRaw("report");
    if (typeof window !== "undefined") localStorage.setItem("gridintel-v2-active-module", "report");
    setMobileSidebarOpen(false);
  }, []);

  if (!ws.isInitialized) {
    return (
      <div className="h-screen flex items-center justify-center bg-background text-muted-foreground text-[13px] font-mono">
        Loading GridIntel workspace...
      </div>
    );
  }

  return (
    <V2Workspace
      key={`${ws.activeCase.id}-${workspaceEpoch}`}
      ws={ws}
      activeModule={activeModule}
      setActiveModule={setActiveModule}
      sidebarCollapsed={sidebarCollapsed}
      setSidebarCollapsed={setSidebarCollapsed}
      commandPaletteOpen={commandPaletteOpen}
      setCommandPaletteOpen={setCommandPaletteOpen}
      reportTarget={reportTarget}
      reportSession={reportSession}
      handleOpenReport={handleOpenReport}
      mobileSidebarOpen={mobileSidebarOpen}
      setMobileSidebarOpen={setMobileSidebarOpen}
      mobileInspectorOpen={mobileInspectorOpen}
      setMobileInspectorOpen={setMobileInspectorOpen}
      onWorkspaceReload={() => setWorkspaceEpoch((prev) => prev + 1)}
    />
  );
}

function V2Workspace({
  ws,
  activeModule,
  setActiveModule,
  sidebarCollapsed,
  setSidebarCollapsed,
  commandPaletteOpen,
  setCommandPaletteOpen,
  reportTarget,
  reportSession,
  handleOpenReport,
  mobileSidebarOpen,
  setMobileSidebarOpen,
  mobileInspectorOpen,
  setMobileInspectorOpen,
  onWorkspaceReload,
}: V2WorkspaceProps) {
  // ─── History-tracked project state (scoped cleanly to ACTIVE CASE via key) ───
  const projectHistory = useHistoryState<ProjectState>(
    ws.activeCase.state,
    "Case opened",
    undefined, // Do NOT persist history to localStorage directly
    ws.updateActiveCaseState,
    ws.activeCase.updatedAt
  );
  
  const project = projectHistory.state;
  const projectName = ws.activeProject.name;
  
  const setProjectName = useCallback((name: string) => {
    ws.updateWorkspace(prev => {
      const newProjects = [...prev.projects];
      const pIdx = newProjects.findIndex(p => p.id === prev.activeProjectId);
      if (pIdx !== -1) {
        newProjects[pIdx] = { ...newProjects[pIdx], name };
      }
      return { ...prev, projects: newProjects };
    });
  }, [ws]);

  // Stale-data dismissal (UI-only, not part of history)
  const [staleFaultDismissed, setStaleFaultDismissed] = useState(false);
  const [staleSagDismissed, setStaleSagDismissed] = useState(false);
  const [staleEarthmatFaultDismissed, setStaleEarthmatFaultDismissed] = useState(false);

  // ─── Derived calculations ───
  const { scResults, scValidationErrors } = useMemo(() => {
    try {
      return { scResults: computeSCForces(project.scInputs), scValidationErrors: [] as ValidationError[] };
    } catch (err: unknown) {
      if (err instanceof SCInputValidationError) {
        return { scResults: null, scValidationErrors: err.errors };
      }
      console.error(err);
      return { scResults: null, scValidationErrors: [] as ValidationError[] };
    }
  }, [project.scInputs]);
  const sagResults = useMemo(() => computeSagTension(project.sagInputs), [project.sagInputs]);
  const airClearancesInputs = useMemo(
    () => project.airClearancesInputs ?? getDefaultAirClearancesInput("220kv"),
    [project.airClearancesInputs]
  );
  const airClearancesResults = useMemo(
    () => computeUnifiedAirClearances(airClearancesInputs),
    [airClearancesInputs]
  );
  const lightningInputs = useMemo(
    () => project.lightningInputs ?? getDefaultLightningInput("400kv_gilgel"),
    [project.lightningInputs]
  );
  const lightningResults = useMemo(
    () => computeUnifiedLightningProtection(lightningInputs),
    [lightningInputs]
  );
  const reactorInputs = useMemo(
    () => project.reactorInputs ?? getDefaultReactorInput("400kv_shunt"),
    [project.reactorInputs]
  );
  const reactorResults = useMemo(
    () => computeReactorClearances(reactorInputs),
    [reactorInputs]
  );
  const earthmatInputs = useMemo(
    () => project.earthmatInputs ?? getDefaultEarthmatInputs(),
    [project.earthmatInputs]
  );
  const earthmatResults = useMemo(
    () => calculateEarthmat(earthmatInputs),
    [earthmatInputs]
  );

  const conductorSizingInputs = useMemo(
    () => project.conductorSizingInputs ?? getDefaultConductorSizingState(),
    [project.conductorSizingInputs]
  );

  const updateConductorSizingInputs = useCallback(
    (nextInputs: ConductorSizingState | ((prev: ConductorSizingState) => ConductorSizingState)) => {
      const resolved = typeof nextInputs === "function" ? nextInputs(conductorSizingInputs) : nextInputs;
      projectHistory.setState(
        { ...project, conductorSizingInputs: resolved },
        "Updated Conductor Sizing parameters"
      );
    },
    [conductorSizingInputs, project, projectHistory]
  );

  const lossesDerived = useMemo(
    () => evaluateLossesQuick(project.lossesInputs),
    [project.lossesInputs]
  );

  const ctDerived = useMemo(
    () => calculateCTSizing(project.ctInputs),
    [project.ctInputs]
  );

  const protectionDerived = useMemo(
    () => calculateProtection(project.protectionInputs),
    [project.protectionInputs]
  );

  const conductorSizingDerived = useMemo(
    () => evaluateConductorSizingQuick(conductorSizingInputs),
    [conductorSizingInputs]
  );

  // ─── Update helpers ───
  const updateFaultInputs = useCallback((partial: Partial<FaultInput>) => {
    const updatedFault = { ...project.faultInputs, ...partial };
    projectHistory.setState(
      { 
        ...project, 
        faultInputs: updatedFault,
        // Auto-link fault current to CT and Protection
        ctInputs: { ...project.ctInputs, faultCurrentA: updatedFault.sourceMva * 1000 / (Math.sqrt(3) * updatedFault.voltageKv) },
        protectionInputs: { ...project.protectionInputs, faultCurrentA: updatedFault.sourceMva * 1000 / (Math.sqrt(3) * updatedFault.voltageKv) }
      },
      "Updated Fault Analysis parameters"
    );
  }, [project, projectHistory]);

  const runFaultCalc = useCallback(() => {
    const results = calculateFaults(project.faultInputs);
    const xr = results.zTotalPositive.x / Math.max(results.zTotalPositive.r, 0.0001);
    const ik3A = results.i3Phase * 1000;
    // Link Fault Current to other modules
    projectHistory.setState(
      { 
        ...project, 
        faultResults: results,
        scInputs: { ...project.scInputs, ik3: ik3A, xr },
        ctInputs: { ...project.ctInputs, faultCurrentA: ik3A, xrRatio: xr },
        protectionInputs: { ...project.protectionInputs, faultCurrentA: ik3A },
        hasLinkedFault: true,
        faultLinkedValues: { ik3: ik3A, xr },
      },
      "Computed Fault Analysis & linked downstream modules"
    );
    projectHistory.commit("Calculated Fault Levels");
    setStaleFaultDismissed(false);
    setStaleEarthmatFaultDismissed(false);
  }, [project, projectHistory]);

  const updateScInput = useCallback(<K extends keyof SCInputs>(key: K, val: SCInputs[K]) => {
    projectHistory.setState(
      { ...project, scInputs: { ...project.scInputs, [key]: val } },
      `Updated SC Forces: ${key}`
    );
  }, [project, projectHistory]);

  const updateScInputs = useCallback((partial: Partial<SCInputs>) => {
    projectHistory.setState(
      { ...project, scInputs: { ...project.scInputs, ...partial } },
      "Updated SC Forces parameters"
    );
  }, [project, projectHistory]);

  const updateSagInputs = useCallback((partial: Partial<SagTensionInputs>) => {
    projectHistory.setState(
      { ...project, sagInputs: { ...project.sagInputs, ...partial } },
      "Updated Sag-Tension parameters"
    );
  }, [project, projectHistory]);

  const updateCTInputs = useCallback((partial: Partial<CTSizingInputs>) => {
    projectHistory.setState(
      { ...project, ctInputs: { ...project.ctInputs, ...partial } },
      "Updated CT Sizing parameters"
    );
  }, [project, projectHistory]);

  const updateProtectionInputs = useCallback((partial: Partial<ProtectionInputs>) => {
    projectHistory.setState(
      { ...project, protectionInputs: { ...project.protectionInputs, ...partial } },
      "Updated Protection parameters"
    );
  }, [project, projectHistory]);

  const updateLfBus = useCallback((idx: number, partial: Partial<Bus>) => {
    const newBuses = [...project.lfBuses];
    newBuses[idx] = { ...newBuses[idx], ...partial };
    projectHistory.setState({ ...project, lfBuses: newBuses }, "Updated Load Flow Bus");
  }, [project, projectHistory]);

  const updateLfBranch = useCallback((idx: number, partial: Partial<Branch>) => {
    const newBranches = [...project.lfBranches];
    newBranches[idx] = { ...newBranches[idx], ...partial };
    projectHistory.setState({ ...project, lfBranches: newBranches }, "Updated Load Flow Branch");
  }, [project, projectHistory]);

  const addLfBus = useCallback(() => {
    const newId = Math.max(0, ...project.lfBuses.map(b => b.id)) + 1;
    const newBus: Bus = { id: newId, name: `Bus ${newId}`, type: 'PQ', v: 1.0, theta: 0, pGen: 0, qGen: 0, pLoad: 0, qLoad: 0, baseKv: 220 };
    projectHistory.setState({ ...project, lfBuses: [...project.lfBuses, newBus] }, "Added Load Flow Bus");
  }, [project, projectHistory]);

  const addLfBranch = useCallback(() => {
    const newId = Math.max(0, ...project.lfBranches.map(b => b.id)) + 1;
    const fromBus = project.lfBuses.length > 0 ? project.lfBuses[0].id : 0;
    const toBus = project.lfBuses.length > 1 ? project.lfBuses[1].id : 0;
    const newBranch: Branch = { id: newId, fromBus, toBus, r: 0.01, x: 0.05, b: 0 };
    projectHistory.setState({ ...project, lfBranches: [...project.lfBranches, newBranch] }, "Added Load Flow Branch");
  }, [project, projectHistory]);

  const removeLfBus = useCallback((idx: number) => {
    const removedId = project.lfBuses[idx]?.id;
    const newBuses = project.lfBuses.filter((_, i) => i !== idx);
    const newBranches = removedId === undefined
      ? project.lfBranches
      : project.lfBranches.filter((br) => br.fromBus !== removedId && br.toBus !== removedId);
    projectHistory.setState({ ...project, lfBuses: newBuses, lfBranches: newBranches }, "Removed Load Flow Bus");
  }, [project, projectHistory]);

  const removeLfBranch = useCallback((idx: number) => {
    const newBranches = project.lfBranches.filter((_, i) => i !== idx);
    projectHistory.setState({ ...project, lfBranches: newBranches }, "Removed Load Flow Branch");
  }, [project, projectHistory]);

  const runLoadFlow = useCallback(() => {
    try {
      const res = runNewtonRaphsonLoadFlow(project.lfBuses, project.lfBranches, project.lfBaseMva);
      projectHistory.setState({ ...project, lfResult: res }, "Solved Load Flow");
      projectHistory.commit("Solved Load Flow");
    } catch (e) {
      console.error(e);
    }
  }, [project, projectHistory]);

  const runBaseline = useCallback(() => {
    const faultRes = calculateFaults(project.faultInputs);
    const xr = faultRes.zTotalPositive.x / Math.max(faultRes.zTotalPositive.r, 0.0001);
    const ik3A = faultRes.i3Phase * 1000;
    let lfRes = project.lfResult;
    try {
      lfRes = runNewtonRaphsonLoadFlow(project.lfBuses, project.lfBranches, project.lfBaseMva);
    } catch (e) {
      console.error(e);
    }
    projectHistory.setState(
      {
        ...project,
        faultResults: faultRes,
        lfResult: lfRes,
        scInputs: { ...project.scInputs, ik3: ik3A, xr },
        ctInputs: { ...project.ctInputs, faultCurrentA: ik3A, xrRatio: xr },
        protectionInputs: { ...project.protectionInputs, faultCurrentA: ik3A },
        hasLinkedFault: true,
        faultLinkedValues: { ik3: ik3A, xr },
      },
      "Ran Baseline (Fault Analysis + Load Flow)"
    );
    projectHistory.commit("Ran Baseline (Fault Analysis + Load Flow)");
    setStaleFaultDismissed(false);
    setStaleEarthmatFaultDismissed(false);
  }, [project, projectHistory]);

  const updateLossesInputs = useCallback((partial: Partial<LossesInputs>) => {
    projectHistory.setState(
      { ...project, lossesInputs: { ...project.lossesInputs, ...partial } },
      "Updated Losses & ROI parameters"
    );
  }, [project, projectHistory]);

  const updateAirClearancesInputs = useCallback((next: AirClearancesUnifiedInput) => {
    projectHistory.setState(
      { ...project, airClearancesInputs: next },
      "Updated Air Clearances parameters"
    );
  }, [project, projectHistory]);

  const updateLightningInputs = useCallback((next: LightningUnifiedInput) => {
    projectHistory.setState(
      { ...project, lightningInputs: next },
      "Updated Lightning Protection (DSLP) parameters"
    );
  }, [project, projectHistory]);

  const updateReactorInputs = useCallback((next: ReactorClearanceInput) => {
    projectHistory.setState(
      { ...project, reactorInputs: next },
      "Updated Air-Core Reactor parameters"
    );
  }, [project, projectHistory]);

  const updateEarthmatInputs = useCallback((partial: Partial<EarthmatInput>) => {
    projectHistory.setState(
      { ...project, earthmatInputs: { ...earthmatInputs, ...partial } },
      "Updated Earthmat Design parameters"
    );
  }, [earthmatInputs, project, projectHistory]);

  const earthmatFaultLinkStatus = useMemo(
    () =>
      evaluateEarthmatFaultLinkStatus({
        link: project.earthmatFaultLink,
        faultResults: project.faultResults,
        faultVoltageKv: project.faultInputs.voltageKv,
        earthmatInputs,
      }),
    [project.earthmatFaultLink, project.faultResults, project.faultInputs.voltageKv, earthmatInputs]
  );

  const handleLinkFaultToEarthmat = useCallback(() => {
    if (!project.faultResults) return;
    const { nextInputs, linkSnapshot } = linkEarthmatFromFault(
      earthmatInputs,
      project.faultResults,
      project.faultInputs.voltageKv
    );
    projectHistory.setState(
      {
        ...project,
        earthmatInputs: nextInputs,
        earthmatFaultLink: linkSnapshot,
      },
      `Linked Fault → Earthmat (3I0 = ${linkSnapshot.i3I0_kA.toFixed(3)} kA, SLG X/R = ${linkSnapshot.xr_slg.toFixed(2)})`
    );
    projectHistory.commit("Linked Fault Analysis SLG to Earthmat");
    setStaleEarthmatFaultDismissed(false);
  }, [project, earthmatInputs, projectHistory]);

  const handleUnlinkFaultFromEarthmat = useCallback(() => {
    const { nextInputs, linkSnapshot } = unlinkEarthmatFromFault(earthmatInputs);
    projectHistory.setState(
      {
        ...project,
        earthmatInputs: nextInputs,
        earthmatFaultLink: linkSnapshot,
      },
      "Unlinked Fault Analysis from Earthmat (reverted to manual 3I0 & X/R)"
    );
    projectHistory.commit("Unlinked Fault Analysis from Earthmat");
    setStaleEarthmatFaultDismissed(false);
  }, [project, earthmatInputs, projectHistory]);

  const handleResyncFaultToEarthmat = useCallback(() => {
    handleLinkFaultToEarthmat();
  }, [handleLinkFaultToEarthmat]);

  const handleSyncBilToLightning = useCallback(() => {
    const synced: LightningUnifiedInput = {
      ...lightningInputs,
      ieee998: {
        ...lightningInputs.ieee998,
        nominalVoltageKv: airClearancesInputs.ieee1427.nominalVoltageKv,
        bil_kV: airClearancesInputs.ieee1427.selectedBIL_kV,
      },
    };
    projectHistory.setState(
      { ...project, lightningInputs: synced },
      `Synced ${airClearancesInputs.ieee1427.nominalVoltageKv} kV / ${airClearancesInputs.ieee1427.selectedBIL_kV} kV BIL from Air Clearances`
    );
    projectHistory.commit("Synced BIL from Air Clearances to DSLP");
  }, [lightningInputs, airClearancesInputs, project, projectHistory]);

  const handleClearanceFeedToSC = useCallback((data: {
    phaseToPhaseClearanceM: number;
    voltageKv: number;
    sourceLabel: string;
  }) => {
    projectHistory.setState(
      {
        ...project,
        scInputs: {
          ...project.scInputs,
          clph: Number(data.phaseToPhaseClearanceM.toFixed(3)),
          vsys: data.voltageKv * 1000,
          aph: Math.max(project.scInputs.aph, Number(data.phaseToPhaseClearanceM.toFixed(2))),
        },
      },
      `Linked Air Clearances → SC Forces (${data.sourceLabel})`
    );
    projectHistory.commit(`Linked Air Clearances → SC Forces (${data.sourceLabel})`);
    setActiveModule("scforces");
  }, [project, projectHistory, setActiveModule]);

  // ─── Cross-module data flow ───
  const isStaleFault = project.hasLinkedFault && project.faultLinkedValues && project.faultResults &&
    (Math.abs(project.faultLinkedValues.ik3 - project.scInputs.ik3) > 0.1 ||
     Math.abs(project.faultLinkedValues.xr - project.scInputs.xr) > 0.01) && !staleFaultDismissed;
  const isStaleSag = project.hasLinkedSag && project.sagLinkedValues &&
    (Math.abs(project.sagLinkedValues.fst_kg - project.scInputs.fst_kg) > 0.1) && !staleSagDismissed;

  const homeRollup = useMemo(
    () =>
      buildHomeDashboardRollup({
        faultInputs: project.faultInputs,
        faultResults: project.faultResults,
        lfBuses: project.lfBuses,
        lfBranches: project.lfBranches,
        lfBaseMva: project.lfBaseMva,
        lfResult: project.lfResult,
        lossesInputs: project.lossesInputs,
        lossesDerived,
        ctInputs: project.ctInputs,
        ctDerived,
        protectionInputs: project.protectionInputs,
        protectionDerived,
        conductorSizingInputs,
        conductorSizingDerived,
        sagResults,
        scInputs: project.scInputs,
        scResults,
        scValidationErrors,
        airClearancesResults,
        lightningResults,
        reactorResults,
        earthmatResults,
        hasLinkedFault: project.hasLinkedFault,
        hasLinkedSag: project.hasLinkedSag,
        hasLinkedEarthmatFault: earthmatFaultLinkStatus.isLinked,
        isStaleFault: Boolean(isStaleFault),
        isStaleSag: Boolean(isStaleSag),
        isStaleEarthmatFault: earthmatFaultLinkStatus.isStale,
      }),
    [
      project.faultInputs,
      project.faultResults,
      project.lfBuses,
      project.lfBranches,
      project.lfBaseMva,
      project.lfResult,
      project.lossesInputs,
      lossesDerived,
      project.ctInputs,
      ctDerived,
      project.protectionInputs,
      protectionDerived,
      conductorSizingInputs,
      conductorSizingDerived,
      sagResults,
      project.scInputs,
      scResults,
      scValidationErrors,
      airClearancesResults,
      lightningResults,
      reactorResults,
      earthmatResults,
      project.hasLinkedFault,
      project.hasLinkedSag,
      earthmatFaultLinkStatus.isLinked,
      earthmatFaultLinkStatus.isStale,
      isStaleFault,
      isStaleSag,
    ]
  );

  const handleFaultFeedToSC = useCallback((data: { ik3_A: number; xr_ratio: number; voltage_kV: number }) => {
    const { phaseToPhaseClearanceM, suggestedPhaseSpacingM } = autoFillSCForcesFields(data.voltage_kV);
    const newScInputs = {
      ...project.scInputs,
      ik3: data.ik3_A,
      xr: data.xr_ratio,
      vsys: data.voltage_kV * 1000,
      clph: phaseToPhaseClearanceM,
      aph: suggestedPhaseSpacingM,
    };
    projectHistory.setState(
      {
        ...project,
        scInputs: newScInputs,
        faultLinkedValues: { ik3: data.ik3_A, xr: data.xr_ratio },
        hasLinkedFault: true,
      },
      `Linked Fault → SC Forces (I_k3 = ${(data.ik3_A / 1000).toFixed(1)} kA)`
    );
    projectHistory.commit(`Linked Fault → SC Forces (I_k3 = ${(data.ik3_A / 1000).toFixed(1)} kA)`);
    setStaleFaultDismissed(false);
    setActiveModule("scforces");
  }, [project, projectHistory, setActiveModule]);

  const handleSagFeedToSC = useCallback((data: { fst_kg: number; span_m: number; conductorName: string }) => {
    projectHistory.setState(
      {
        ...project,
        scInputs: { ...project.scInputs, fst_kg: data.fst_kg, lspan: data.span_m },
        sagLinkedValues: { fst_kg: data.fst_kg, span: data.span_m },
        hasLinkedSag: true,
      },
      `Linked Sag-Tension → SC Forces (F_st = ${data.fst_kg.toFixed(0)} kg)`
    );
    projectHistory.commit(`Linked Sag-Tension → SC Forces (F_st = ${data.fst_kg.toFixed(0)} kg)`);
    setStaleSagDismissed(false);
    setActiveModule("scforces");
  }, [project, projectHistory, setActiveModule]);

  // Count active links
  const activeLinksCount =
    (project.hasLinkedFault ? 1 : 0) +
    (project.hasLinkedSag ? 1 : 0) +
    (earthmatFaultLinkStatus.isLinked ? 1 : 0);

  // ─── File Management (New / Save / Load) ───
  const handleNewCase = useCallback(() => {
    if (window.confirm("Create a new case in the current project?")) {
      const pIdx = ws.workspace.projects.findIndex(p => p.id === ws.workspace.activeProjectId);
      if (pIdx === -1) return;
      const newName = prompt("Enter a name for the new case:", `Case ${ws.activeStudy.cases.length + 1}`);
      if (!newName) return;
      
      ws.duplicateCase(ws.activeCase.id, newName);
      setActiveModule("home");
    }
  }, [ws, setActiveModule]);

  const handleSaveCase = useCallback(() => {
    const exportData = {
      _version: "gridintel-workspace-v1",
      _exportedAt: new Date().toISOString(),
      workspace: ws.workspace,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gridintel_workspace_${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [ws.workspace]);

  const handleLoadCase = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (data._version === "gridintel-workspace-v1" && data.workspace) {
          ws.setWorkspace(migrateWorkspaceSchema(data.workspace));
          onWorkspaceReload();
          setActiveModule("home");
        } else if (data.state) {
          // Backward compatibility with single-case exports
          alert("Legacy single-case file detected. Creating a new project for it.");
          const newProjectName = data.projectName || "Imported Project";
          const now = Date.now();
          const newCaseId = `case-${now}`;
          const newStudyId = `study-${now}`;
          const newProjId = `proj-${now}`;
          ws.setWorkspace((prev) => ({
            ...prev,
            activeProjectId: newProjId,
            projects: [
              ...prev.projects,
              {
                id: newProjId,
                name: newProjectName,
                description: "",
                activeStudyId: newStudyId,
                studies: [
                  {
                    id: newStudyId,
                    name: "Imported Study",
                    description: "Imported single-case project",
                    activeCaseId: newCaseId,
                    cases: [
                      {
                        id: newCaseId,
                        name: "Base Case",
                        description: "Imported state",
                        createdAt: now,
                        updatedAt: now,
                        state: migrateProjectStateSchema(data.state),
                        isBaseCase: true,
                      },
                    ],
                  },
                ],
              },
            ],
          }));
          onWorkspaceReload();
          setActiveModule("home");
        } else {
          alert("Invalid workspace file.");
        }
      } catch (err) {
        alert("Failed to parse file. Please check the file format.");
        console.error(err);
      }
    };
    reader.readAsText(file);
  }, [ws, setActiveModule, onWorkspaceReload]);

  // ─── Global keyboard shortcuts ───
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ctrl+K → Command Palette
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandPaletteOpen(prev => !prev);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditingText = target && (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      );
      if (isEditingText) return;
      // Ctrl+Z → Undo
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        projectHistory.undo();
      }
      // Ctrl+Shift+Z or Ctrl+Y → Redo
      if ((e.metaKey || e.ctrlKey) && ((e.key === "z" && e.shiftKey) || e.key === "y")) {
        e.preventDefault();
        projectHistory.redo();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [projectHistory, setCommandPaletteOpen]);

  // Check if current module has inspector
  const showInspector = MODULES_WITH_INSPECTOR.includes(activeModule);

  const renderCanvas = () => {
    switch (activeModule) {
      case "home":
        return (
          <BentoHome
            rollup={homeRollup}
            onNavigate={setActiveModule}
            onOpenReport={handleOpenReport}
            onRunBaseline={runBaseline}
          />
        );
      case "projects":
        return (
          <ProjectManagerModule 
            workspace={ws.workspace}
            activeProjectId={ws.activeProject.id}
            activeStudyId={ws.activeStudy.id}
            activeCaseId={ws.activeCase.id}
            onCreateProject={ws.createProject}
            onSetActiveProject={ws.setActiveProject}
            onCreateStudy={ws.createStudy}
            onSetActiveStudy={ws.setActiveStudy}
            onDeleteStudy={ws.deleteStudy}
            onDeleteProject={ws.deleteProject}
            onCreateCase={ws.createCase}
            onDuplicateCase={ws.duplicateCase}
            onDeleteCase={ws.deleteCase}
            onSetActiveCase={(id) => { ws.setActiveCase(id); setActiveModule("home"); }}
          />
        );
      case "fault":
        return (
          <FaultCanvas
            inputs={project.faultInputs}
            results={project.faultResults}
            onFeedToSCForces={handleFaultFeedToSC}
            onFeedToEarthmat={() => {
              handleLinkFaultToEarthmat();
              setActiveModule("earthmat");
            }}
          />
        );
      case "scforces":
        return (
          <>
            {isStaleFault && (
              <div className="px-6 pt-4">
                <StaleWarning
                  message={`Fault Analysis values changed since last feed (I_k3 was ${project.faultLinkedValues!.ik3.toFixed(0)} A, now ${project.scInputs.ik3.toFixed(0)} A). SC Forces results may be outdated.`}
                  onRecalculate={() => {
                    if (project.faultResults) {
                      handleFaultFeedToSC({
                        ik3_A: project.faultResults.i3Phase * 1000,
                        xr_ratio: project.faultResults.zTotalPositive.x / Math.max(project.faultResults.zTotalPositive.r, 0.0001),
                        voltage_kV: project.faultInputs.voltageKv,
                      });
                    }
                  }}
                  onDismiss={() => setStaleFaultDismissed(true)}
                />
              </div>
            )}
            {isStaleSag && (
              <div className="px-6 pt-4">
                <StaleWarning
                  message={`Sag-Tension values changed since last feed (F_st was ${project.sagLinkedValues!.fst_kg.toFixed(0)} kg, now ${project.scInputs.fst_kg.toFixed(0)} kg). SC Forces results may be outdated.`}
                  onRecalculate={() => {
                    if (sagResults) {
                      handleSagFeedToSC({
                        fst_kg: sagResults.staticTension_kg,
                        span_m: project.sagInputs.span_m,
                        conductorName: project.sagInputs.conductorName,
                      });
                    }
                  }}
                  onDismiss={() => setStaleSagDismissed(true)}
                />
              </div>
            )}
            {scValidationErrors.length > 0 && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded text-sm mb-4">
                <strong>Validation Errors:</strong>
                <ul className="list-disc pl-5 mt-1">
                  {scValidationErrors.map((e, i) => (
                    <li key={i}>[{e.field}] {e.message}</li>
                  ))}
                </ul>
              </div>
            )}
            <SCForcesCanvas inputs={project.scInputs} results={scResults} />
          </>
        );
      case "sagtension":
        return <SagTensionCanvas inputs={project.sagInputs} results={sagResults} onFeedToSCForces={handleSagFeedToSC} />;
      case "history":
        return (
          <HistoryModule
            history={projectHistory.history}
            currentIndex={projectHistory.currentIndex}
            canUndo={projectHistory.canUndo}
            canRedo={projectHistory.canRedo}
            onUndo={projectHistory.undo}
            onRedo={projectHistory.redo}
            onRevertTo={projectHistory.revertTo}
            onDeleteEntry={projectHistory.deleteEntry}
            onClearHistory={projectHistory.clearHistory}
            onNavigate={setActiveModule}
          />
        );
      case "report":
        return (
          <ReportModule
            key={`${reportSession}-${reportTarget}`}
            initialReport={reportTarget}
            project={project}
            scResults={scResults}
            faultResults={project.faultResults}
            sagResults={sagResults}
            airClearancesResults={airClearancesResults}
            lightningResults={lightningResults}
            reactorResults={reactorResults}
            earthmatResults={earthmatResults}
          />
        );
      case "loadflow":
        return <LoadFlowCanvas buses={project.lfBuses} branches={project.lfBranches} result={project.lfResult} />;
      case "losses":
        return <LossesCanvas inputs={project.lossesInputs} onApplyConfig={updateLossesInputs} />;
      case "ctsizing":
        return <CTSizingCanvas inputs={project.ctInputs} />;
      case "protection":
        return <ProtectionCanvas inputs={project.protectionInputs} />;
      case "contingency":
        return <ContingencyCanvas buses={project.lfBuses} branches={project.lfBranches} baseMva={project.lfBaseMva} />;
      case "conductorsizing":
        return <ConductorSizingCanvas inputs={conductorSizingInputs} onUpdateInputs={updateConductorSizingInputs} />;
      case "earthmat":
        return (
          <EarthmatCanvas
            inputs={earthmatInputs}
            projectName={project.projectName}
            faultLinkStatus={earthmatFaultLinkStatus}
            staleFaultDismissed={staleEarthmatFaultDismissed}
            onLinkFromFault={handleLinkFaultToEarthmat}
            onUnlinkFault={handleUnlinkFaultFromEarthmat}
            onResyncFault={handleResyncFaultToEarthmat}
            onDismissStaleFault={() => setStaleEarthmatFaultDismissed(true)}
            onUpdate={updateEarthmatInputs}
            onApplyOptimization={updateEarthmatInputs}
          />
        );
      case "airclearances":
        return (
          <AirClearancesCanvas
            inputs={airClearancesInputs}
            onFeedToSCForces={handleClearanceFeedToSC}
          />
        );
      case "lightning":
        return (
          <LightningCanvas
            inputs={lightningInputs}
            linkedBilKv={airClearancesInputs.ieee1427.selectedBIL_kV}
            linkedVoltageKv={airClearancesInputs.ieee1427.nominalVoltageKv}
            onSyncBilFromClearances={handleSyncBilToLightning}
          />
        );
      case "reactorclearances":
        return (
          <ReactorClearanceCanvas
            inputs={reactorInputs}
            result={reactorResults}
          />
        );
      default: {
        const config = MODULE_CONFIG[activeModule];
        if (config) return <PlaceholderModule name={config.name} icon={config.icon} description={config.description} />;
        return null;
      }
    }
  };

  const renderInspector = () => {
    switch (activeModule) {
      case "fault":
        return (
          <FaultInspector
            inputs={project.faultInputs}
            onUpdate={updateFaultInputs}
            onCalculate={runFaultCalc}
          />
        );
      case "scforces":
        return (
          <SCForcesInspector
            inputs={project.scInputs}
            onUpdate={updateScInput}
            onUpdateInputs={updateScInputs}
            onCalculate={() => projectHistory.commit("Calculated SC Forces")}
            hasLinkedFault={project.hasLinkedFault}
            hasLinkedSag={project.hasLinkedSag}
          />
        );
      case "sagtension":
        return (
          <SagTensionInspector
            inputs={project.sagInputs}
            onUpdateInputs={updateSagInputs}
            results={sagResults}
          />
        );
      case "loadflow":
        return (
          <LoadFlowInspector
            buses={project.lfBuses}
            branches={project.lfBranches}
            onUpdateBus={updateLfBus}
            onUpdateBranch={updateLfBranch}
            onAddBus={addLfBus}
            onAddBranch={addLfBranch}
            onRemoveBus={removeLfBus}
            onRemoveBranch={removeLfBranch}
            onSolve={runLoadFlow}
            baseMva={project.lfBaseMva}
            onBaseMvaChange={(v) => projectHistory.setState({ ...project, lfBaseMva: v }, "Updated Load Flow Base MVA")}
          />
        );
      case "losses":
        return (
          <LossesInspector
            inputs={project.lossesInputs}
            onUpdate={updateLossesInputs}
          />
        );
      case "ctsizing":
        return (
          <CTSizingInspector
            inputs={project.ctInputs}
            onUpdate={updateCTInputs}
            hasLinkedFault={project.hasLinkedFault}
          />
        );
      case "protection":
        return (
          <ProtectionInspector
            inputs={project.protectionInputs}
            onUpdate={updateProtectionInputs}
            hasLinkedFault={project.hasLinkedFault}
          />
        );
      case "conductorsizing":
        return (
          <ConductorSizingInspector
            inputs={conductorSizingInputs}
            onUpdateInputs={updateConductorSizingInputs}
          />
        );
      case "earthmat":
        return (
          <EarthmatInspector
            inputs={earthmatInputs}
            faultLinkStatus={earthmatFaultLinkStatus}
            onLinkFromFault={handleLinkFaultToEarthmat}
            onUnlinkFault={handleUnlinkFaultFromEarthmat}
            onUpdate={updateEarthmatInputs}
          />
        );
      case "airclearances":
        return (
          <AirClearancesInspector
            inputs={airClearancesInputs}
            onUpdate={updateAirClearancesInputs}
          />
        );
      case "lightning":
        return (
          <LightningInspector
            inputs={lightningInputs}
            onUpdate={updateLightningInputs}
          />
        );
      case "reactorclearances":
        return (
          <ReactorClearanceInspector
            inputs={reactorInputs}
            onUpdate={updateReactorInputs}
          />
        );
      default:
        return null;
    }
  };

  const handleRunActiveModule = useCallback(() => {
    if (activeModule === "fault") {
      runFaultCalc();
    } else if (activeModule === "loadflow") {
      runLoadFlow();
    } else if (activeModule === "scforces") {
      projectHistory.commit("Calculated SC Forces");
    } else if (activeModule === "home") {
      runBaseline();
    }
  }, [activeModule, runFaultCalc, runLoadFlow, projectHistory, runBaseline]);

  return (
    <div className="h-screen flex flex-col bg-background text-foreground overflow-hidden print:h-auto print:overflow-visible">
      {/* Command Palette */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigate={setActiveModule}
        onRunCalculation={handleRunActiveModule}
        onNewCase={handleNewCase}
        onSaveCase={handleSaveCase}
        onLoadCase={handleLoadCase}
      />

      {/* Top Bar */}
      <div className="print:hidden">
        <TopBar
          activeModule={activeModule}
          projectName={projectName}
          activeStudyName={ws.activeStudy.name}
          activeCaseName={ws.activeCase.name}
          onProjectNameChange={setProjectName}
          systemVoltage_kV={project.faultInputs.voltageKv}
          baseMVA={project.faultInputs.sourceMva}
          activeLinksCount={activeLinksCount}
          onCommandPalette={() => setCommandPaletteOpen(true)}
          canUndo={projectHistory.canUndo}
          canRedo={projectHistory.canRedo}
          onUndo={projectHistory.undo}
          onRedo={projectHistory.redo}
          onNewCase={handleNewCase}
          onSaveCase={handleSaveCase}
          onLoadCase={handleLoadCase}
          onMobileSidebarToggle={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          onMobileInspectorToggle={() => setMobileInspectorOpen(!mobileInspectorOpen)}
          showInspectorToggle={showInspector}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden relative print:overflow-visible">
        
        {/* Mobile Backdrop for Sidebar */}
        {mobileSidebarOpen && (
          <div 
            className="fixed inset-0 z-40 bg-black/50 md:hidden print:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}

        {/* Left Sidebar */}
        <div className={`
          print:hidden
          absolute inset-y-0 left-0 z-50 transform transition-transform duration-300 md:relative md:translate-x-0 h-full
          ${mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}>
          <Sidebar
            activeModule={activeModule}
            onModuleChange={setActiveModule}
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          />
        </div>

        {/* Center Canvas */}
        <div className="flex-1 overflow-y-auto bg-background min-w-0 print:overflow-visible">
          {renderCanvas()}
        </div>

        {/* Mobile Backdrop for Inspector */}
        {mobileInspectorOpen && showInspector && (
          <div 
            className="fixed inset-0 z-40 bg-black/50 md:hidden print:hidden"
            onClick={() => setMobileInspectorOpen(false)}
          />
        )}

        {/* Right Inspector */}
        {showInspector && (
          <div className={`
            print:hidden
            absolute inset-y-0 right-0 z-50 transform transition-transform duration-300 md:relative md:translate-x-0 h-full
            ${mobileInspectorOpen ? "translate-x-0" : "translate-x-full"}
            w-[320px] shrink-0 border-l border-border bg-background overflow-y-auto shadow-2xl md:shadow-none
          `}>
            {renderInspector()}
          </div>
        )}
      </div>
    </div>
  );
}
