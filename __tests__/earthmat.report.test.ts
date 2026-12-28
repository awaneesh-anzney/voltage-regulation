import React from "react";
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { calculateEarthmat, getEarthmatPreset } from "../src/lib/earthmatEngine";
import { buildEarthmatReportData } from "../src/components/v2/reports/earthmatReportData";
import { EarthmatReportTemplate } from "../src/components/v2/reports/EarthmatReportTemplate";
import { EARTHMAT_CLAUSE_META, EARTHMAT_REGISTRY } from "../src/lib/registries/earthmatRegistry";

describe("Step 3: Shared Report Framework & EarthmatReportTemplate Verification", () => {
  it("renders all EarthmatResult values verbatim with zero recalculation and zero leaked clause/equation citations", () => {
    const input = getEarthmatPreset("ieee80_excel_70kg", "physics");
    const result = calculateEarthmat(input);

    const model = buildEarthmatReportData(result, {
      projectName: "Apollo 220 kV Yard",
      docNumber: "GI-EM-TEST-01",
      revision: "A",
      preparedBy: "Engineer A",
      checkedBy: "Lead B",
      approvedBy: "Director C",
    });

    // Pure model verification against engine result
    expect(model.meta.projectName).toBe("Apollo 220 kV Yard");
    expect(model.meta.overallVerdictLabel).toContain("70 kg CRITERIA: SAFE");
    expect(model.steps.some((s) => s.stepNumber === "Step 1A")).toBe(true);
    expect(model.steps.some((s) => s.stepNumber === "Step 1C")).toBe(true);
    expect(model.steps.some((s) => s.stepNumber === "Step 2C")).toBe(true); // Value Engineering

    const html = renderToStaticMarkup(
      React.createElement(EarthmatReportTemplate, {
        results: result,
        projectName: "Apollo 220 kV Yard",
        onBack: () => {},
      })
    );

    // 1. Draft disclaimer present top & bottom
    expect(html).toContain("DRAFT ENGINEERING CALCULATION REPORT");
    expect(html).toContain("DRAFT ENGINEERING CALCULATION SHEET");

    // 2. Printed HTML matches exact EarthmatResult numbers (zero independent recalculation)
    expect(html).toContain(result.step5.Rg.toFixed(4));
    expect(html).toContain(result.step8.Em.toFixed(2));
    expect(html).toContain(result.step8.Es.toFixed(2));
    expect(html).toContain(result.step2.A_req_mm2.toFixed(2));
    expect(html).toContain(result.step3.Cs.toFixed(4));
    expect(html).toContain(result.step6.IG.toFixed(1));
    expect(html).toContain(result.step7.GPR.toFixed(2));
    expect(html).toContain(result.step1Fault!.If_lg_A.toFixed(2));
    expect(html).toContain(result.step1Fault!.If_lv_A!.toFixed(2));
    expect(html).toContain(result.rodComparison.withoutRods.Em_V.toFixed(2));
    expect(html).toContain(result.rodComparison.withRods.Em_V.toFixed(2));
    expect(html).toContain(result.step2.valueEngineering!.A_req_mm2.toFixed(2));

    // 3. Embedded 2D Switchyard SVG rendered
    expect(html).toContain("<svg");
    expect(html).toContain("Apollo 220 kV Yard");

    // 4. Report uses internal ref IDs only; NEVER leaks EARTHMAT_CLAUSE_META reference strings
    expect(html).toContain(EARTHMAT_REGISTRY.earthmatSverakRg);
    for (const meta of Object.values(EARTHMAT_CLAUSE_META)) {
      expect(html).not.toContain(meta.reference);
    }

    const leakPatterns = [
      /\bcl\.?\s*\d+(\.\d+)*\b/i,
      /\bclause\s+\d+(\.\d+)*\b/i,
      /\beq\.?\s*\d+(\.\d+)*\b/i,
      /\bequation\s+\d+(\.\d+)*\b/i,
      /\bfig\.?\s*\d+\b/i,
      /\btable\s+\d+\b/i,
      /\bannex\s+[a-z](\.\d+)?\b/i,
    ];
    for (const re of leakPatterns) {
      expect(html).not.toMatch(re);
    }
  });

  it("propagates 50 kg NOT_SAFE verdict, UNVERIFIED_CANDIDATE joint cap, mitigations, and P2 FATAL errors accurately", () => {
    // 50 kg Excel physics preset fails touch + bolted unverified joint limit
    const fail50 = calculateEarthmat({
      ...getEarthmatPreset("ieee80_excel_50kg", "physics"),
      jointType: "bolted",
    });
    const html50 = renderToStaticMarkup(
      React.createElement(EarthmatReportTemplate, {
        results: fail50,
        onBack: () => {},
      })
    );
    expect(html50).toContain("50 kg CRITERIA: NOT_SAFE");
    expect(html50).toContain("UNVERIFIED_CANDIDATE");
    expect(html50).toContain("IEEE80_JOINT_LIMIT_RECALLED_UNVERIFIED");
    expect(html50).toContain("Recommended Engineering Mitigations");

    // P2 FATAL invalid sparse mesh (n < 2)
    const fatalRes = calculateEarthmat({
      ...getEarthmatPreset("33kv_substation", "physics"),
      L: 10,
      B: 10,
      D: 25,
    });
    const htmlFatal = renderToStaticMarkup(
      React.createElement(EarthmatReportTemplate, {
        results: fatalRes,
        onBack: () => {},
      })
    );
    expect(htmlFatal).toContain("70 kg CRITERIA: INVALID");
    expect(htmlFatal).toContain("FATAL Validation Errors");
  });
});
