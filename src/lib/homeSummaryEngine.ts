// ============================================================================
// GridIntel — Home Command Center Rollup Engine (Phase 5)
//
// Pure, deterministic aggregation over all 13 engineering modules in
// CALCULATION_CATALOG using active case inputs/results without duplicating
// heavy solver work or inventing placeholder numbers.
// ============================================================================

import type { ModuleId } from "../components/v2/Sidebar";
import { CALCULATION_CATALOG } from "./calculationCatalog";
import type { AirClearancesUnifiedResult } from "./airClearancesEngine";
import type { LightningUnifiedResult } from "./lightningProtectionEngine";
import type { ReactorClearanceResult } from "./reactorClearanceEngine";
import type { EarthmatResult } from "./earthmatEngine";
import type { FaultInput, FaultResults } from "./faultSolver";
import type { Bus, Branch, LoadFlowResult } from "./loadFlowSolver";
import type { SagTensionResults } from "./sagTensionEngine";
import type { SCInputs, SCResults } from "./types/scForcesTypes";
import type { ValidationError } from "./scValidation";
import { calculateCTSizing, type CTSizingInputs, type CTSizingResults } from "./ctSizingEngine";
import { calculateProtection, type ProtectionInputs, type ProtectionResults } from "./protectionEngine";
import { CONDUCTORS, calculateRegulation, type SegmentInput } from "./gridCalculations";
import {
  ConductorSizingEngine,
  MATERIAL_PROPERTIES,
  type ConductorSizingState,
  type AmpacityResult,
  type SCWithstandResult,
} from "./conductorSizingEngine";
import { deriveWorstCaseVerification, type VerificationTag } from "./types/verification";

export type ModuleHealthStatus = "PASS" | "WARN" | "FAIL" | "NOT_RUN";

export type ReportTargetKey =
  | "scforces"
  | "fault"
  | "sagtension"
  | "airclearances"
  | "lightning"
  | "reactorclearances"
  | "earthmat";

export interface LossesSummaryInput {
  segments: SegmentInput[];
  voltageKv: number;
  conductor: string;
  powerFactor: number;
  regLimit: number;
  oltcPct: number;
  statcomEnabled: boolean;
  statcomBus: string;
  statcomMvar: number;
  energyRate_Rs_kWh: number;
  operatingHours_yr: number;
}

export interface LossesDerivedResult {
  cumulativeReg: number;
  totalActiveLoss: number;
  totalReactiveLoss: number;
  annualLossCost_Lakhs: number;
}

export interface ConductorSizingDerivedResult {
  ampacity: AmpacityResult;
  scWithstand: SCWithstandResult;
  isAmpacityPass: boolean;
  isSCPass: boolean;
}

export interface HomeModuleSummary {
  id: ModuleId;
  title: string;
  domain: "Electrical" | "Mechanical";
  phase?: number;
  standards: string[];
  status: ModuleHealthStatus;
  headline: string;
  subline: string;
  runtimeVerification: VerificationTag;
  isReproMode: boolean;
  linkStatus?: "LINKED" | "STALE";
  linkLabel?: string;
  reportKey?: ReportTargetKey;
  alertMessage?: string;
}

export interface HomeRollupAlert {
  id: string;
  moduleId: ModuleId;
  moduleTitle: string;
  severity: "FAIL" | "WARN";
  message: string;
}

export interface HomeDashboardCounts {
  total: number;
  electrical: number;
  mechanical: number;
  pass: number;
  warn: number;
  fail: number;
  notRun: number;
  needsAction: number;
  verifiedRuntime: number;
  analyticalRuntime: number;
  approximateRuntime: number;
  linkedActive: number;
  printableReports: number;
}

export interface HomeDashboardRollup {
  summaries: HomeModuleSummary[];
  counts: HomeDashboardCounts;
  alerts: HomeRollupAlert[];
  needsBaselineRun: boolean;
}

