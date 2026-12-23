import { describe, it, expect } from "vitest";
import {
  buildHomeDashboardRollup,
  type HomeSummaryInputBundle,
} from "../src/lib/homeSummaryEngine";
import { calculateEarthmat, getEarthmatPreset } from "../src/lib/earthmatEngine";
import { computeUnifiedAirClearances, getDefaultAirClearancesInput } from "../src/lib/airClearancesEngine";
import { computeUnifiedLightningProtection, getDefaultLightningInput } from "../src/lib/lightningProtectionEngine";
import {
  computeReactorClearances,
  getDefaultReactorInput,
  getPresetReactorTcrCaseStudy,
} from "../src/lib/reactorClearanceEngine";
import { getDefaultConductorSizingState } from "../src/lib/conductorSizingEngine";
import { computeSagTension, getDefaultSagTensionInputs } from "../src/lib/sagTensionEngine";
import { computeSCForces, getDefaultInputs as getDefaultScInputs } from "../src/lib/scForcesEngine";
import { calculateFaults, type FaultInput } from "../src/lib/faultSolver";
import { runNewtonRaphsonLoadFlow, type Bus, type Branch } from "../src/lib/loadFlowSolver";
import { getDefaultCTSizingInputs } from "../src/lib/ctSizingEngine";
import { getDefaultProtectionInputs } from "../src/lib/protectionEngine";

function createDefaultBundle(): HomeSummaryInputBundle {
  const faultInputs: FaultInput = {
    voltageKv: 220,
    sourceMva: 1000,
    lineLengthKm: 15,
    lineRPerKm: 0.0687,
    lineXPerKm: 0.32,
    zeroSeqRMultiplier: 3,
    zeroSeqXMultiplier: 3,
    cFactor: 1.1,
    sourceGroundingType: "solid",
    sourceR0Mult: 2,
    sourceX0Mult: 2,
    faultLocationKm: 15,
    includeTransformer: false,
    transformerMva: 100,
    transformerReactancePct: 12.5,
    tk1: 1,
  };
  const lfBuses: Bus[] = [
    { id: 1, name: "Grid Slack", type: "Slack", v: 1.02, theta: 0, pGen: 0, qGen: 0, pLoad: 0, qLoad: 0, baseKv: 220 },
    { id: 2, name: "Substation Bus 2", type: "PQ", v: 1.0, theta: 0, pGen: 0, qGen: 0, pLoad: 45, qLoad: 15, baseKv: 220 },
  ];
  const lfBranches: Branch[] = [
    { id: 1, fromBus: 1, toBus: 2, r: 0.01, x: 0.05, b: 0.01 },
  ];
  const scInputs = getDefaultScInputs();

  return {
    faultInputs,
    faultResults: null,
    lfBuses,
    lfBranches,
    lfBaseMva: 100,
    lfResult: null,
    lossesInputs: {
      segments: [{ km: 12, mva: 18, df: 1.0, label: "S1" }],
      voltageKv: 132,
      conductor: "panther",
      powerFactor: 0.92,
      regLimit: 5,
      oltcPct: 0,
      statcomEnabled: false,
      statcomBus: "0",
      statcomMvar: 0,
      energyRate_Rs_kWh: 5.5,
      operatingHours_yr: 8000,
    },
    ctInputs: getDefaultCTSizingInputs(),
    protectionInputs: getDefaultProtectionInputs(),
    conductorSizingInputs: getDefaultConductorSizingState(),
    sagResults: computeSagTension(getDefaultSagTensionInputs()),
    scInputs,
    scResults: computeSCForces(scInputs),
    scValidationErrors: [],
    airClearancesResults: computeUnifiedAirClearances(getDefaultAirClearancesInput("220kv")),
    lightningResults: computeUnifiedLightningProtection(getDefaultLightningInput("400kv_gilgel")),
    reactorResults: computeReactorClearances(getDefaultReactorInput("400kv_shunt")),
    earthmatResults: calculateEarthmat(getEarthmatPreset("33kv_substation", "physics")),
    hasLinkedFault: false,
    hasLinkedSag: false,
  };
}

