import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SolverAuditModeToggle } from "../src/components/v2/SolverAuditModeToggle";
import { EarthmatInspector, getDefaultEarthmatInputs } from "../src/components/v2/EarthmatModule";

describe("SolverAuditModeToggle hover-only tooltip regression guard", () => {
  it("renders tooltips strictly with group-hover and zero focus/click tooltip triggers", () => {
    const html = renderToStaticMarkup(
      React.createElement(SolverAuditModeToggle<"physics" | "reproduction">, {
        activeMode: "reproduction",
        onChange: () => {},
        accent: "blue",
        options: [
          {
            id: "physics",
            label: "Rigorous Physics",
            align: "left-0",
            heading: "Strict IEEE Std 80-2000 Mode",
            body: "Physics body",
          },
          {
            id: "reproduction",
            label: "PDF Reproduction",
            align: "right-0",
            heading: "Excel Workbook Verification",
            body: "Reproduction body",
          },
        ],
      })
    );

    expect(html).toContain("group-hover:opacity-100");
    expect(html).toContain("group-hover:visible");
    expect(html).toContain("pointer-events-none");
    expect(html).toContain('role="tooltip"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');

    // Focus/click must NOT trigger tooltip visibility (prevents overlapping stuck popovers)
    expect(html).not.toContain("group-focus-within");
    expect(html).not.toContain("group-focus:");
    expect(html).not.toContain(" title=");
  });

  it("wires EarthmatInspector cleanly without focus-triggered tooltip classes", () => {
    const inspectorHtml = renderToStaticMarkup(
      React.createElement(EarthmatInspector, {
        inputs: { ...getDefaultEarthmatInputs(), reproductionMode: true },
        onUpdate: () => {},
      })
    );

    expect(inspectorHtml).toContain("Rigorous Physics");
    expect(inspectorHtml).toContain("PDF Reproduction");
    expect(inspectorHtml).toContain("Excel Workbook Verification");
    expect(inspectorHtml).not.toContain("group-focus-within");
    expect(inspectorHtml).not.toContain("group-focus:");
  });

  it("ensures all 4 Solver Audit Mode modules delegate to SolverAuditModeToggle with zero group-focus classes", () => {
    const files = [
      "src/components/v2/SolverAuditModeToggle.tsx",
      "src/components/v2/EarthmatModule.tsx",
      "src/components/v2/AirClearancesModule.tsx",
      "src/components/v2/LightningModule.tsx",
      "src/components/v2/ReactorClearanceModule.tsx",
    ];
    for (const rel of files) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(src, `${rel} must not contain group-focus tooltip trigger`).not.toMatch(
        /group-focus/
      );
      if (!rel.endsWith("SolverAuditModeToggle.tsx")) {
        expect(src, `${rel} should use shared SolverAuditModeToggle`).toContain(
          "SolverAuditModeToggle"
        );
      }
    }
  });
});