export function evaluateLossesQuick(inputs: LossesSummaryInput): LossesDerivedResult {
  const cond = CONDUCTORS[inputs.conductor];
  const R = cond?.r ?? 0.161;
  const X = cond?.x ?? 0.36;
  const res = calculateRegulation(
    inputs.segments,
    inputs.voltageKv,
    R,
    X,
    inputs.powerFactor,
    inputs.regLimit,
    inputs.oltcPct,
    inputs.statcomEnabled,
    inputs.statcomBus,
    inputs.statcomMvar
  );
  const annualLossEnergy_kWh = res.totalActiveLoss * inputs.operatingHours_yr * 1000;
  const annualLossCost_Lakhs = (annualLossEnergy_kWh * inputs.energyRate_Rs_kWh) / 100000;
  return {
    cumulativeReg: res.cumulativeReg,
    totalActiveLoss: res.totalActiveLoss,
    totalReactiveLoss: res.totalReactiveLoss,
    annualLossCost_Lakhs,
  };
}

export function evaluateConductorSizingQuick(
  inputs: ConductorSizingState
): ConductorSizingDerivedResult {
  const matProps = MATERIAL_PROPERTIES[inputs.conductorType] || MATERIAL_PROPERTIES.AAAC;
  const ampacity = ConductorSizingEngine.calculateAmpacity({
    resistanceAt20C: inputs.acResistanceAt20C,
    alphaR: matProps.alpha20,
    diameter: inputs.diameter,
    ambientTemp: inputs.ambientTemp,
    maxTemp: inputs.maxOperatingTemp,
    windSpeed: inputs.windSpeed,
    solarRadiation: inputs.solarRadiation,
    absorptivity: inputs.absorptivity,
    emissivity: inputs.emissivity,
    nSubConductors: inputs.nSubConductors,
    lambdaEvaluation: inputs.lambdaEvaluation,
    kelvinOffset: 273.15,
  });

  const scWithstand = ConductorSizingEngine.calculateSCWithstand({
    shortCircuitCurrent: inputs.requiredFaultCurrent,
    duration: inputs.faultDuration,
    area: inputs.crossSectionArea,
    nSubConductors: inputs.nSubConductors,
    k20: matProps.k20,
    c: matProps.c,
    rho: matProps.rho,
    alpha20: matProps.alpha20,
    initialTemp: inputs.initialTemp,
    finalTemp: inputs.maxSCTemp,
  });

  return {
    ampacity,
    scWithstand,
    isAmpacityPass: ampacity.I_max_total >= inputs.requiredContinuousCurrent,
    isSCPass: scWithstand.isSuitable,
  };
}

export interface HomeSummaryInputBundle {
  faultInputs: FaultInput;
  faultResults: FaultResults | null;
  lfBuses: Bus[];
  lfBranches: Branch[];
  lfBaseMva: number;
  lfResult: LoadFlowResult | null;
  lossesInputs: LossesSummaryInput;
  lossesDerived?: LossesDerivedResult;
  ctInputs: CTSizingInputs;
  ctDerived?: CTSizingResults;
  protectionInputs: ProtectionInputs;
  protectionDerived?: ProtectionResults;
  conductorSizingInputs: ConductorSizingState;
  conductorSizingDerived?: ConductorSizingDerivedResult;
  sagResults: SagTensionResults;
  scInputs: SCInputs;
  scResults: SCResults | null;
  scValidationErrors: ValidationError[];
  airClearancesResults: AirClearancesUnifiedResult;
  lightningResults: LightningUnifiedResult;
  reactorResults: ReactorClearanceResult;
  earthmatResults: EarthmatResult;
  hasLinkedFault: boolean;
  hasLinkedSag: boolean;
  hasLinkedEarthmatFault?: boolean;
  isStaleFault?: boolean;
  isStaleSag?: boolean;
  isStaleEarthmatFault?: boolean;
}