describe("Phase 5 — Home Command Center Rollup Engine Audit", () => {
  it("lists all 13 catalog modules cleanly and separates NOT_RUN baseline items from failure alerts", () => {
    const bundle = createDefaultBundle();
    const rollup = buildHomeDashboardRollup(bundle);

    expect(rollup.counts.total).toBe(13);
    expect(rollup.counts.electrical).toBe(9);
    expect(rollup.counts.mechanical).toBe(4);
    expect(rollup.counts.printableReports).toBe(7);
    expect(rollup.needsBaselineRun).toBe(true);

    // Fault & Load Flow are NOT_RUN on a fresh project and should NOT spam alerts
    const faultCard = rollup.summaries.find((s) => s.id === "fault")!;
    const lfCard = rollup.summaries.find((s) => s.id === "loadflow")!;
    expect(faultCard.status).toBe("NOT_RUN");
    expect(lfCard.status).toBe("NOT_RUN");
    expect(rollup.alerts.some((a) => a.moduleId === "fault" || a.moduleId === "loadflow")).toBe(false);
  });

  it("reflects runtime verification tags dynamically when switching Physics <-> PDF Reproduction", () => {
    const physBundle = createDefaultBundle();
    const physRollup = buildHomeDashboardRollup(physBundle);
    const earthPhys = physRollup.summaries.find((s) => s.id === "earthmat")!;
    expect(earthPhys.isReproMode).toBe(false);
    expect(earthPhys.runtimeVerification).toBe("VERIFIED");

    const reproBundle: HomeSummaryInputBundle = {
      ...physBundle,
      earthmatResults: calculateEarthmat(getEarthmatPreset("ieee80_excel_70kg", "reproduction")),
    };
    const reproRollup = buildHomeDashboardRollup(reproBundle);
    const earthRepro = reproRollup.summaries.find((s) => s.id === "earthmat")!;
    expect(earthRepro.isReproMode).toBe(true);
    expect(earthRepro.runtimeVerification).toBe("APPROXIMATE");
  });

  it("propagates Fault-to-Earthmat Linked and Stale statuses and active link counts in Home rollup", () => {
    const base = createDefaultBundle();
    const safeEarthmat = calculateEarthmat(getEarthmatPreset("ieee80_excel_70kg", "physics"));
    const linkedRollup = buildHomeDashboardRollup({
      ...base,
      earthmatResults: safeEarthmat,
      hasLinkedEarthmatFault: true,
      isStaleEarthmatFault: false,
    });
    const earthLinked = linkedRollup.summaries.find((s) => s.id === "earthmat")!;
    expect(earthLinked.linkStatus).toBe("LINKED");
    expect(earthLinked.linkLabel).toContain("3I0, X/R");
    expect(linkedRollup.counts.linkedActive).toBe(1);

    const staleRollup = buildHomeDashboardRollup({
      ...base,
      earthmatResults: safeEarthmat,
      hasLinkedEarthmatFault: true,
      isStaleEarthmatFault: true,
    });
    const earthStale = staleRollup.summaries.find((s) => s.id === "earthmat")!;
    expect(earthStale.linkStatus).toBe("STALE");
    expect(earthStale.status).toBe("WARN");
    expect(staleRollup.alerts.some((a) => a.moduleId === "earthmat")).toBe(true);
  });

  it("flags live failures, stale upstream links, and updates counts after running baseline Fault + Load Flow", () => {
    const base = createDefaultBundle();
    const faultResults = calculateFaults(base.faultInputs);
    const lfResult = runNewtonRaphsonLoadFlow(base.lfBuses, base.lfBranches, base.lfBaseMva);

    const updated = buildHomeDashboardRollup({
      ...base,
      faultResults,
      lfResult,
      hasLinkedFault: true,
      isStaleFault: true,
      reactorResults: computeReactorClearances(getPresetReactorTcrCaseStudy("physics")),
    });

    expect(updated.needsBaselineRun).toBe(false);
    expect(updated.summaries.find((s) => s.id === "fault")!.status).toBe("PASS");
    expect(updated.summaries.find((s) => s.id === "loadflow")!.status).toBe("PASS");

    const reactor = updated.summaries.find((s) => s.id === "reactorclearances")!;
    expect(reactor.status).toBe("FAIL");
    expect(updated.alerts.some((a) => a.moduleId === "reactorclearances" && a.severity === "FAIL")).toBe(true);

    const sc = updated.summaries.find((s) => s.id === "scforces")!;
    expect(sc.linkStatus).toBe("STALE");
    expect(updated.alerts.some((a) => a.moduleId === "scforces")).toBe(true);
  });
});
