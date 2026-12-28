import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  computeUnifiedLightningProtection,
  getDefaultLightningInput,
  getPresetAtlApControlBuilding,
  getPresetGilgelGibe400kV,
} from "../src/lib/lightningProtectionEngine";
import {
  LIGHTNING_PROTECTION_CLAUSE_META,
  LIGHTNING_PROTECTION_REGISTRY,
} from "../src/lib/registries/lightningProtectionRegistry";
import { buildLightningReportData } from "../src/components/v2/reports/lightningReportData";
import { LightningReportTemplate } from "../src/components/v2/reports/LightningReportTemplate";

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

describe("DSLP Lightning Protection Shared Report Template & SSR Data Binding", () => {
  it("renders exact IEEE 998 & IEC 62305 engine outputs for 400 kV Gilgel Gibe physics default with zero clause leaks", () => {
    const input = getDefaultLightningInput("400kv_gilgel");
    const results = computeUnifiedLightningProtection(input);
    const data = buildLightningReportData(results, {
      projectName: "400 kV Switchyard DSLP Verification",
      dateStr: "24/12/2026",
    });

    const html = renderToStaticMarkup(
      React.createElement(LightningReportTemplate, {
        results,
        projectName: "400 kV Switchyard DSLP Verification",
        onBack: () => {},
      })
    );

    expect(html).toContain("400 kV Switchyard DSLP Verification");
    expect(html).toContain("DRAFT ENGINEERING CALCULATION REPORT");
    expect(html).toContain("DRAFT ENGINEERING CALCULATION SHEET");
    expect(html).toContain("SWITCHYARD PROTECTED");
    expect(html).toContain("<svg");

    // Exact IEEE 998 values for every switchyard target
    for (const tr of results.ieee998.targetResults) {
      expect(html).toContain(tr.Rc_corona_m.toFixed(5));
      expect(html).toContain(tr.Zs_ohm.toFixed(2));
      expect(html).toContain(tr.Is_kA.toFixed(3));
      expect(html).toContain(tr.S_strikeDistance_m.toFixed(2));
      expect(html).toContain(tr.X_maxAllowableSpacing_m.toFixed(2));
    }

    // Exact IEC 62305 values for control building
    expect(html).toContain(results.iec62305.AD_m2.toFixed(2));
    expect(html).toContain(results.iec62305.ND_perYr.toFixed(6));
    expect(html).toContain(results.iec62305.RA.toExponential(4));
    expect(html).toContain(results.iec62305.RB.toExponential(4));
    expect(html).toContain(results.iec62305.R1_unprotected.toExponential(4));
    expect(html).toContain(results.iec62305.R1_withAppliedLps.toExponential(4));
    expect(html).toContain(`${results.iec62305.minDownConductors}`);

    // Internal reference IDs present
    expect(html).toContain(LIGHTNING_PROTECTION_REGISTRY.ieee998CoronaRadius);
    expect(html).toContain(LIGHTNING_PROTECTION_REGISTRY.ieee998StrikeDistanceRsm);
    expect(html).toContain(LIGHTNING_PROTECTION_REGISTRY.iec62305DangerousEventsNd);
    expect(html).toContain(LIGHTNING_PROTECTION_REGISTRY.iec62305DownConductors);
    expect(data.steps.length).toBeGreaterThanOrEqual(7);

    // Zero leaked clause metadata references
    for (const meta of Object.values(LIGHTNING_PROTECTION_CLAUSE_META)) {
      if (meta.reference) {
        expect(html).not.toContain(meta.reference);
      }
    }

    const visibleText = stripHtmlTags(html);
    for (const rx of CITATION_LEAK_REGEXES) {
      expect(visibleText).not.toMatch(rx);
    }
  });

  it("renders UNPROTECTED failure verdict, reproduction mode badge, and zero leaked citations", () => {
    const ieeeInput = getPresetGilgelGibe400kV("reproduction");
    ieeeInput.targets = ieeeInput.targets.map((t, i) =>
      i === 0 ? { ...t, actualShieldSpacing_m: 80.0 } : t
    );
    const iecInput = getPresetAtlApControlBuilding("reproduction");

    const results = computeUnifiedLightningProtection({
      ieee998: ieeeInput,
      iec62305: iecInput,
    });

    expect(results.ieee998.allTargetsProtected).toBe(false);
    expect(results.overallWorstCaseVerification).toBe("APPROXIMATE");

    const html = renderToStaticMarkup(
      React.createElement(LightningReportTemplate, {
        results,
        projectName: "ATL AP Reproduction Unprotected Case",
        onBack: () => {},
      })
    );

    expect(html).toContain("UNPROTECTED TARGET(S)");
    expect(html).toContain("UNPROTECTED");
    expect(html).toContain("APPROXIMATE");
    expect(html).toContain("PDF / EPC Reproduction Mode");
    expect(html).toContain(LIGHTNING_PROTECTION_REGISTRY.iec62305LfTableC8Mismatch);
    expect(html).toContain(results.iec62305.R1_unprotected.toExponential(4));

    for (const meta of Object.values(LIGHTNING_PROTECTION_CLAUSE_META)) {
      if (meta.reference) {
        expect(html).not.toContain(meta.reference);
      }
    }

    const visibleText = stripHtmlTags(html);
    for (const rx of CITATION_LEAK_REGEXES) {
      expect(visibleText).not.toMatch(rx);
    }
  });

  it("renders BUILDING RISK EXCEEDS R_T failure status when high Td exceeds applied LPS protection", () => {
    const ieeeInput = getPresetGilgelGibe400kV("physics");
    const iecInput = {
      ...getPresetAtlApControlBuilding("physics"),
      thunderstormDays_Td: 150,
      locationKey: "hilltop" as const,
      fireProvisionKey: "none" as const,
      fireRiskKey: "high" as const,
      precautionaryLpsClass: "IV" as const,
      selectedLpsClass: "IV" as const,
    };

    const results = computeUnifiedLightningProtection({
      ieee998: ieeeInput,
      iec62305: iecInput,
    });

    expect(results.ieee998.allTargetsProtected).toBe(true);
    expect(results.iec62305.isProtectionStrictlyRequired).toBe(true);
    expect(results.iec62305.R1_withAppliedLps).toBeGreaterThan(
      results.iec62305.inputs.tolerableRisk_RT
    );

    const html = renderToStaticMarkup(
      React.createElement(LightningReportTemplate, {
        results,
        projectName: "High Isokeraunic Risk Audit",
        onBack: () => {},
      })
    );

    expect(html).toContain("BUILDING RISK EXCEEDS R_T");
    expect(html).toContain(results.iec62305.R1_withAppliedLps.toExponential(4));
  });
});
