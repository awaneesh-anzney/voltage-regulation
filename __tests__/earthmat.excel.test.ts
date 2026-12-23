import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import ExcelJS from "exceljs";
import {
  calculateEarthmat,
  getEarthmatPreset,
  IEEE80_MATERIAL_DB,
  IEEE80_TABLE10_DF,
  JOINT_TYPE_LIMITS_C,
  SURFACE_MATERIAL_DB,
} from "../src/lib/earthmatEngine";
import { EARTHMAT_CLAUSE_META, EARTHMAT_REGISTRY } from "../src/lib/registries/earthmatRegistry";
import {
  buildEarthmatExcelWorkbook,
  generateEarthmatExcelBuffer,
} from "../src/lib/export/earthmatExcelExport";

function hasBalancedParens(expr: string): boolean {
  let depth = 0;
  let inQuotes = false;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (inQuotes) continue;
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

function getMainRowsBySymbol(ws: ExcelJS.Worksheet): Map<string, ExcelJS.Row> {
  const map = new Map<string, ExcelJS.Row>();
  ws.eachRow((row, rowNum) => {
    if (rowNum <= 6) return;
    const sym = row.getCell(3).value;
    if (typeof sym === "string" && sym.trim().length > 0) {
      map.set(sym.trim(), row);
    }
  });
  return map;
}

describe("Step 4: Option A Live-Formula Earthmat Excel (.xlsx) Export", () => {
  it("builds a 3-sheet .xlsx workbook with unlocked inputs, locked legacy-safe formulas, cached engine values, and Data Validation dropdowns", async () => {
    const result = calculateEarthmat(getEarthmatPreset("33kv_substation", "physics"));
    const builtWb = await buildEarthmatExcelWorkbook(result, {
      projectName: "Apollo 33 kV Substation",
      docNumber: "GI-EM-33KV-TEST",
      revision: "1",
      exportDateStr: "2026-12-23",
    });
    expect(builtWb.calcProperties.fullCalcOnLoad).toBe(true);

    const buf = await generateEarthmatExcelBuffer(result, {
      projectName: "Apollo 33 kV Substation",
      docNumber: "GI-EM-33KV-TEST",
      revision: "1",
      exportDateStr: "2026-12-23",
    });

    const wb = new ExcelJS.Workbook();
    const ab = new ArrayBuffer(buf.byteLength);
    new Uint8Array(ab).set(buf);
    await wb.xlsx.load(ab);

    expect(wb.worksheets.map((s) => s.name)).toEqual([
      "Inputs & Calculations",
      "Reference Tables",
      "Notes",
    ]);

    const mainSheet = wb.getWorksheet("Inputs & Calculations")!;
    const refSheet = wb.getWorksheet("Reference Tables")!;
    const notesSheet = wb.getWorksheet("Notes")!;
    expect(mainSheet).toBeDefined();
    expect(refSheet).toBeDefined();
    expect(notesSheet).toBeDefined();

    // Check worksheet protection enabled on all 3 sheets
    expect((mainSheet as unknown as { sheetProtection?: { sheet?: boolean } }).sheetProtection?.sheet).toBe(true);
    expect((refSheet as unknown as { sheetProtection?: { sheet?: boolean } }).sheetProtection?.sheet).toBe(true);
    expect((notesSheet as unknown as { sheetProtection?: { sheet?: boolean } }).sheetProtection?.sheet).toBe(true);

    const rows = getMainRowsBySymbol(mainSheet);

    // Input cells (Section "Input *" / "Mode *") must be unlocked; formula cells must be locked & valid
    let editableCount = 0;
    let formulaCount = 0;
    mainSheet.eachRow((row, rowNum) => {
      if (rowNum <= 6) return;
      const section = String(row.getCell(1).value ?? "");
      const colD = row.getCell(4);
      const colF = row.getCell(6);
      const colG = row.getCell(7);

      if (section.startsWith("Input ") || section.startsWith("Mode ")) {
        editableCount++;
        // Round-tripped OOXML preserves locked="0" as false for editable blue cells; default locked cells omit the flag (undefined / true)
        expect(colD.protection?.locked, `Input row ${rowNum} Col D must be unlocked`).toBe(false);
        expect(colF.protection?.locked, `Input row ${rowNum} Col F must stay locked`).not.toBe(false);
      } else if (typeof colD.value === "object" && colD.value !== null && "formula" in colD.value) {
        formulaCount++;
        expect(colD.protection?.locked, `Formula row ${rowNum} Col D must be locked`).not.toBe(false);
        expect(colF.protection?.locked, `Formula row ${rowNum} Col F must stay locked`).not.toBe(false);
        const formulaText = String((colD.value as ExcelJS.CellFormulaValue).formula);
        expect(formulaText.startsWith("=")).toBe(false);
        expect(hasBalancedParens(formulaText), `Unbalanced parens in ${formulaText}`).toBe(true);
        // Legacy-safe guard: reject LET, XLOOKUP, LAMBDA, FILTER, _xlfn.
        expect(formulaText).not.toMatch(/\b(LET|XLOOKUP|LAMBDA|FILTER)\s*\(|_xlfn\./i);

        // Diff audit column G must have cached result 0 (use .result because .value strips falsy 0 in ExcelJS)
        expect(colG.formula).toContain(`ABS(D${rowNum}-F${rowNum})`);
        expect(colG.result).toBe(0);
      }
    });

    expect(editableCount).toBeGreaterThanOrEqual(45);
    expect(formulaCount).toBeGreaterThanOrEqual(55);

    // Verify key cached formula results match EarthmatResult accurately
    const assertCachedClose = (sym: string, expected: number, decimals = 6) => {
      const row = rows.get(sym);
      expect(row, `Missing row for symbol ${sym}`).toBeDefined();
      const valD = row!.getCell(4).value as ExcelJS.CellFormulaValue;
      const valF = row!.getCell(6).value as number;
      expect(Number(valD.result)).toBeCloseTo(expected, decimals);
      expect(valF).toBeCloseTo(expected, decimals);
    };

    assertCachedClose("A_req", result.step2.A_req_mm2, 6);
    assertCachedClose("C_s", result.step3.Cs, 6);
    assertCachedClose("E_touch70", result.step3.Etouch70, 4);
    assertCachedClose("E_step70", result.step3.Estep70, 4);
    assertCachedClose("R_g", result.step5.Rg, 6);
    assertCachedClose("D_f", result.step6.Df, 6);
    assertCachedClose("I_G", result.step6.IG, 4);
    assertCachedClose("GPR", result.step7.GPR, 4);
    assertCachedClose("K_m", result.step8.Km, 6);
    assertCachedClose("K_s", result.step8.Ks, 6);
    assertCachedClose("E_m", result.step8.Em, 4);
    assertCachedClose("E_s", result.step8.Es, 4);
    assertCachedClose("E_m,noRod", result.rodComparison.withoutRods.Em_V, 4);
    assertCachedClose("E_m,rod", result.rodComparison.withRods.Em_V, 4);

    // Verdict cell cached result matches summaryStatus
    const verdictRow = rows.get("VERDICT")!;
    expect((verdictRow.getCell(4).value as ExcelJS.CellFormulaValue).result).toBe(
      result.verdict.summaryStatus
    );

    // Data Validation dropdowns reference Reference Tables
    const matCell = rows.get("Material")!.getCell(4);
    const surfCell = rows.get("Surface")!.getCell(4);
    const jointCell = rows.get("Joint")!.getCell(4);
    expect(matCell.dataValidation?.formulae?.[0]).toBe("'Reference Tables'!$B$5:$B$17");
    expect(surfCell.dataValidation?.formulae?.[0]).toBe("'Reference Tables'!$B$21:$B$32");
    expect(jointCell.dataValidation?.formulae?.[0]).toBe("'Reference Tables'!$B$36:$B$40");

    // Verify Reference Tables completeness
    const matKeysInSheet: string[] = [];
    for (let r = 5; r <= 17; r++) {
      matKeysInSheet.push(String(refSheet.getCell(r, 1).value));
    }
    expect(matKeysInSheet).toEqual(Object.keys(IEEE80_MATERIAL_DB));
    expect(String(refSheet.getCell(21, 1).value)).toBe("CUSTOM");
    expect(String(refSheet.getCell(32, 1).value)).toBe(
      Object.values(SURFACE_MATERIAL_DB).at(-1)!.key
    );
    expect(Object.keys(JOINT_TYPE_LIMITS_C).length).toBe(5);
    expect(IEEE80_TABLE10_DF.length).toBe(9);
  });

  it("propagates Excel 50kg repro/physics presets, sequence LV transfer, unverified joints, FATAL INVALID verdict, and zero citation leaks", async () => {
    const input50 = {
      ...getEarthmatPreset("ieee80_excel_50kg", "reproduction"),
      jointType: "bolted" as const,
    };
    const res50 = calculateEarthmat(input50);
    const wb50 = await buildEarthmatExcelWorkbook(res50, { projectName: "IEEE 80 Workbook Check" });
    const main = wb50.getWorksheet("Inputs & Calculations")!;
    const notes = wb50.getWorksheet("Notes")!;
    const rows = getMainRowsBySymbol(main);

    expect((rows.get("3I_0,LG")!.getCell(4).value as ExcelJS.CellFormulaValue).result).toBeCloseTo(
      res50.step1Fault!.If_lg_A,
      4
    );
    expect((rows.get("3I_0,LV")!.getCell(4).value as ExcelJS.CellFormulaValue).result).toBeCloseTo(
      res50.step1Fault!.If_lv_A!,
      4
    );
    expect((rows.get("A_VE")!.getCell(4).value as ExcelJS.CellFormulaValue).result).toBeCloseTo(
      res50.step2.valueEngineering!.A_req_mm2,
      4
    );
    expect((rows.get("VERDICT")!.getCell(4).value as ExcelJS.CellFormulaValue).result).toBe(
      res50.verdict.summaryStatus
    );

    // Serialize all text in Notes sheet & ensure internal IDs present and zero leaked citations
    const notesText: string[] = [];
    notes.eachRow((r) => {
      r.eachCell((c) => {
        if (typeof c.value === "string") notesText.push(c.value);
      });
    });
    const combinedNotes = notesText.join("\n");
    expect(combinedNotes).toContain("DRAFT ENGINEERING CALCULATION WORKBOOK");
    expect(combinedNotes).toContain(EARTHMAT_REGISTRY.earthmatSverakRg);
    expect(combinedNotes).toContain("IEEE80_JOINT_LIMIT_RECALLED_UNVERIFIED");
    expect(combinedNotes).toContain("UNVERIFIED_CANDIDATE");

    for (const meta of Object.values(EARTHMAT_CLAUSE_META)) {
      expect(combinedNotes).not.toContain(meta.reference);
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
      expect(combinedNotes).not.toMatch(re);
    }

    // Static bundle hygiene: UI components must NOT statically import exceljs; only earthmatExcelExport uses await import("exceljs")
    const exporterSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/export/earthmatExcelExport.ts"),
      "utf8"
    );
    expect(exporterSrc).toContain('await import("exceljs")');
    for (const uiRel of [
      "src/components/v2/EarthmatModule.tsx",
      "src/components/v2/reports/EarthmatReportTemplate.tsx",
      "src/components/v2/ReportModule.tsx",
    ]) {
      const uiSrc = fs.readFileSync(path.join(process.cwd(), uiRel), "utf8");
      expect(uiSrc).not.toMatch(/from\s+["']exceljs["']/);
    }

    // FATAL invalid grid (n < 2) must carry INVALID cached status cleanly
    const fatalRes = calculateEarthmat({
      ...getEarthmatPreset("33kv_substation", "physics"),
      L: 10,
      B: 10,
      D: 25,
    });
    expect(fatalRes.verdict.summaryStatus).toBe("INVALID");
    const wbFatal = await buildEarthmatExcelWorkbook(fatalRes);
    const fatalRows = getMainRowsBySymbol(wbFatal.getWorksheet("Inputs & Calculations")!);
    expect((fatalRows.get("VERDICT")!.getCell(4).value as ExcelJS.CellFormulaValue).result).toBe(
      "INVALID"
    );
  });

  it("exports all 6 substation presets (physics & reproduction) cleanly with valid cached Diff = 0 and VERDICT parity", async () => {
    const scenarios = [
      ["33kv_substation", "physics"],
      ["132kv_substation", "physics"],
      ["220kv_substation", "physics"],
      ["400kv_substation", "physics"],
      ["ieee80_excel_50kg", "physics"],
      ["ieee80_excel_50kg", "reproduction"],
      ["ieee80_excel_70kg", "physics"],
      ["ieee80_excel_70kg", "reproduction"],
    ] as const;

    for (const [presetId, mode] of scenarios) {
      const res = calculateEarthmat(getEarthmatPreset(presetId, mode));
      const wb = await buildEarthmatExcelWorkbook(res, { projectName: `${presetId}_${mode}` });
      const main = wb.getWorksheet("Inputs & Calculations")!;
      const rows = getMainRowsBySymbol(main);
      expect((rows.get("VERDICT")!.getCell(4).value as ExcelJS.CellFormulaValue).result).toBe(
        res.verdict.summaryStatus
      );
      expect((rows.get("R_g")!.getCell(4).value as ExcelJS.CellFormulaValue).result).toBeCloseTo(
        res.step5.Rg,
        6
      );
      expect((rows.get("E_m")!.getCell(4).value as ExcelJS.CellFormulaValue).result).toBeCloseTo(
        res.step8.Em,
        4
      );
      main.eachRow((row, rowNum) => {
        if (rowNum <= 6) return;
        const gCell = row.getCell(7);
        const gVal = gCell.value;
        if (gVal && typeof gVal === "object" && "formula" in gVal) {
          expect(gCell.result).toBe(0);
        }
      });
    }
  });
});
