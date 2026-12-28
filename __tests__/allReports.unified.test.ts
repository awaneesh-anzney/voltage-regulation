import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { computeSCForces, getDefaultInputs as getDefaultScInputs } from "../src/lib/scForcesEngine";
import { calculateFaults } from "../src/lib/faultSolver";
import { getInitialProjectState } from "../src/lib/workspaceTypes";
import { computeSagTension, getDefaultSagTensionInputs } from "../src/lib/sagTensionEngine";
import { computeReactorClearances, getPresetReactorTcrCaseStudy } from "../src/lib/reactorClearanceEngine";
import { computeUnifiedAirClearances, getDefaultAirClearancesInput } from "../src/lib/airClearancesEngine";
import { computeUnifiedLightningProtection, getDefaultLightningInput } from "../src/lib/lightningProtectionEngine";
import { calculateEarthmat, getEarthmatPreset } from "../src/lib/earthmatEngine";
import { CLAUSE_REGISTRY } from "../src/lib/clauseRegistry";
import { FAULT_SOLVER_REGISTRY } from "../src/lib/registries/faultSolverRegistry";
import { SAG_TENSION_REGISTRY } from "../src/lib/registries/sagTensionRegistry";
import { buildSCForcesReportData } from "../src/components/v2/reports/scForcesReportData";
import { SCForcesReportTemplate } from "../src/components/v2/reports/SCForcesReportTemplate";
import { buildFaultReportData } from "../src/components/v2/reports/faultReportData";
import { FaultReportTemplate } from "../src/components/v2/reports/FaultReportTemplate";
import { buildSagTensionReportData } from "../src/components/v2/reports/sagTensionReportData";
import { SagTensionReportTemplate } from "../src/components/v2/reports/SagTensionReportTemplate";
import { ReactorReportTemplate } from "../src/components/v2/reports/ReactorReportTemplate";
import { AirClearancesReportTemplate } from "../src/components/v2/reports/AirClearancesReportTemplate";
import { LightningReportTemplate } from "../src/components/v2/reports/LightningReportTemplate";
import { EarthmatReportTemplate } from "../src/components/v2/reports/EarthmatReportTemplate";

const CITATION_LEAK_REGEXES = [
  /\bcl\.?\s*\d+(\.\d+)*\b/i,
  /\bclause\s+\d+(\.\d+)*\b/i,
  /\beq\.?\s*\d+(\.\d+)*\b/i,
  /\bequation\s+\d+(\.\d+)*\b/i,
  /\bfig\.?\s*\d+\b/i,
  /\btable\s+\d+\b/i,
  /\bannex\s+[a-z](\.\d+)?\b/i,
];

function stripStyleAndTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

function assertSharedShellAndNoCutoff(html: string, rawTitleMarker: string) {
  expect(html).toContain(rawTitleMarker);
  expect(html).toContain("DRAFT ENGINEERING CALCULATION REPORT");
  expect(html).toContain("DRAFT ENGINEERING CALCULATION SHEET");
  expect(html).toContain("Export Excel (.xlsx)");
  expect(html).toContain("Print / Save A4 PDF");
  // Overflow & table-cutoff guard CSS from ReportShell + stacked InputTable
  expect(html).toContain("table-layout: fixed");
  expect(html).toContain("overflow-wrap: anywhere");
  expect(html).not.toContain("print:grid-cols-2");

  const visibleText = stripStyleAndTags(html);
  for (const re of CITATION_LEAK_REGEXES) {
    expect(visibleText).not.toMatch(re);
  }
}

