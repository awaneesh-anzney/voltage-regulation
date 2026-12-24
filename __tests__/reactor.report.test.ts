import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  computeReactorClearances,
  getDefaultReactorInput,
  getPresetReactorTcrCaseStudy,
} from "../src/lib/reactorClearanceEngine";
import {
  REACTOR_CLEARANCES_CLAUSE_META,
  REACTOR_CLEARANCES_REGISTRY,
} from "../src/lib/registries/reactorClearancesRegistry";
import { buildReactorReportData } from "../src/components/v2/reports/reactorReportData";
import { ReactorReportTemplate } from "../src/components/v2/reports/ReactorReportTemplate";

const CITATION_LEAK_REGEXES = [
  /\bcl\.?\s*\d+(\.\d+)*\b/i,
  /\bclause\s+\d+(\.\d+)*\b/i,
  /\beq\.?\s*\d+(\.\d+)*\b/i,
  /\bequation\s+\d+(\.\d+)*\b/i,
  /\bfig\.?\s*\d+\b/i,
  /\btable\s+\d+\b/i,
  /\bannex\s+[a-z](\.\d+)?\b/i,
];

function stripHtmlTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

describe("Air-Core Reactors Shared Report Template & SSR Data Binding", () => {
  it("renders exact engine outputs for 400 kV shunt reactor default with zero recalculation and zero clause leaks", () => {
    const input = getDefaultReactorInput("400kv_shunt");
    const results = computeReactorClearances(input);
    const data = buildReactorReportData(results, {
      projectName: "400 kV Shunt Reactor Audit",
      dateStr: "24/12/2026",
    });

    const html = renderToStaticMarkup(
      React.createElement(ReactorReportTemplate, {
        results,
        projectName: "400 kV Shunt Reactor Audit",
        onBack: () => {},
      })
    );

    expect(html).toContain("400 kV Shunt Reactor Audit");
    expect(html).toContain("DRAFT ENGINEERING CALCULATION REPORT");
    expect(html).toContain("DRAFT ENGINEERING CALCULATION SHEET");
    expect(html).toContain("COMPLIANT (ALL CHECKS PASS)");
    expect(html).toContain("<svg");

    // Exact engine values verbatim
    expect(html).toContain(results.reactance_ohm.toFixed(3));
    expect(html).toContain(results.reactivePower_Mvar_singlePhase.toFixed(2));
    expect(html).toContain(results.strayField.B_rms_mT.toFixed(3));
    expect(html).toContain(results.eddyLoss.skinDepth_mm.toFixed(2));
    expect(html).toContain(results.eddyLoss.specificEddyLoss_W_m.toFixed(1));
    expect(html).toContain(results.clearances.MC1_m.toFixed(2));
    expect(html).toContain(results.clearances.MC2_m.toFixed(2));
    expect(html).toContain(results.clearances.ventilation_1_5T_m.toFixed(2));
    expect(html).toContain(results.clearances.governingRadialLoop_m.toFixed(2));
    expect(html).toContain(results.connection.requiredCable_MCM.toFixed(0));
    expect(html).toContain(results.connection.effectiveAllowableRise_C.toFixed(0));

    // Internal reference IDs present
    expect(html).toContain(REACTOR_CLEARANCES_REGISTRY.reactorVentilationClearance);
    expect(html).toContain(REACTOR_CLEARANCES_REGISTRY.reactorFarFieldDipole);
    expect(html).toContain(REACTOR_CLEARANCES_REGISTRY.reactorEddyLossThinPlate);
    expect(html).toContain(REACTOR_CLEARANCES_REGISTRY.reactorLoopInductanceModel);
    expect(html).toContain(REACTOR_CLEARANCES_REGISTRY.reactorMagneticMc1Mc2);
    expect(html).toContain(REACTOR_CLEARANCES_REGISTRY.reactorHeatSinkAmpacity);
    expect(html).toContain(REACTOR_CLEARANCES_REGISTRY.reactorSupportGrounding);
    expect(data.steps).toHaveLength(7);

    // Zero leaked clause metadata references
    for (const meta of Object.values(REACTOR_CLEARANCES_CLAUSE_META)) {
      if (meta.reference) {
        expect(html).not.toContain(meta.reference);
      }
    }

    const visibleText = stripHtmlTags(html);
    for (const rx of CITATION_LEAK_REGEXES) {
      expect(visibleText).not.toMatch(rx);
    }
  });

  it("renders NON-COMPLIANT FAIL status, APPROXIMATE near-field guard, and sanitized opposite-sides warning", () => {
    const reproInput = getPresetReactorTcrCaseStudy("reproduction");
    const reproRes = computeReactorClearances(reproInput);

    expect(reproRes.overallStatus).toBe("FAIL");
    expect(reproRes.worstCaseVerification).toBe("APPROXIMATE");

    const htmlRepro = renderToStaticMarkup(
      React.createElement(ReactorReportTemplate, {
        results: reproRes,
        projectName: "TCR Benchmark Case Study",
        onBack: () => {},
      })
    );

    expect(htmlRepro).toContain("NON-COMPLIANT — REDESIGN REQUIRED");
    expect(htmlRepro).toContain("APPROXIMATE");
    expect(htmlRepro).toContain("PDF / Benchmark Reproduction Mode");
    expect(htmlRepro).toContain(REACTOR_CLEARANCES_REGISTRY.reactorNearFieldGuard);
    expect(htmlRepro).toContain("4523");
    expect(htmlRepro).toContain("120 Hz");

    for (const meta of Object.values(REACTOR_CLEARANCES_CLAUSE_META)) {
      if (meta.reference) {
        expect(htmlRepro).not.toContain(meta.reference);
      }
    }
    const visibleRepro = stripHtmlTags(htmlRepro);
    for (const rx of CITATION_LEAK_REGEXES) {
      expect(visibleRepro).not.toMatch(rx);
    }

    // Opposite-sides + closed-ring fault checks zero Table/citation leaks in warnings
    const oppositeRes = computeReactorClearances({
      ...getDefaultReactorInput("400kv_shunt"),
      leadRouting: "opposite_sides",
      supportGrounding: "closed_ring",
      ambientTemp_C: 45,
    });

    const htmlOpp = renderToStaticMarkup(
      React.createElement(ReactorReportTemplate, {
        results: oppositeRes,
        projectName: "Opposite Sides & Closed Ring Audit",
        onBack: () => {},
      })
    );

    expect(htmlOpp).toContain("NON-COMPLIANT — REDESIGN REQUIRED");
    expect(htmlOpp).toContain(oppositeRes.connection.effectiveAllowableRise_C.toFixed(0));
    const visibleOpp = stripHtmlTags(htmlOpp);
    for (const rx of CITATION_LEAK_REGEXES) {
      expect(visibleOpp).not.toMatch(rx);
    }
  });
});
