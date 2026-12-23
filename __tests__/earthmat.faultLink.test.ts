import React from "react";
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { calculateFaults, type FaultInput } from "../src/lib/faultSolver";
import { calculateEarthmat, getEarthmatPreset } from "../src/lib/earthmatEngine";
import {
  evaluateEarthmatFaultLinkStatus,
  extractEarthmatFaultLinkValues,
  linkEarthmatFromFault,
  unlinkEarthmatFromFault,
} from "../src/lib/earthmatFaultLink";
import {
  getInitialProjectState,
  migrateProjectStateSchema,
} from "../src/lib/workspaceTypes";
import { EarthmatCanvas, EarthmatInspector } from "../src/components/v2/EarthmatModule";
import { EarthmatReportTemplate } from "../src/components/v2/reports/EarthmatReportTemplate";
import { buildEarthmatExcelWorkbook } from "../src/lib/export/earthmatExcelExport";

const SAMPLE_FAULT_INPUT: FaultInput = {
  voltageKv: 132,
  sourceMva: 1500,
  lineLengthKm: 30,
  lineRPerKm: 0.08,
  lineXPerKm: 0.38,
  zeroSeqRMultiplier: 2.0, // asymmetric multipliers so SLG loop X/R clearly differs from 3-phase X1/R1
  zeroSeqXMultiplier: 6.0,
  cFactor: 1.1,
  sourceGroundingType: "reactance",
  sourceR0Mult: 1.0,
  sourceX0Mult: 8.0,
  faultLocationKm: 25,
  includeTransformer: false,
  tk1: 1.0,
};