describe("Unified Shared Report Framework across ALL 7 Calculation Modules", () => {
  it("renders SCForcesReportTemplate on shared ReportShell with exact engine numbers and zero leaks", () => {
    const inputs = getDefaultScInputs();
    const results = computeSCForces(inputs);
    const data = buildSCForcesReportData(inputs, results, {
      projectName: "400 kV SC Busbar Audit",
      dateStr: "24/12/2026",
    });

    expect(data.steps.length).toBe(6);

    const html = renderToStaticMarkup(
      React.createElement(SCForcesReportTemplate, {
        inputs,
        results,
        projectName: "400 kV SC Busbar Audit",
        onBack: () => {},
      })
    );

    assertSharedShellAndNoCutoff(html, "400 kV SC Busbar Audit");
    expect(html).toContain("<svg");
    expect(html).toContain(results.k.toFixed(4));
    expect(html).toContain(results.Ftd.toFixed(1));
    expect(html).toContain(results.amin.toFixed(3));
    expect(html).toContain(CLAUSE_REGISTRY.Ftd);
    expect(html).toContain(CLAUSE_REGISTRY.clearance);
  });

  it("renders FaultReportTemplate on shared ReportShell (with & without transformer/motor) and zero leaks", () => {
    const baseInput = getInitialProjectState().faultInputs;
    const baseRes = calculateFaults(baseInput);
    const baseData = buildFaultReportData(baseInput, baseRes, {
      projectName: "132 kV Fault Study",
      dateStr: "24/12/2026",
    });

    expect(baseData.steps.length).toBe(4);
    expect(baseData.faultCurrentRows.length).toBe(4);

    const htmlBase = renderToStaticMarkup(
      React.createElement(FaultReportTemplate, {
        inputs: baseInput,
        results: baseRes,
        projectName: "132 kV Fault Study",
        onBack: () => {},
      })
    );

    assertSharedShellAndNoCutoff(htmlBase, "132 kV Fault Study");
    expect(htmlBase).toContain("<svg");
    expect(htmlBase).toContain(baseRes.i3Phase.toFixed(3));
    expect(htmlBase).toContain(baseRes.iLineToGround.toFixed(3));
    expect(htmlBase).toContain(baseRes.ip3Phase.toFixed(3));
    expect(htmlBase).toContain(FAULT_SOLVER_REGISTRY.threePhaseSC);
    expect(htmlBase).toContain(FAULT_SOLVER_REGISTRY.lineToEarthSC);

    const minimalInput = {
      ...baseInput,
      includeTransformer: false,
      includeMotor: false,
    };
    const minimalRes = calculateFaults(minimalInput);
    const htmlMin = renderToStaticMarkup(
      React.createElement(FaultReportTemplate, {
        inputs: minimalInput,
        results: minimalRes,
        projectName: "Minimal Feeder Fault Check",
        onBack: () => {},
      })
    );
    assertSharedShellAndNoCutoff(htmlMin, "Minimal Feeder Fault Check");
    expect(htmlMin).toContain(minimalRes.i3Phase.toFixed(3));
  });

  it("renders SagTensionReportTemplate on shared ReportShell with compact matrix and exact engine values", () => {
    const inputs = getDefaultSagTensionInputs();
    const results = computeSagTension(inputs);
    const data = buildSagTensionReportData(inputs, results, {
      projectName: "400 kV Twin Moose Span",
      dateStr: "24/12/2026",
    });

    expect(data.steps.length).toBe(4);
    expect(data.matrixRows.length).toBe(results.sagTable.length);

    const html = renderToStaticMarkup(
      React.createElement(SagTensionReportTemplate, {
        inputs,
        results,
        projectName: "400 kV Twin Moose Span",
        onBack: () => {},
      })
    );

    assertSharedShellAndNoCutoff(html, "400 kV Twin Moose Span");
    expect(html).toContain("pdf-table-compact");
    expect(html).toContain("<svg");
    expect(html).toContain(results.rulingSpan_m.toFixed(2));
    expect(html).toContain(results.maxSag_m.toFixed(3));
    expect(html).toContain(results.minClearance_m.toFixed(3));
    expect(html).toContain(SAG_TENSION_REGISTRY.designWindPressure);
  });

  it("verifies Reactor, AirClearances, Lightning, and Earthmat share ReportShell, human-readable tokens, and compact wide matrices", () => {
    const reactorRes = computeReactorClearances(getPresetReactorTcrCaseStudy());
    const reactorHtml = renderToStaticMarkup(
      React.createElement(ReactorReportTemplate, {
        results: reactorRes,
        projectName: "TCR Bench Cutoff Check",
        onBack: () => {},
      })
    );
    assertSharedShellAndNoCutoff(reactorHtml, "TCR Bench Cutoff Check");
    expect(reactorHtml).not.toContain("radial_axial_stack");
    expect(reactorHtml).not.toContain("single_point_star");
    expect(reactorHtml).not.toContain("mc2_clearance");

    const acRes = computeUnifiedAirClearances(getDefaultAirClearancesInput("400kv"));
    const acHtml = renderToStaticMarkup(
      React.createElement(AirClearancesReportTemplate, {
        results: acRes,
        projectName: "400 kV AC Matrix Check",
        onBack: () => {},
      })
    );
    assertSharedShellAndNoCutoff(acHtml, "400 kV AC Matrix Check");
    expect(acHtml).toContain("pdf-table-compact");

    const lpRes = computeUnifiedLightningProtection(getDefaultLightningInput("400kv_gilgel"));
    const lpHtml = renderToStaticMarkup(
      React.createElement(LightningReportTemplate, {
        results: lpRes,
        projectName: "400 kV DSLP Matrix Check",
        onBack: () => {},
      })
    );
    assertSharedShellAndNoCutoff(lpHtml, "400 kV DSLP Matrix Check");
    expect(lpHtml).toContain("pdf-table-compact");

    const emRes = calculateEarthmat(getEarthmatPreset("ieee80_excel_70kg", "physics"));
    const emHtml = renderToStaticMarkup(
      React.createElement(EarthmatReportTemplate, {
        results: emRes,
        projectName: "70 kg Grid Matrix Check",
        onBack: () => {},
      })
    );
    assertSharedShellAndNoCutoff(emHtml, "70 kg Grid Matrix Check");
    expect(emHtml).toContain("pdf-table-compact");
  });

  it("ensures ReportModule.tsx delegates cleanly to unified report templates without legacy inline templates", () => {
    const reportModuleSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/v2/ReportModule.tsx"),
      "utf8"
    );
    expect(reportModuleSrc).toContain("SCForcesReportTemplate");
    expect(reportModuleSrc).toContain("FaultReportTemplate");
    expect(reportModuleSrc).toContain("SagTensionReportTemplate");
    expect(reportModuleSrc).toContain("Export Excel (.xlsx)");
    expect(reportModuleSrc).not.toContain("Annex A.3");
    expect(reportModuleSrc).not.toContain("Clause - 5.4.3");
  });
});
