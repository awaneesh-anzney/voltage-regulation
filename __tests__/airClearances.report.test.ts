import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  computeUnifiedAirClearances,
  getDefaultAirClearancesInput,
  getPresetEn50341E41,
  getPresetIeee1427AnnexB,
} from "../src/lib/airClearancesEngine";
import {
  AIR_CLEARANCES_CLAUSE_META,
  AIR_CLEARANCES_REGISTRY,
} from "../src/lib/registries/airClearancesRegistry";
import { buildAirClearancesReportData } from "../src/components/v2/reports/airClearancesReportData";
import { AirClearancesReportTemplate } from "../src/components/v2/reports/AirClearancesReportTemplate";

const CITATION_LEAK_REGEXES = [
  /\bcl\.?\s*\d+(\.\d+)*\b/i,
  /\bclause\s+\d+(\.\d+)*\b/i,
  /\beq\.?\s*\d+(\.\d+)*\b/i,
  /\bequation\s+\d+(\.\d+)*\b/i,
  /\bfig\.?\s*\d+\b/i,
  /\btable\s+\d+\b/i,
  /\bannex\s+[a-z](\.\d+)?\b/i,
];

describe("Air Clearances Shared Report Template & SSR Data Binding", () => {
  it("renders exact engine values for 400 kV physics default with zero recalculation and zero clause leaks", () => {
    const unifiedInput = getDefaultAirClearancesInput("400kv");
    const results = computeUnifiedAirClearances(unifiedInput);
    const data = buildAirClearancesReportData(results, {
      projectName: "400 kV GSS Air Clearances Audit",
      dateStr: "24/12/2026",
    });

    const html = renderToStaticMarkup(
      React.createElement(AirClearancesReportTemplate, {
        results,
        projectName: "400 kV GSS Air Clearances Audit",
        onBack: () => {},
      })
    );

    expect(html).toContain("400 kV GSS Air Clearances Audit");
    expect(html).toContain("DRAFT ENGINEERING CALCULATION REPORT");
    expect(html).toContain("DRAFT ENGINEERING CALCULATION SHEET");
    expect(html).toContain("<svg");

    // Exact BS EN 50341-1 engine numbers
    expect(results.en50341.slowFront.Del_m).not.toBeNull();
    expect(html).toContain(results.en50341.fastFront.Del_m.toFixed(3));
    expect(html).toContain(results.en50341.slowFront.Del_m!.toFixed(3));
    expect(html).toContain(results.en50341.powerFrequency.D50Hz_pp_m.toFixed(3));
    expect(html).toContain(results.en50341.governing.Del_m.toFixed(3));

    // Exact IEEE 1427 & CEA Benchmark engine numbers
    expect(html).toContain(results.ieee1427.bilClearances.Sp_g_m.toFixed(2));
    expect(html).toContain(results.ieee1427.bslPhaseToGround.SLG_alt_m.toFixed(2));
    expect(html).toContain(results.ieee1427.bslPhaseToPhase.Spp_alt_m.toFixed(2));
    expect(html).toContain(results.ieee1427.governing.Spg_m.toFixed(2));
    expect(html).toContain(results.ceaBenchmark.recommendedDesignPhaseToEarth_m.toFixed(2));
    expect(html).toContain(results.ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2));

    // Internal reference IDs present
    expect(html).toContain(AIR_CLEARANCES_REGISTRY.enGapFactorsTableE4);
    expect(html).toContain(AIR_CLEARANCES_REGISTRY.enFastFrontDel);
    expect(html).toContain(AIR_CLEARANCES_REGISTRY.ieeeBilClearancePg);
    expect(html).toContain(AIR_CLEARANCES_REGISTRY.ceaSchedule2);
    expect(data.steps.length).toBeGreaterThanOrEqual(11);

    // Zero leaked AIR_CLEARANCES_CLAUSE_META reference strings
    for (const meta of Object.values(AIR_CLEARANCES_CLAUSE_META)) {
      if (meta.reference) {
        expect(html).not.toContain(meta.reference);
      }
    }

    // Strip HTML tags and inspect visible text for citation regex leaks
    const visibleText = html
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");
    for (const rx of CITATION_LEAK_REGEXES) {
      expect(visibleText).not.toMatch(rx);
    }
  });

  it("renders BIL INADEQUATE failure status and APPROXIMATE badge in IEEE 1427 reproduction mode", () => {
    const enInput = getPresetEn50341E41("reproduction");
    const ieeeInput = {
      ...getPresetIeee1427AnnexB("reproduction"),
      selectedBIL_kV: 450,
    };
    const results = computeUnifiedAirClearances({
      en50341: enInput,
      ieee1427: ieeeInput,
    });

    expect(results.ieee1427.insulation.isSelectedBILAdequate).toBe(false);
    expect(results.overallWorstCaseVerification).toBe("APPROXIMATE");

    const html = renderToStaticMarkup(
      React.createElement(AirClearancesReportTemplate, {
        results,
        projectName: "230 kV Reproduction Inadequate BIL",
        onBack: () => {},
      })
    );

    expect(html).toContain("BIL INADEQUATE");
    expect(html).toContain("APPROXIMATE");
    expect(html).toContain("PDF / Slide Reproduction Mode");
    expect(html).toContain(AIR_CLEARANCES_REGISTRY.ieeeAltitudeModeRepro);
    expect(html).toContain(results.ieee1427.bslPhaseToGround.SLG_alt_m.toFixed(2));
    expect(html).toContain(results.ieee1427.bslPhaseToPhase.Spp_alt_m.toFixed(2));
    expect(html).toContain(results.ceaBenchmark.recommendedDesignPhaseToEarth_m.toFixed(2));

    for (const meta of Object.values(AIR_CLEARANCES_CLAUSE_META)) {
      if (meta.reference) {
        expect(html).not.toContain(meta.reference);
      }
    }

    const visibleText = html
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");
    for (const rx of CITATION_LEAK_REGEXES) {
      expect(visibleText).not.toMatch(rx);
    }
  });
});