describe("Step 5: Fault Analysis → Earthmat Auto-Link (3I0 & SLG loop X/R only; Sf strictly manual)", () => {
  it("extracts symmetrical 3I0 in kA and SLG loop X/R (not 3-phase X1/R1) accurately", () => {
    const faultRes = calculateFaults(SAMPLE_FAULT_INPUT);
    const extracted = extractEarthmatFaultLinkValues(faultRes, SAMPLE_FAULT_INPUT.voltageKv);

    // Confirm FaultResults.iLineToGround is already 3*I0 in kA (from 3*c*V/(sqrt(3)*|2*Z1+Z0|))
    const z1 = faultRes.zTotalPositive;
    const z0 = faultRes.zTotalZero;
    const zLGMag = Math.hypot(2 * z1.r + z0.r, 2 * z1.x + z0.x);
    const expected3I0_kA = (3 * SAMPLE_FAULT_INPUT.cFactor * SAMPLE_FAULT_INPUT.voltageKv) / (Math.sqrt(3) * zLGMag);
    expect(extracted.i3I0_kA).toBeCloseTo(expected3I0_kA, 2);
    expect(extracted.i3I0_kA).toBeCloseTo(faultRes.iLineToGround, 4);

    // Confirm extracted X/R uses SLG loop (2*X1+X0)/(2*R1+R0), distinct from 3-phase X1/R1
    const threePhaseXR = z1.x / z1.r;
    const expectedSlgXR = ((2 * z1.x + z0.x) / 3) / Math.max((2 * z1.r + z0.r) / 3, 0.0001);
    expect(extracted.xr_slg).toBeCloseTo(expectedSlgXR, 4);
    expect(Math.abs(extracted.xr_slg - threePhaseXR)).toBeGreaterThan(0.5);
  });

  it("links ONLY I_3I0 and X_over_R, never overwrites Sf/Isc/IF, and feeds Earthmat step6 cleanly", () => {
    const faultRes = calculateFaults(SAMPLE_FAULT_INPUT);
    const baseEarthmat = {
      ...getEarthmatPreset("132kv_substation", "physics"),
      Sf: 0.42, // custom manual split factor
      Isc: 31.5,
      IF: 25.0,
      baseFaultCurrent_A: 29000, // stale repro override must be cleared on link
      faultSource: {
        faultMode: "sequence_lg" as const,
        lineToLineVoltage_V: 132000,
        Rf_ohm: 0,
        R1_ohm: 2,
        R2_ohm: 2,
        R0_ohm: 6,
        X1_ohm: 10,
        X2_ohm: 10,
        X0_ohm: 30,
        applyCalculatedToGrid: true,
      },
    };

    const { nextInputs, linkSnapshot } = linkEarthmatFromFault(
      baseEarthmat,
      faultRes,
      SAMPLE_FAULT_INPUT.voltageKv
    );

    expect(nextInputs.I_3I0).toBeCloseTo(faultRes.iLineToGround, 4);
    expect(nextInputs.X_over_R).toBeCloseTo(linkSnapshot.xr_slg, 4);
    expect(nextInputs.Sf).toBe(0.42);
    expect(nextInputs.Isc).toBe(31.5);
    expect(nextInputs.IF).toBe(25.0);
    expect(nextInputs.baseFaultCurrent_A).toBeUndefined();
    expect(nextInputs.faultSource?.applyCalculatedToGrid).toBe(false);
    expect(linkSnapshot.linked).toBe(true);

    const calc = calculateEarthmat(nextInputs);
    expect(calc.step6.baseCurrentUsed_A).toBeCloseTo(faultRes.iLineToGround * 1000, 1);
    expect(calc.step6.effectiveXR_used).toBeCloseTo(linkSnapshot.xr_slg, 4);
  });

  it("renders read-only inputs with 'Linked from Fault Analysis' badge and 'Unlink' button, then reverts cleanly to manual on unlink", () => {
    const faultRes = calculateFaults(SAMPLE_FAULT_INPUT);
    const { nextInputs, linkSnapshot } = linkEarthmatFromFault(
      { ...getEarthmatPreset("132kv_substation", "physics"), Sf: 0.42 },
      faultRes,
      SAMPLE_FAULT_INPUT.voltageKv
    );

    const linkedStatus = evaluateEarthmatFaultLinkStatus({
      link: linkSnapshot,
      faultResults: faultRes,
      faultVoltageKv: SAMPLE_FAULT_INPUT.voltageKv,
      earthmatInputs: nextInputs,
    });
    expect(linkedStatus.status).toBe("LINKED");
    expect(linkedStatus.isLinked).toBe(true);
    expect(linkedStatus.isStale).toBe(false);
    expect(linkedStatus.voltageMismatchNote).toBeUndefined();

    const inspectorLinkedHtml = renderToStaticMarkup(
      React.createElement(EarthmatInspector, {
        inputs: nextInputs,
        faultLinkStatus: linkedStatus,
        onLinkFromFault: () => {},
        onUnlinkFault: () => {},
        onUpdate: () => {},
      })
    );
    expect(inspectorLinkedHtml).toContain("Linked from Fault Analysis");
    expect(inspectorLinkedHtml).toContain("Unlink");
    // Expect disabled inputs for Grid Base 3I0 and X/R Ratio
    const disabledCount = (inspectorLinkedHtml.match(/disabled=""/g) || []).length;
    expect(disabledCount).toBe(2);

    // Unlink preserves values and reverts both fields back to manual editable controls
    const unlinked = unlinkEarthmatFromFault(nextInputs);
    expect(unlinked.linkSnapshot).toBeNull();
    expect(unlinked.nextInputs.I_3I0).toBe(nextInputs.I_3I0);
    expect(unlinked.nextInputs.X_over_R).toBe(nextInputs.X_over_R);

    const unlinkedStatus = evaluateEarthmatFaultLinkStatus({
      link: unlinked.linkSnapshot,
      faultResults: faultRes,
      faultVoltageKv: SAMPLE_FAULT_INPUT.voltageKv,
      earthmatInputs: unlinked.nextInputs,
    });
    expect(unlinkedStatus.status).toBe("UNLINKED");
    expect(unlinkedStatus.isLinked).toBe(false);

    const inspectorUnlinkedHtml = renderToStaticMarkup(
      React.createElement(EarthmatInspector, {
        inputs: unlinked.nextInputs,
        faultLinkStatus: unlinkedStatus,
        onLinkFromFault: () => {},
        onUnlinkFault: () => {},
        onUpdate: () => {},
      })
    );
    expect(inspectorUnlinkedHtml).not.toContain("Linked from Fault Analysis");
    expect(inspectorUnlinkedHtml).not.toContain("disabled=\"\"");
  });

  it("detects stale state when upstream Fault Analysis changes, shows StaleWarning + Re-sync, preserves Sf on re-sync, and surfaces link status in reports/Excel", async () => {
    const faultResInitial = calculateFaults(SAMPLE_FAULT_INPUT);
    const { nextInputs, linkSnapshot } = linkEarthmatFromFault(
      { ...getEarthmatPreset("33kv_substation", "physics"), Sf: 0.55 },
      faultResInitial,
      SAMPLE_FAULT_INPUT.voltageKv
    );

    // Upstream Fault Analysis re-run with higher MVA & different X0 multiplier
    const updatedFaultInput: FaultInput = {
      ...SAMPLE_FAULT_INPUT,
      sourceMva: 3200,
      zeroSeqXMultiplier: 5.5,
    };
    const faultResUpdated = calculateFaults(updatedFaultInput);

    const staleStatus = evaluateEarthmatFaultLinkStatus({
      link: linkSnapshot,
      faultResults: faultResUpdated,
      faultVoltageKv: updatedFaultInput.voltageKv,
      earthmatInputs: nextInputs,
    });
    expect(staleStatus.status).toBe("STALE");
    expect(staleStatus.isLinked).toBe(true);
    expect(staleStatus.isStale).toBe(true);
    expect(staleStatus.staleMessage).toContain("Re-sync");
    // 132 kV fault vs 33 kV earthmat raises bus voltage mismatch caution
    expect(staleStatus.voltageMismatchNote).toContain("132 kV");

    const canvasStaleHtml = renderToStaticMarkup(
      React.createElement(EarthmatCanvas, {
        inputs: nextInputs,
        faultLinkStatus: staleStatus,
        staleFaultDismissed: false,
        onLinkFromFault: () => {},
        onUnlinkFault: () => {},
        onResyncFault: () => {},
        onDismissStaleFault: () => {},
      })
    );
    expect(canvasStaleHtml).toContain("Stale Results");
    expect(canvasStaleHtml).toContain("Re-sync");

    // Verify Report and Excel carry link/stale metadata without leaking citations
    const earthmatRes = calculateEarthmat(nextInputs);
    const reportHtml = renderToStaticMarkup(
      React.createElement(EarthmatReportTemplate, {
        results: earthmatRes,
        faultLinkStatus: staleStatus,
        onBack: () => {},
      })
    );
    expect(reportHtml).toContain("Fault Link Status");
    expect(reportHtml).toContain("STALE");

    const wb = await buildEarthmatExcelWorkbook(earthmatRes, { faultLinkStatus: staleStatus });
    const notesSheet = wb.getWorksheet("Notes")!;
    const notesText: string[] = [];
    notesSheet.eachRow((r) =>
      r.eachCell((c) => {
        if (typeof c.value === "string") notesText.push(c.value);
      })
    );
    expect(notesText.join("\n")).toContain("Fault Analysis Link");

    // Re-sync updates 3I0 & SLG X/R to latest Fault values and keeps Sf = 0.55 manual
    const resynced = linkEarthmatFromFault(nextInputs, faultResUpdated, updatedFaultInput.voltageKv);
    expect(resynced.nextInputs.I_3I0).toBeCloseTo(faultResUpdated.iLineToGround, 4);
    expect(resynced.nextInputs.Sf).toBe(0.55);
    const postResyncStatus = evaluateEarthmatFaultLinkStatus({
      link: resynced.linkSnapshot,
      faultResults: faultResUpdated,
      faultVoltageKv: updatedFaultInput.voltageKv,
      earthmatInputs: resynced.nextInputs,
    });
    expect(postResyncStatus.status).toBe("LINKED");
    expect(postResyncStatus.isStale).toBe(false);

    // Schema initialization & migration preserves earthmatFaultLink cleanly
    const fresh = getInitialProjectState();
    expect(fresh.earthmatFaultLink).toBeNull();
    const migrated = migrateProjectStateSchema({
      ...fresh,
      earthmatFaultLink: resynced.linkSnapshot,
    });
    expect(migrated.earthmatFaultLink?.linked).toBe(true);
    expect(migrated.earthmatFaultLink?.i3I0_kA).toBeCloseTo(faultResUpdated.iLineToGround, 4);
  });
});