export function buildHomeDashboardRollup(bundle: HomeSummaryInputBundle): HomeDashboardRollup {
  const lossesRes = bundle.lossesDerived ?? evaluateLossesQuick(bundle.lossesInputs);
  const ctRes = bundle.ctDerived ?? calculateCTSizing(bundle.ctInputs);
  const protRes = bundle.protectionDerived ?? calculateProtection(bundle.protectionInputs);
  const condRes = bundle.conductorSizingDerived ?? evaluateConductorSizingQuick(bundle.conductorSizingInputs);

  const catalogEntries = CALCULATION_CATALOG.filter(
    (entry): entry is typeof entry & { domain: "Electrical" | "Mechanical" } =>
      entry.domain === "Electrical" || entry.domain === "Mechanical"
  );

  const summaries: HomeModuleSummary[] = catalogEntries.map((entry) => {
    const base = {
      id: entry.id,
      title: entry.title,
      domain: entry.domain,
      phase: entry.phase,
      standards: entry.standards,
    };

    switch (entry.id) {
      case "fault": {
        const res = bundle.faultResults;
        if (!res) {
          return {
            ...base,
            status: "NOT_RUN",
            headline: "Not run yet",
            subline: `Configured: ${bundle.faultInputs.voltageKv} kV · ${bundle.faultInputs.sourceMva} MVA`,
            runtimeVerification: entry.overallVerification,
            isReproMode: false,
            linkStatus: bundle.hasLinkedFault ? "LINKED" : undefined,
            linkLabel: bundle.hasLinkedFault ? "Linked → SC / CT / Prot" : undefined,
            reportKey: "fault",
          };
        }
        return {
          ...base,
          status: "PASS",
          headline: `I''k3 ${res.i3Phase.toFixed(2)} kA · ip ${res.ip3Phase.toFixed(2)} kA`,
          subline: `SLG ${res.iLineToGround.toFixed(2)} kA · ${bundle.faultInputs.voltageKv} kV`,
          runtimeVerification: deriveWorstCaseVerification(res.clauseReferences.map((c) => c.verification)),
          isReproMode: false,
          linkStatus:
            bundle.isStaleFault || bundle.isStaleEarthmatFault
              ? "STALE"
              : bundle.hasLinkedFault || bundle.hasLinkedEarthmatFault
              ? "LINKED"
              : undefined,
          linkLabel:
            bundle.isStaleFault && bundle.isStaleEarthmatFault
              ? "Downstream SC & Earthmat stale"
              : bundle.isStaleFault
              ? "Downstream SC stale"
              : bundle.isStaleEarthmatFault
              ? "Downstream Earthmat stale"
              : bundle.hasLinkedFault && bundle.hasLinkedEarthmatFault
              ? "Linked → SC / CT / Prot / Earthmat"
              : bundle.hasLinkedEarthmatFault
              ? "Linked → Earthmat (3I0, X/R)"
              : bundle.hasLinkedFault
              ? "Linked → SC / CT / Prot"
              : undefined,
          reportKey: "fault",
        };
      }

      case "loadflow": {
        const lf = bundle.lfResult;
        if (!lf) {
          return {
            ...base,
            status: "NOT_RUN",
            headline: "Not run yet",
            subline: `${bundle.lfBuses.length} buses · ${bundle.lfBranches.length} branches · ${bundle.lfBaseMva} MVA`,
            runtimeVerification: entry.overallVerification,
            isReproMode: false,
          };
        }
        const voltages = lf.buses.map((b) => b.v);
        const minV = voltages.length > 0 ? Math.min(...voltages) : 1;
        const maxV = voltages.length > 0 ? Math.max(...voltages) : 1;
        const totalLoss = lf.branches.reduce((acc, b) => acc + b.losses, 0);
        const status: ModuleHealthStatus =
          !lf.converged || minV < 0.9 || maxV > 1.1
            ? "FAIL"
            : minV < 0.95 || maxV > 1.05
            ? "WARN"
            : "PASS";
        return {
          ...base,
          status,
          headline: `V ${minV.toFixed(3)}–${maxV.toFixed(3)} pu · ${totalLoss.toFixed(2)} MW loss`,
          subline: `${lf.converged ? `Converged (${lf.iterations} iter)` : "Did not converge"} · ${lf.buses.length} buses`,
          runtimeVerification: entry.overallVerification,
          isReproMode: false,
          alertMessage:
            status === "FAIL"
              ? !lf.converged
                ? "Newton-Raphson load flow did not converge."
                : `Bus voltage out of ±10% band (${minV.toFixed(3)}–${maxV.toFixed(3)} pu).`
              : status === "WARN"
              ? `Bus voltage outside ±5% band (${minV.toFixed(3)}–${maxV.toFixed(3)} pu).`
              : undefined,
        };
      }

      case "losses": {
        const reg = lossesRes.cumulativeReg;
        const lim = bundle.lossesInputs.regLimit;
        const status: ModuleHealthStatus = reg > lim ? "FAIL" : reg > lim * 0.85 ? "WARN" : "PASS";
        return {
          ...base,
          status,
          headline: `Reg ${reg.toFixed(2)}% (lim ${lim}%) · ${lossesRes.totalActiveLoss.toFixed(2)} MW`,
          subline: `₹${lossesRes.annualLossCost_Lakhs.toFixed(1)} L/yr across ${bundle.lossesInputs.segments.length} segs`,
          runtimeVerification: entry.overallVerification,
          isReproMode: false,
          alertMessage:
            status === "FAIL"
              ? `Feeder regulation (${reg.toFixed(2)}%) exceeds ${lim}% limit.`
              : status === "WARN"
              ? `Feeder regulation (${reg.toFixed(2)}%) approaching ${lim}% limit.`
              : undefined,
        };
      }

      case "contingency": {
        const nBranches = bundle.lfBranches.length;
        const status: ModuleHealthStatus = nBranches === 0 ? "WARN" : "NOT_RUN";
        return {
          ...base,
          status,
          headline: nBranches > 0 ? `${nBranches} N-1 outage scenarios ready` : "No branches configured",
          subline: `${bundle.lfBuses.length} buses · On-demand NR sweep`,
          runtimeVerification: entry.overallVerification,
          isReproMode: false,
          alertMessage: nBranches === 0 ? "Add Load Flow branches to run N-1 outage screening." : undefined,
        };
      }

      case "protection": {
        const margin = protRes.discriminationMarginS;
        const status: ModuleHealthStatus = protRes.isCoordinated
          ? "PASS"
          : !Number.isFinite(margin) || margin < 0
          ? "FAIL"
          : "WARN";
        return {
          ...base,
          status,
          headline: Number.isFinite(margin)
            ? `Margin ${margin.toFixed(3)} s · Down ${protRes.downstream.tripTimeS.toFixed(2)} s`
            : "No relay pickup at fault level",
          subline: `${bundle.protectionInputs.upstreamRelay.curveType}/${bundle.protectionInputs.downstreamRelay.curveType} @ ${(bundle.protectionInputs.faultCurrentA / 1000).toFixed(1)} kA`,
          runtimeVerification: entry.overallVerification,
          isReproMode: false,
          linkStatus: bundle.hasLinkedFault ? "LINKED" : undefined,
          linkLabel: bundle.hasLinkedFault ? "Auto-fed from Fault" : undefined,
          alertMessage:
            status !== "PASS"
              ? Number.isFinite(margin)
                ? `Relay grading margin (${margin.toFixed(3)} s) outside 0.20–0.60 s window.`
                : "Protection relay fails to pick up at current fault level."
              : undefined,
        };
      }

      case "ctsizing": {
        const status: ModuleHealthStatus = ctRes.isAdequate ? "PASS" : "FAIL";
        return {
          ...base,
          status,
          headline: `Req Vkp ${ctRes.requiredVkpV.toFixed(0)} V vs ${ctRes.estimatedActualVkpV.toFixed(0)} V`,
          subline: `${bundle.ctInputs.ctPrimaryA}/${bundle.ctInputs.ctSecondaryA} A · ALF req ${ctRes.alfRequired.toFixed(1)}`,
          runtimeVerification: entry.overallVerification,
          isReproMode: false,
          linkStatus: bundle.hasLinkedFault ? "LINKED" : undefined,
          linkLabel: bundle.hasLinkedFault ? "Auto-fed from Fault" : undefined,
          alertMessage:
            status === "FAIL"
              ? `CT saturation risk: required Vkp (${ctRes.requiredVkpV.toFixed(0)} V) exceeds estimated ${ctRes.estimatedActualVkpV.toFixed(0)} V.`
              : undefined,
        };
      }

      case "earthmat": {
        const r = bundle.earthmatResults;
        const bodyWeight = r.verdict.bodyWeight ?? (r.inputs.bodyWeight === 50 ? 50 : 70);
        const isSafe = !r.verdict.hasFatalErrors && (r.verdict.overallSafe ?? (bodyWeight === 50 ? r.verdict.overallSafe50 : r.verdict.overallSafe70));
        const activeTouchLimit = bodyWeight === 50 ? r.step3.Etouch50 : r.step3.Etouch70;
        const isStaleEm = Boolean(bundle.isStaleEarthmatFault);
        const status: ModuleHealthStatus = !isSafe
          ? "FAIL"
          : r.verdict.warnings.length > 0 || isStaleEm
          ? "WARN"
          : "PASS";
        return {
          ...base,
          status,
          headline: r.verdict.hasFatalErrors
            ? `INVALID (n = ${r.step8.n.toFixed(2)}) · Check Geometry`
            : `Rg ${r.step5.Rg.toFixed(3)} Ω · Em ${r.step8.Em.toFixed(0)} V`,
          subline: `${bodyWeight}kg Touch lim ${activeTouchLimit.toFixed(0)} V · ${r.inputs.Vs} kV`,
          runtimeVerification: r.worstCaseVerification,
          isReproMode: Boolean(r.inputs.reproductionMode),
          linkStatus: isStaleEm ? "STALE" : bundle.hasLinkedEarthmatFault ? "LINKED" : undefined,
          linkLabel: isStaleEm
            ? "Upstream Fault stale"
            : bundle.hasLinkedEarthmatFault
            ? "Linked ← Fault (3I0, X/R)"
            : undefined,
          reportKey: "earthmat",
          alertMessage:
            status === "FAIL"
              ? r.verdict.fatalErrors[0] || r.verdict.reasons[0] || `Earthmat thermal/potential check failed (${r.verdict.summaryStatus}).`
              : isStaleEm
              ? "Upstream Fault Analysis changed since last Earthmat sync (3I0 / X/R). Re-sync in Earthmat."
              : status === "WARN"
              ? r.verdict.warnings[0]
              : undefined,
        };
      }

      case "airclearances": {
        const r = bundle.airClearancesResults;
        const warningsCount = r.en50341.warnings.length + r.ieee1427.warnings.length;
        const status: ModuleHealthStatus = !r.ieee1427.insulation.isSelectedBILAdequate
          ? "FAIL"
          : warningsCount > 0
          ? "WARN"
          : "PASS";
        return {
          ...base,
          status,
          headline: `P-P ${r.ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2)} m · P-E ${r.ceaBenchmark.recommendedDesignPhaseToEarth_m.toFixed(2)} m`,
          subline: `${r.ieee1427.inputs.nominalVoltageKv} kV @ ${r.ieee1427.inputs.altitudeM} m · BIL ${r.ieee1427.inputs.selectedBIL_kV} kV`,
          runtimeVerification: r.overallWorstCaseVerification,
          isReproMode:
            r.ieee1427.inputs.calculationMode === "reproduction" ||
            r.en50341.inputs.calculationMode === "reproduction",
          reportKey: "airclearances",
          alertMessage:
            status === "FAIL"
              ? `Selected BIL (${r.ieee1427.inputs.selectedBIL_kV} kV) below required surge coordination level.`
              : status === "WARN"
              ? r.ieee1427.warnings[0] || r.en50341.warnings[0]
              : undefined,
        };
      }

      case "lightning": {
        const r = bundle.lightningResults;
        const warningsCount = r.ieee998.warnings.length + r.iec62305.warnings.length;
        const protectedCount = r.ieee998.targetResults.filter((t) => t.status === "PROTECTED").length;
        const status: ModuleHealthStatus = !r.ieee998.allTargetsProtected
          ? "FAIL"
          : warningsCount > 0
          ? "WARN"
          : "PASS";
        return {
          ...base,
          status,
          headline: `S = ${r.ieee998.governingStrikeDistance_m.toFixed(2)} m · ${protectedCount}/${r.ieee998.targetResults.length} Protected`,
          subline: `Bldg R1 ${r.iec62305.R1_unprotected.toExponential(2)}/yr · LPS ${r.iec62305.appliedLpsClass}`,
          runtimeVerification: r.overallWorstCaseVerification,
          isReproMode:
            r.ieee998.inputs.calculationMode === "reproduction" ||
            r.iec62305.inputs.calculationMode === "reproduction",
          reportKey: "lightning",
          alertMessage:
            status === "FAIL"
              ? r.ieee998.warnings[0] || "Switchyard conductor shielding unprotected under Rolling Sphere check."
              : status === "WARN"
              ? r.iec62305.warnings[0] || r.ieee998.warnings[0]
              : undefined,
        };
      }

      case "conductorsizing": {
        const ok = condRes.isAmpacityPass && condRes.isSCPass;
        const status: ModuleHealthStatus = ok ? "PASS" : "FAIL";
        const scKa = condRes.scWithstand.I_sc_max_total / 1000;
        return {
          ...base,
          status,
          headline: `I_max ${condRes.ampacity.I_max_total.toFixed(0)} A · I_sc ${scKa.toFixed(1)} kA`,
          subline: `${bundle.conductorSizingInputs.conductorName} (${bundle.conductorSizingInputs.nSubConductors}×${bundle.conductorSizingInputs.crossSectionArea} mm²)`,
          runtimeVerification: condRes.scWithstand.error ? "APPROXIMATE" : entry.overallVerification,
          isReproMode: false,
          alertMessage: !condRes.isAmpacityPass
            ? `Continuous ampacity (${condRes.ampacity.I_max_total.toFixed(0)} A) < required ${bundle.conductorSizingInputs.requiredContinuousCurrent} A.`
            : !condRes.isSCPass
            ? condRes.scWithstand.error ||
              `SC withstand (${scKa.toFixed(1)} kA) < required ${(bundle.conductorSizingInputs.requiredFaultCurrent / 1000).toFixed(1)} kA.`
            : undefined,
        };
      }

      case "sagtension": {
        const r = bundle.sagResults;
        const safe = r.clearance_check && r.uts_check && r.initial_uts_check;
        const status: ModuleHealthStatus = safe ? "PASS" : "FAIL";
        return {
          ...base,
          status,
          headline: `Max Sag ${r.maxSag_m.toFixed(2)} m · Min Clr ${r.minClearance_m.toFixed(2)} m`,
          subline: `F_st ${r.staticTension_kg.toFixed(0)} kg @ ${r.rulingSpan_m.toFixed(0)} m span`,
          runtimeVerification: entry.overallVerification,
          isReproMode: false,
          linkStatus: bundle.isStaleSag ? "STALE" : bundle.hasLinkedSag ? "LINKED" : undefined,
          linkLabel: bundle.isStaleSag
            ? "Downstream SC stale"
            : bundle.hasLinkedSag
            ? "Linked → SC Forces"
            : undefined,
          reportKey: "sagtension",
          alertMessage: !safe
            ? !r.clearance_check
              ? `Ground clearance (${r.minClearance_m.toFixed(2)} m) below IS 802 minimum.`
              : "Conductor tension exceeds UTS safety limit."
            : undefined,
        };
      }

      case "scforces": {
        const r = bundle.scResults;
        const hasValidationErr = bundle.scValidationErrors.length > 0 || !r;
        const isUnsafe =
          hasValidationErr ||
          !r.clCheck ||
          r.subCondClash === true;
        const isStale = Boolean(bundle.isStaleFault || bundle.isStaleSag);
        const hasWarn = !isUnsafe && (isStale || r.warnings.length > 0);
        const status: ModuleHealthStatus = isUnsafe ? "FAIL" : hasWarn ? "WARN" : "PASS";
        const runtimeVerification: VerificationTag =
          bundle.scInputs.nc > 1 || (r?.ffdTriggered && r.ffdMethodSelected !== "DISABLED")
            ? "APPROXIMATE"
            : "VERIFIED";

        return {
          ...base,
          status,
          headline: r
            ? `F_max ${(r.Fmax / 1000).toFixed(2)} kN · Clr ${r.clCheck ? "OK" : "FAIL"}`
            : "Invalid SC input",
          subline: r
            ? `F_t ${(r.Ftd / 1000).toFixed(1)} kN · F_pi ${(r.Fpi / 1000).toFixed(1)} kN`
            : bundle.scValidationErrors[0]?.message ?? "Review SC inputs",
          runtimeVerification,
          isReproMode: false,
          linkStatus: isStale
            ? "STALE"
            : bundle.hasLinkedFault || bundle.hasLinkedSag
            ? "LINKED"
            : undefined,
          linkLabel: isStale
            ? "Upstream Fault/Sag stale"
            : bundle.hasLinkedFault || bundle.hasLinkedSag
            ? "Synced ← Fault/Sag"
            : undefined,
          reportKey: "scforces",
          alertMessage: hasValidationErr
            ? bundle.scValidationErrors[0]?.message ?? "SC Forces input validation error."
            : !r.clCheck
            ? `Dynamic swing clearance a_min (${r.amin.toFixed(2)} m) < a_min_req (${r.amin_req.toFixed(2)} m).`
            : r.subCondClash
            ? "Sub-conductor bundle clash predicted during short circuit."
            : isStale
            ? "Upstream Fault Analysis or Sag-Tension changed since last SC link."
            : r.warnings[0],
        };
      }

      case "reactorclearances": {
        const r = bundle.reactorResults;
        const status: ModuleHealthStatus =
          r.overallStatus === "FAIL" ? "FAIL" : r.overallStatus === "WARNING" ? "WARN" : "PASS";
        return {
          ...base,
          status,
          headline: `MC2 ${r.clearances.MC2_m.toFixed(2)} m · Loop ${r.loopCurrent.effectiveCurrentForSelectedRouting_A_rms.toFixed(0)} A`,
          subline: `${r.inputs.nominalVoltageKv} kV ${r.inputs.frequency_Hz} Hz · Eddy ${r.eddyLoss.specificEddyLoss_W_m.toFixed(0)} W/m`,
          runtimeVerification: r.worstCaseVerification,
          isReproMode: r.inputs.calculationMode === "reproduction",
          reportKey: "reactorclearances",
          alertMessage: status !== "PASS" ? r.warnings[0] || `Reactor clearance status: ${r.overallStatus}` : undefined,
        };
      }

      default:
        return {
          ...base,
          status: "NOT_RUN",
          headline: "Configured",
          subline: entry.description,
          runtimeVerification: entry.overallVerification,
          isReproMode: false,
        };
    }
  });

  const counts: HomeDashboardCounts = {
    total: summaries.length,
    electrical: summaries.filter((s) => s.domain === "Electrical").length,
    mechanical: summaries.filter((s) => s.domain === "Mechanical").length,
    pass: summaries.filter((s) => s.status === "PASS").length,
    warn: summaries.filter((s) => s.status === "WARN").length,
    fail: summaries.filter((s) => s.status === "FAIL").length,
    notRun: summaries.filter((s) => s.status === "NOT_RUN").length,
    needsAction: summaries.filter((s) => s.status === "FAIL" || s.status === "WARN" || s.linkStatus === "STALE").length,
    verifiedRuntime: summaries.filter((s) => s.runtimeVerification === "VERIFIED").length,
    analyticalRuntime: summaries.filter((s) => s.runtimeVerification === "ANALYTICAL_DERIVATION").length,
    approximateRuntime: summaries.filter((s) => s.runtimeVerification === "APPROXIMATE").length,
    linkedActive:
      (bundle.hasLinkedFault ? 1 : 0) +
      (bundle.hasLinkedSag ? 1 : 0) +
      (bundle.hasLinkedEarthmatFault ? 1 : 0),
    printableReports: summaries.filter((s) => Boolean(s.reportKey)).length,
  };

  const alerts: HomeRollupAlert[] = summaries
    .filter((s): s is HomeModuleSummary & { alertMessage: string } =>
      Boolean(s.alertMessage) && (s.status === "FAIL" || s.status === "WARN" || s.linkStatus === "STALE")
    )
    .map((s) => ({
      id: `alert-${s.id}`,
      moduleId: s.id,
      moduleTitle: s.title,
      severity: s.status === "FAIL" ? "FAIL" : "WARN",
      message: s.alertMessage,
    }));

  return {
    summaries,
    counts,
    alerts,
    needsBaselineRun: bundle.faultResults === null || bundle.lfResult === null,
  };
}
