import { describe, it, expect } from "vitest";
import { runNewtonRaphsonLoadFlow, type Bus, type Branch } from "../src/lib/loadFlowSolver";
import { calculateFaults, type FaultInput } from "../src/lib/faultSolver";
import { calculateCTSizing, getDefaultCTSizingInputs } from "../src/lib/ctSizingEngine";
import { calculateProtection, getDefaultProtectionInputs } from "../src/lib/protectionEngine";
import { calculateRegulation, runOptimizer, type SegmentInput } from "../src/lib/gridCalculations";
import { computeSagTension, getDefaultSagTensionInputs } from "../src/lib/sagTensionEngine";
import { ConductorSizingEngine, MATERIAL_PROPERTIES } from "../src/lib/conductorSizingEngine";

describe("A-to-Z Core Calculation Engines & Boundary Guards", () => {
  it("Load Flow: converges 3-bus network and survives dangling deleted-bus branches", () => {
    const buses: Bus[] = [
      { id: 0, name: "Slack", type: "Slack", v: 1.05, theta: 0, pGen: 0, qGen: 0, pLoad: 0, qLoad: 0, baseKv: 220 },
      { id: 2, name: "Load Bus", type: "PQ", v: 1.0, theta: 0, pGen: 0, qGen: 0, pLoad: 80, qLoad: 30, baseKv: 220 },
    ];
    const branchesWithOrphan: Branch[] = [
      { id: 0, fromBus: 0, toBus: 2, r: 0.02, x: 0.08, b: 0.02 },
      // Dangling branch referencing deleted Bus ID 1 — must NOT crash with undefined bus access
      { id: 1, fromBus: 0, toBus: 1, r: 0.03, x: 0.06, b: 0.01 },
    ];

    const res = runNewtonRaphsonLoadFlow(buses, branchesWithOrphan, 0);
    expect(res.converged).toBe(true);
    expect(res.branches).toHaveLength(1);
    expect(Number.isFinite(res.buses[1].v)).toBe(true);
    expect(res.buses[0].pGen).toBeGreaterThan(80);
  });

  it("Fault Solver: bus fault > line fault and zero-bound inputs stay finite", () => {
    const baseFault: FaultInput = {
      voltageKv: 220,
      sourceMva: 2500,
      lineLengthKm: 20,
      lineRPerKm: 0.0687,
      lineXPerKm: 0.32,
      zeroSeqRMultiplier: 3,
      zeroSeqXMultiplier: 3,
      cFactor: 1.1,
      faultLocationKm: 0,
      tk1: 1,
    };

    const busFault = calculateFaults(baseFault);
    const endFault = calculateFaults({ ...baseFault, faultLocationKm: 20 });
    expect(busFault.i3Phase).toBeGreaterThan(endFault.i3Phase);
    expect(busFault.ip3Phase).toBeGreaterThan(busFault.i3Phase * Math.SQRT2);

    const zeroEdge = calculateFaults({
      ...baseFault,
      voltageKv: 0,
      sourceMva: 0,
      lineLengthKm: -5,
      includeTransformer: true,
      transformerMva: 0,
      transformerReactancePct: 0,
    });
    expect(Number.isFinite(zeroEdge.i3Phase)).toBe(true);
    expect(Number.isFinite(zeroEdge.iLineToLineToGround)).toBe(true);
  });

  it("CT Sizing: verifies IEEE/IEC burden math and protects against zero denominators", () => {
    const def = getDefaultCTSizingInputs();
    const res = calculateCTSizing(def);
    expect(res.leadResistanceOhm).toBeCloseTo(2.1, 4);
    expect(res.relayResistanceOhm).toBeCloseTo(1.0, 4);
    expect(res.totalBurdenOhm).toBeCloseTo(6.6, 4);
    expect(res.requiredVkpV).toBeCloseTo(16 * 50 * 6.6, 2);

    const zeroRes = calculateCTSizing({
      ...def,
      ctPrimaryA: 0,
      ctSecondaryA: 0,
      leadCrossSectionSqmm: 0,
    });
    expect(Number.isFinite(zeroRes.requiredVkpV)).toBe(true);
    expect(Number.isFinite(zeroRes.leadResistanceOhm)).toBe(true);
  });

  it("Protection Coordination: eliminates Infinity-Infinity NaN when fault current is below pickup", () => {
    const def = getDefaultProtectionInputs();
    const normal = calculateProtection(def);
    expect(normal.downstream.tripTimeS).toBeLessThan(normal.upstream.tripTimeS);
    expect(Number.isFinite(normal.discriminationMarginS)).toBe(true);

    const noTrip = calculateProtection({ ...def, faultCurrentA: 100 });
    expect(noTrip.upstream.tripTimeS).toBe(Infinity);
    expect(noTrip.downstream.tripTimeS).toBe(Infinity);
    expect(Number.isNaN(noTrip.discriminationMarginS)).toBe(false);
    expect(noTrip.discriminationMarginS).toBe(0);
    expect(noTrip.isCoordinated).toBe(false);
    expect(noTrip.upstream.curvePoints.length).toBeGreaterThan(10);

    const zeroPsm = calculateProtection({
      ...def,
      upstreamRelay: { curveType: "SI", tms: 0.5, psm: 0 },
    });
    expect(Number.isNaN(zeroPsm.discriminationMarginS)).toBe(false);
  });

  it("Losses & Regulation: STATCOM reduces losses and pf>1 or unknown conductor never yields NaN", () => {
    const segs: SegmentInput[] = [
      { km: 12, mva: 18, df: 1.0, label: "S1" },
      { km: 8, mva: 12, df: 1.0, label: "S2" },
    ];
    const base = calculateRegulation(segs, 132, 0.161, 0.36, 0.9, 5, 0, false, "0", 0);
    const comp = calculateRegulation(segs, 132, 0.161, 0.36, 0.9, 5, 0, true, "1", 10);
    expect(comp.totalActiveLoss).toBeLessThan(base.totalActiveLoss);
    expect(comp.cumulativeReg).toBeLessThan(base.cumulativeReg);

    const edge = calculateRegulation(segs, 0, 0.161, 0.36, 1.15, 5, 0, false, "0", 0);
    expect(Number.isFinite(edge.cumulativeReg)).toBe(true);
    expect(Number.isNaN(edge.totalActiveLoss)).toBe(false);

    const opt = runOptimizer(segs, 132, 0.9, 5, "nonexistent_conductor");
    expect(Number.isFinite(opt.peakReg)).toBe(true);
    expect(opt.conductor).toBeTruthy();
  });

  it("Sag-Tension & Conductor Sizing: survive extreme zeroed inputs cleanly", () => {
    const defSag = getDefaultSagTensionInputs();
    const zeroSag = computeSagTension({
      ...defSag,
      span_m: 0,
      area_mm2: 0,
      uts_kN: 0,
      initialTension_pctUTS: 0,
      safetyFactor: 0,
      elasticModulus_N_mm2: 0,
    });
    expect(Number.isFinite(zeroSag.maxSag_m)).toBe(true);
    expect(Number.isFinite(zeroSag.minClearance_m)).toBe(true);

    const badTempSc = ConductorSizingEngine.calculateSCWithstand({
      shortCircuitCurrent: 50000,
      duration: 1,
      area: 470,
      k20: MATERIAL_PROPERTIES.AAAC.k20,
      c: MATERIAL_PROPERTIES.AAAC.c,
      rho: MATERIAL_PROPERTIES.AAAC.rho,
      alpha20: MATERIAL_PROPERTIES.AAAC.alpha20,
      initialTemp: 200,
      finalTemp: 200,
    });
    expect(badTempSc.isSuitable).toBe(false);
    expect(badTempSc.error).toBeTruthy();
  });
});
