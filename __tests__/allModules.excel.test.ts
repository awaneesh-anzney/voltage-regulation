import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  computeUnifiedAirClearances,
  getDefaultAirClearancesInput,
} from "../src/lib/airClearancesEngine";
import {
  computeUnifiedLightningProtection,
  getDefaultLightningInput,
} from "../src/lib/lightningProtectionEngine";
import {
  computeReactorClearances,
  getDefaultReactorInput,
  getPresetReactorTcrCaseStudy,
} from "../src/lib/reactorClearanceEngine";
import { computeSCForces, getDefaultInputs as getDefaultScInputs } from "../src/lib/scForcesEngine";
import { calculateFaults } from "../src/lib/faultSolver";
import { getInitialProjectState } from "../src/lib/workspaceTypes";
import { computeSagTension, getDefaultSagTensionInputs } from "../src/lib/sagTensionEngine";
import { AIR_CLEARANCES_REGISTRY } from "../src/lib/registries/airClearancesRegistry";
import { LIGHTNING_PROTECTION_REGISTRY } from "../src/lib/registries/lightningProtectionRegistry";
import { REACTOR_CLEARANCES_REGISTRY } from "../src/lib/registries/reactorClearancesRegistry";
import { CLAUSE_REGISTRY } from "../src/lib/clauseRegistry";
import { FAULT_SOLVER_REGISTRY } from "../src/lib/registries/faultSolverRegistry";
import { SAG_TENSION_REGISTRY } from "../src/lib/registries/sagTensionRegistry";
import {
  buildAirClearancesExcelWorkbook,
  generateAirClearancesExcelBuffer,
} from "../src/lib/export/airClearancesExcelExport";
import {
  buildLightningExcelWorkbook,
  generateLightningExcelBuffer,
} from "../src/lib/export/lightningExcelExport";
import {
  buildReactorExcelWorkbook,
  generateReactorExcelBuffer,
} from "../src/lib/export/reactorExcelExport";
import {
  buildSCForcesExcelWorkbook,
  generateSCForcesExcelBuffer,
} from "../src/lib/export/scForcesExcelExport";
import {
  buildFaultExcelWorkbook,
  generateFaultExcelBuffer,
} from "../src/lib/export/faultExcelExport";
import {
  buildSagTensionExcelWorkbook,
  generateSagTensionExcelBuffer,
} from "../src/lib/export/sagTensionExcelExport";

const CITATION_LEAK_REGEXES = [
  /\bcl\.?\s*\d+(\.\d+)*\b/i,
  /\bclause\s+\d+(\.\d+)*\b/i,
  /\beq\.?\s*\d+(\.\d+)*\b/i,
  /\bequation\s+\d+(\.\d+)*\b/i,
  /\bfig\.?\s*\d+\b/i,
  /\btable\s+\d+\b/i,
  /\bannex\s+[a-z](\.\d+)?\b/i,
];

function hasBalancedParens(expr: string): boolean {
  let depth = 0;
  for (const ch of expr) {
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

function getCachedFormulaResult(cell: ExcelJS.Cell): number | string {
  const v = cell.value as ExcelJS.CellFormulaValue;
  return cell.result !== undefined && cell.result !== null ? (cell.result as number | string) : (v.result as number | string);
}

async function auditWorkbookRoundTrip(
  builtWb: ExcelJS.Workbook,
  bytes: Uint8Array,
  expectedSheetNames: [string, string, string],
  expectedRefId: string
) {
  expect(builtWb.calcProperties.fullCalcOnLoad).toBe(true);

  const wb = new ExcelJS.Workbook();
  const ab = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(ab).set(bytes);
  await wb.xlsx.load(ab);

  expect(wb.worksheets.map((w) => w.name)).toEqual(expectedSheetNames);

  const mainSheet = wb.getWorksheet(expectedSheetNames[0])!;
  const secondSheet = wb.getWorksheet(expectedSheetNames[1])!;
  const notesSheet = wb.getWorksheet("Notes")!;

  expect(
    (mainSheet as unknown as { sheetProtection?: { sheet?: boolean } }).sheetProtection?.sheet
  ).toBe(true);
  expect(
    (secondSheet as unknown as { sheetProtection?: { sheet?: boolean } }).sheetProtection?.sheet
  ).toBe(true);

  let editableInputs = 0;
  let formulaCells = 0;
  const symbolMap = new Map<string, ExcelJS.Row>();

  mainSheet.eachRow((row, rowNum) => {
    if (rowNum <= 6) return;
    const code = String(row.getCell(1).value ?? "");
    const symbol = String(row.getCell(3).value ?? "");
    if (symbol) symbolMap.set(symbol, row);

    const colD = row.getCell(4);
    const colF = row.getCell(6);
    const colG = row.getCell(7);
    const dVal = colD.value;

    const isFormulaObj =
      typeof dVal === "object" && dVal !== null && "formula" in dVal;

    if (!isFormulaObj && code.includes("-IN")) {
      editableInputs++;
      expect(colD.protection?.locked, `Input row ${rowNum} Col D must be unlocked`).toBe(false);
      expect(colF.protection?.locked, `Input row ${rowNum} Col F must be locked`).not.toBe(false);
    } else if (isFormulaObj) {
      formulaCells++;
      const fObj = dVal as ExcelJS.CellFormulaValue;
      const formulaText = String(fObj.formula);
      expect(colD.protection?.locked, `Formula row ${rowNum} Col D must be locked`).not.toBe(false);
      expect(formulaText.startsWith("=")).toBe(false);
      expect(hasBalancedParens(formulaText), `Unbalanced parens in ${formulaText}`).toBe(true);
      expect(formulaText).not.toMatch(/\b(LET|XLOOKUP|LAMBDA|FILTER)\s*\(|_xlfn\./i);

      const gText = typeof colG.formula === "string" ? colG.formula : "";
      if (gText.includes("ABS(")) {
        expect(gText).toContain(`ABS(D${rowNum}-F${rowNum})`);
        const rawCached = getCachedFormulaResult(colD);
        const cachedNum =
          rawCached === undefined || rawCached === null || rawCached === ""
            ? NaN
            : Number(rawCached);
        const engineNum = Number(colF.value);
        expect(Number.isFinite(cachedNum), `Row ${rowNum} (${symbol}) cached result not finite`).toBe(true);
        expect(Number.isFinite(engineNum), `Row ${rowNum} (${symbol}) engine value not finite`).toBe(true);
        expect(
          Math.abs(cachedNum - engineNum),
          `Row ${rowNum} (${symbol}) cached=${cachedNum} vs engine=${engineNum}`
        ).toBeLessThan(1e-3);
        expect(colG.result).toBe(0);
      } else if (gText.includes('="MATCH"') || gText.includes('"MATCH"')) {
        expect(colG.result).toBe("MATCH");
      }
    }
  });

  expect(editableInputs).toBeGreaterThanOrEqual(4);
  expect(formulaCells).toBeGreaterThanOrEqual(4);

  const notesLines: string[] = [];
  notesSheet.eachRow((r) => {
    r.eachCell((c) => {
      if (typeof c.value === "string") notesLines.push(c.value);
    });
  });
  const combinedNotes = notesLines.join("\n");
  expect(combinedNotes).toContain("DRAFT ENGINEERING CALCULATION WORKBOOK");
  expect(combinedNotes).toContain(expectedRefId);
  for (const re of CITATION_LEAK_REGEXES) {
    expect(combinedNotes).not.toMatch(re);
  }

  // Also ensure zero unverified citations in mainSheet visible labels/notes
  mainSheet.eachRow((r, rowNum) => {
    if (rowNum <= 6) return;
    for (const cIdx of [2, 8]) {
      const txt = String(r.getCell(cIdx).value ?? "");
      for (const re of CITATION_LEAK_REGEXES) {
        expect(txt, `Leak at mainSheet row ${rowNum} col ${cIdx}: ${txt}`).not.toMatch(re);
      }
    }
  });

  return { wb, mainSheet, secondSheet, notesSheet, symbolMap };
}

describe("Live-Formula Excel Workbooks (.xlsx) Across All Remaining 6 Modules", () => {
  it("exports Air Clearances workbook with valid cached formulas, protection, and Diff = 0", async () => {
    const res = computeUnifiedAirClearances(getDefaultAirClearancesInput("400kv"));
    const builtWb = await buildAirClearancesExcelWorkbook(res, { projectName: "400 kV Air Audit" });
    const bytes = await generateAirClearancesExcelBuffer(res, { projectName: "400 kV Air Audit" });
    const { symbolMap } = await auditWorkbookRoundTrip(
      builtWb,
      bytes,
      ["Inputs & Calculations", "Gap Matrix & CEA", "Notes"],
      AIR_CLEARANCES_REGISTRY.ceaSchedule2
    );
    expect(Number(getCachedFormulaResult(symbolMap.get("D_el,gov")!.getCell(4)))).toBeCloseTo(
      res.en50341.governing.Del_m,
      4
    );
    expect(Number(getCachedFormulaResult(symbolMap.get("S_pg,gov")!.getCell(4)))).toBeCloseTo(
      res.ieee1427.governing.Spg_m,
      4
    );
  });

  it("exports DSLP Lightning workbook with valid cached formulas, protection, and Diff = 0", async () => {
    const res = computeUnifiedLightningProtection(getDefaultLightningInput("400kv_gilgel"));
    const builtWb = await buildLightningExcelWorkbook(res, { projectName: "400 kV DSLP Audit" });
    const bytes = await generateLightningExcelBuffer(res, { projectName: "400 kV DSLP Audit" });
    const { symbolMap } = await auditWorkbookRoundTrip(
      builtWb,
      bytes,
      ["Inputs & Calculations", "Targets & LPS Reference", "Notes"],
      LIGHTNING_PROTECTION_REGISTRY.ieee998BundleEqRadius
    );
    expect(Number(getCachedFormulaResult(symbolMap.get("R_1,unprot")!.getCell(4)))).toBeCloseTo(
      res.iec62305.R1_unprotected,
      8
    );
    expect(Number(getCachedFormulaResult(symbolMap.get("X_max")!.getCell(4)))).toBeCloseTo(
      res.ieee998.targetResults[0].X_maxAllowableSpacing_m,
      4
    );
  });

  it("exports Air-Core Reactors workbook cleanly for both 400 kV Shunt and TCR Benchmark", async () => {
    const res400 = computeReactorClearances(getDefaultReactorInput("400kv_shunt"));
    const built400 = await buildReactorExcelWorkbook(res400, { projectName: "400 kV Shunt Audit" });
    const bytes400 = await generateReactorExcelBuffer(res400, { projectName: "400 kV Shunt Audit" });
    const { symbolMap } = await auditWorkbookRoundTrip(
      built400,
      bytes400,
      ["Inputs & Calculations", "Reference & Checklist", "Notes"],
      REACTOR_CLEARANCES_REGISTRY.reactorSkinDepth
    );
    expect(Number(getCachedFormulaResult(symbolMap.get("MC2")!.getCell(4)))).toBeCloseTo(
      res400.clearances.MC2_m,
      4
    );

    const resTcr = computeReactorClearances(getPresetReactorTcrCaseStudy());
    const builtTcr = await buildReactorExcelWorkbook(resTcr, { projectName: "TCR Bench Excel" });
    const bytesTcr = await generateReactorExcelBuffer(resTcr, { projectName: "TCR Bench Excel" });
    await auditWorkbookRoundTrip(
      builtTcr,
      bytesTcr,
      ["Inputs & Calculations", "Reference & Checklist", "Notes"],
      REACTOR_CLEARANCES_REGISTRY.reactorNearFieldGuard
    );
  });

  it("exports SC Forces workbook cleanly with valid live formulas and Diagnostics sheet", async () => {
    const inputs = getDefaultScInputs();
    const res = computeSCForces(inputs);
    const builtWb = await buildSCForcesExcelWorkbook(inputs, res, { projectName: "SC Forces Excel" });
    const bytes = await generateSCForcesExcelBuffer(inputs, res, { projectName: "SC Forces Excel" });
    const { symbolMap } = await auditWorkbookRoundTrip(
      builtWb,
      bytes,
      ["Inputs & Calculations", "Diagnostics & Bundle", "Notes"],
      CLAUSE_REGISTRY.Ftd
    );
    expect(Number(getCachedFormulaResult(symbolMap.get("F_td")!.getCell(4)))).toBeCloseTo(res.Ftd, 2);
    expect(Number(getCachedFormulaResult(symbolMap.get("a_min")!.getCell(4)))).toBeCloseTo(res.amin, 4);
  });

  it("exports Fault Analysis workbook cleanly (both full TX+Motor and feeder-only cases)", async () => {
    const baseInput = getInitialProjectState().faultInputs;
    const resBase = calculateFaults(baseInput);
    const builtBase = await buildFaultExcelWorkbook(baseInput, resBase, { projectName: "Fault Full Excel" });
    const bytesBase = await generateFaultExcelBuffer(baseInput, resBase, { projectName: "Fault Full Excel" });
    const { symbolMap } = await auditWorkbookRoundTrip(
      builtBase,
      bytesBase,
      ["Inputs & Calculations", "Fault Currents & Seq", "Notes"],
      FAULT_SOLVER_REGISTRY.threePhaseSC
    );
    expect(Number(getCachedFormulaResult(symbolMap.get("I''_k3")!.getCell(4)))).toBeCloseTo(resBase.i3Phase, 3);
    expect(Number(getCachedFormulaResult(symbolMap.get("I''_k1")!.getCell(4)))).toBeCloseTo(
      resBase.iLineToGround,
      3
    );

    const noTxInput = { ...baseInput, includeTransformer: false, includeMotor: false };
    const resMin = calculateFaults(noTxInput);
    const builtMin = await buildFaultExcelWorkbook(noTxInput, resMin, { projectName: "Fault Minimal Excel" });
    const bytesMin = await generateFaultExcelBuffer(noTxInput, resMin, { projectName: "Fault Minimal Excel" });
    await auditWorkbookRoundTrip(
      builtMin,
      bytesMin,
      ["Inputs & Calculations", "Fault Currents & Seq", "Notes"],
      FAULT_SOLVER_REGISTRY.threePhaseSC
    );
  });

  it("exports Sag-Tension workbook cleanly with valid cached COSH/catenary formulas and Weather Matrix", async () => {
    const inputs = getDefaultSagTensionInputs();
    const res = computeSagTension(inputs);
    const builtWb = await buildSagTensionExcelWorkbook(inputs, res, { projectName: "Sag Tension Excel" });
    const bytes = await generateSagTensionExcelBuffer(inputs, res, { projectName: "Sag Tension Excel" });
    const { symbolMap, secondSheet } = await auditWorkbookRoundTrip(
      builtWb,
      bytes,
      ["Inputs & Calculations", "Sag-Tension Matrix", "Notes"],
      SAG_TENSION_REGISTRY.standardFlag
    );
    expect(Number(getCachedFormulaResult(symbolMap.get("F_st")!.getCell(4)))).toBeCloseTo(
      res.staticTension_kg,
      2
    );
    expect(secondSheet.rowCount).toBeGreaterThanOrEqual(4 + res.sagTable.length);
  });

  it("enforces dynamic exceljs import hygiene across all v2 UI & report files", () => {
    const utilsSrc = fs.readFileSync(
      path.join(process.cwd(), "src/lib/export/excelWorkbookUtils.ts"),
      "utf8"
    );
    expect(utilsSrc).toContain('await import("exceljs")');

    const v2Root = path.join(process.cwd(), "src/components/v2");
    const stack = [v2Root];
    while (stack.length > 0) {
      const dir = stack.pop()!;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) stack.push(p);
        else if (p.endsWith(".ts") || p.endsWith(".tsx")) {
          const content = fs.readFileSync(p, "utf8");
          expect(content, `${p} must not statically import exceljs`).not.toMatch(
            /from\s+["']exceljs["']/
          );
        }
      }
    }
  });
});
