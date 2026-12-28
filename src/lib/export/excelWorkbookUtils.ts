import type * as ExcelJS from "exceljs";
import type { VerificationTag } from "@/lib/types/verification";

export const EXCEL_FONT_FAMILY = "Calibri";

export const EXCEL_COLORS = {
  headerFill: "FF1E3A8A",
  subHeaderFill: "FFE2E8F0",
  sectionFill: "FFDBEAFE",
  inputFill: "FFEFF6FF",
  inputFont: "FF1D4ED8",
  formulaFill: "FFFFFFFF",
  readonlyFill: "FFF8FAFC",
  passFill: "FFD1FAE5",
  passFont: "FF065F46",
  failFill: "FFFEE2E2",
  failFont: "FF991B1B",
  warnFill: "FFFEF3C7",
  warnFont: "FF92400E",
  borderHex: "FFCBD5E1",
  darkBorderHex: "FF334155",
} as const;

export const EXCEL_THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: EXCEL_COLORS.borderHex } },
  left: { style: "thin", color: { argb: EXCEL_COLORS.borderHex } },
  bottom: { style: "thin", color: { argb: EXCEL_COLORS.borderHex } },
  right: { style: "thin", color: { argb: EXCEL_COLORS.borderHex } },
};

export interface StandardExcelExportOptions {
  projectName?: string;
  docNumber?: string;
  revision?: string;
  preparedBy?: string;
  checkedBy?: string;
  approvedBy?: string;
  exportDateStr?: string;
}

export function setFormulaCell(
  cell: ExcelJS.Cell,
  formula: string,
  result: number | string
): void {
  cell.value = { formula, result };
  // Preserve falsy numeric zero / empty string cached values in ExcelJS XML output
  if (result === 0 || result === "") {
    cell.model.result = result;
  }
}

export async function createExcelWorkbook(): Promise<ExcelJS.Workbook> {
  const ExcelJSModule = await import("exceljs");
  const WorkbookCtor =
    ExcelJSModule.Workbook ??
    (ExcelJSModule as unknown as { default?: { Workbook?: typeof ExcelJS.Workbook } }).default
      ?.Workbook;

  if (!WorkbookCtor) {
    throw new Error("Unable to initialize ExcelJS Workbook constructor.");
  }

  const wb = new WorkbookCtor();
  wb.creator = "GridIntel Substation Engineering Suite";
  wb.created = new Date();
  wb.modified = new Date();
  wb.calcProperties.fullCalcOnLoad = true;
  return wb;
}

export async function protectWorksheet(ws: ExcelJS.Worksheet): Promise<void> {
  await ws.protect("", {
    selectLockedCells: true,
    selectUnlockedCells: true,
    formatCells: false,
    formatColumns: false,
    formatRows: false,
    insertColumns: false,
    insertRows: false,
    deleteColumns: false,
    deleteRows: false,
    sort: false,
    autoFilter: false,
  });
}

export function styleTitleBanner(
  ws: ExcelJS.Worksheet,
  lastColLetter: string,
  titleText: string,
  subtitleText: string
): void {
  ws.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = ws.getCell("A1");
  titleCell.value = titleText;
  titleCell.font = { name: EXCEL_FONT_FAMILY, size: 13, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.headerFill } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 26;

  ws.mergeCells(`A2:${lastColLetter}2`);
  const subCell = ws.getCell("A2");
  subCell.value = subtitleText;
  subCell.font = { name: EXCEL_FONT_FAMILY, size: 10, italic: true, color: { argb: "FF1E293B" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.subHeaderFill } };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 20;
}

export function styleTableHeaderRow(
  ws: ExcelJS.Worksheet,
  rowIndex: number,
  headers: string[],
  rightAlignFromCol?: number
): void {
  const row = ws.getRow(rowIndex);
  row.height = 22;
  headers.forEach((h, idx) => {
    const c = row.getCell(idx + 1);
    c.value = h;
    c.font = { name: EXCEL_FONT_FAMILY, size: 10, bold: true, color: { argb: "FF0F172A" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.subHeaderFill } };
    c.border = EXCEL_THIN_BORDER;
    c.alignment = {
      horizontal: rightAlignFromCol !== undefined && idx + 1 >= rightAlignFromCol ? "right" : "left",
      vertical: "middle",
      wrapText: true,
    };
    c.protection = { locked: true };
  });
}

export interface CalcSheetBuilder {
  row: number;
  addSection: (title: string) => number;
  addInput: (params: {
    code: string;
    label: string;
    symbol: string;
    value: number | string;
    unit: string;
    numFmt?: string;
    notes?: string;
    dropdownFormula?: string;
  }) => number;
  addFormula: (params: {
    code: string;
    label: string;
    symbol: string;
    formula: string;
    engineValue: number | string;
    unit: string;
    numFmt?: string;
    notes?: string;
    isNumericDiff?: boolean;
    statusTone?: "PASS" | "FAIL" | "WARN";
  }) => number;
  addStaticValue: (params: {
    code: string;
    label: string;
    symbol: string;
    value: number | string;
    unit: string;
    numFmt?: string;
    notes?: string;
    statusTone?: "PASS" | "FAIL" | "WARN";
  }) => number;
}

export function createStandardMainSheet(
  wb: ExcelJS.Workbook,
  titleText: string,
  subtitleText: string,
  options: StandardExcelExportOptions
): { ws: ExcelJS.Worksheet; builder: CalcSheetBuilder } {
  const ws = wb.addWorksheet("Inputs & Calculations", {
    views: [{ state: "frozen", ySplit: 6 }],
  });

  ws.columns = [
    { width: 10 }, // A: Step / Code
    { width: 42 }, // B: Parameter
    { width: 16 }, // C: Symbol
    { width: 20 }, // D: Value / Live Formula
    { width: 12 }, // E: Unit
    { width: 18 }, // F: Engine Value at Export
    { width: 14 }, // G: Diff
    { width: 38 }, // H: Engineering Notes / Formula Description
  ];

  styleTitleBanner(ws, "H", titleText, subtitleText);

  // Metadata bar rows 3-5
  const docProj = options.projectName || "GridIntel Substation Engineering Study";
  const docNo = options.docNumber || "GI-CALC-001";
  const rev = options.revision || "0";
  const dateStr = options.exportDateStr || new Date().toISOString().slice(0, 10);

  ws.getCell("A3").value = "Project:";
  ws.getCell("B3").value = docProj;
  ws.getCell("C3").value = "Doc No.:";
  ws.getCell("D3").value = `${docNo} (Rev ${rev})`;
  ws.getCell("E3").value = "Date:";
  ws.getCell("F3").value = dateStr;
  ws.getCell("G3").value = "Prepared By:";
  ws.getCell("H3").value = options.preparedBy || "GridIntel Engineer";
  [3].forEach((r) => {
    const rowObj = ws.getRow(r);
    rowObj.height = 19;
    for (let c = 1; c <= 8; c++) {
      const cell = rowObj.getCell(c);
      cell.font = {
        name: EXCEL_FONT_FAMILY,
        size: 9.5,
        bold: c % 2 === 1,
        color: { argb: "FF0F172A" },
      };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.readonlyFill } };
      cell.border = EXCEL_THIN_BORDER;
      cell.protection = { locked: true };
    }
  });

  ws.mergeCells("A4:H4");
  const legendCell = ws.getCell("A4");
  legendCell.value =
    "EDITING GUIDE: Blue shaded cells in Col D are UNLOCKED user inputs. White formula cells recalculate live; Col F records exported TypeScript engine values & Col G flags any divergence.";
  legendCell.font = { name: EXCEL_FONT_FAMILY, size: 9.5, bold: true, color: { argb: "FF1D4ED8" } };
  legendCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.inputFill } };
  legendCell.border = EXCEL_THIN_BORDER;
  ws.getRow(4).height = 20;

  ws.getRow(5).height = 8;

  styleTableHeaderRow(
    ws,
    6,
    [
      "Code",
      "Engineering Parameter",
      "Symbol",
      "Input / Live Formula",
      "Unit",
      "Engine Value",
      "Diff |D-F|",
      "Methodology / Notes",
    ],
    4
  );

  let currentRow = 7;

  const applyDiffFormula = (rowNum: number, numFmt?: string) => {
    const fCell = ws.getCell(`F${rowNum}`);
    fCell.font = { name: EXCEL_FONT_FAMILY, size: 10, color: { argb: "FF475569" } };
    fCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.readonlyFill } };
    fCell.border = EXCEL_THIN_BORDER;
    fCell.alignment = { horizontal: "right" };
    fCell.protection = { locked: true };
    if (numFmt) fCell.numFmt = numFmt;

    const gCell = ws.getCell(`G${rowNum}`);
    setFormulaCell(gCell, `ABS(D${rowNum}-F${rowNum})`, 0);
    gCell.font = { name: EXCEL_FONT_FAMILY, size: 10, color: { argb: "FF475569" } };
    gCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.readonlyFill } };
    gCell.border = EXCEL_THIN_BORDER;
    gCell.alignment = { horizontal: "right" };
    gCell.numFmt = "0.000000";
    gCell.protection = { locked: true };
  };

  const applyStaticDashDiff = (rowNum: number) => {
    const fCell = ws.getCell(`F${rowNum}`);
    fCell.value = "-";
    fCell.font = { name: EXCEL_FONT_FAMILY, size: 10, color: { argb: "FF64748B" } };
    fCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.readonlyFill } };
    fCell.border = EXCEL_THIN_BORDER;
    fCell.alignment = { horizontal: "center" };
    fCell.protection = { locked: true };

    const gCell = ws.getCell(`G${rowNum}`);
    gCell.value = "-";
    gCell.font = { name: EXCEL_FONT_FAMILY, size: 10, color: { argb: "FF64748B" } };
    gCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.readonlyFill } };
    gCell.border = EXCEL_THIN_BORDER;
    gCell.alignment = { horizontal: "center" };
    gCell.protection = { locked: true };
  };

  const applyCommonLabelCells = (
    rowNum: number,
    code: string,
    label: string,
    symbol: string,
    unit: string,
    notes?: string
  ) => {
    const r = ws.getRow(rowNum);
    r.height = 19;
    const cCode = r.getCell(1);
    cCode.value = code;
    cCode.font = { name: EXCEL_FONT_FAMILY, size: 9.5, color: { argb: "FF475569" } };
    cCode.border = EXCEL_THIN_BORDER;
    cCode.protection = { locked: true };

    const cLabel = r.getCell(2);
    cLabel.value = label;
    cLabel.font = { name: EXCEL_FONT_FAMILY, size: 10, bold: false, color: { argb: "FF0F172A" } };
    cLabel.border = EXCEL_THIN_BORDER;
    cLabel.protection = { locked: true };

    const cSym = r.getCell(3);
    cSym.value = symbol;
    cSym.font = { name: EXCEL_FONT_FAMILY, size: 10, bold: true, color: { argb: "FF334155" } };
    cSym.border = EXCEL_THIN_BORDER;
    cSym.protection = { locked: true };

    const cUnit = r.getCell(5);
    cUnit.value = unit;
    cUnit.font = { name: EXCEL_FONT_FAMILY, size: 10, color: { argb: "FF475569" } };
    cUnit.border = EXCEL_THIN_BORDER;
    cUnit.alignment = { horizontal: "center" };
    cUnit.protection = { locked: true };

    const cNotes = r.getCell(8);
    cNotes.value = notes ?? "";
    cNotes.font = { name: EXCEL_FONT_FAMILY, size: 9.5, color: { argb: "FF475569" } };
    cNotes.border = EXCEL_THIN_BORDER;
    cNotes.protection = { locked: true };
  };

  const applyTone = (cell: ExcelJS.Cell, statusTone?: "PASS" | "FAIL" | "WARN") => {
    if (statusTone === "PASS") {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.passFill } };
      cell.font = { name: EXCEL_FONT_FAMILY, size: 10, bold: true, color: { argb: EXCEL_COLORS.passFont } };
    } else if (statusTone === "FAIL") {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.failFill } };
      cell.font = { name: EXCEL_FONT_FAMILY, size: 10, bold: true, color: { argb: EXCEL_COLORS.failFont } };
    } else if (statusTone === "WARN") {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.warnFill } };
      cell.font = { name: EXCEL_FONT_FAMILY, size: 10, bold: true, color: { argb: EXCEL_COLORS.warnFont } };
    } else {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.formulaFill } };
      cell.font = { name: EXCEL_FONT_FAMILY, size: 10, bold: true, color: { argb: "FF0F172A" } };
    }
  };

  const builder: CalcSheetBuilder = {
    get row() {
      return currentRow;
    },
    addSection(title: string) {
      const rIdx = currentRow++;
      ws.mergeCells(`A${rIdx}:H${rIdx}`);
      const c = ws.getCell(`A${rIdx}`);
      c.value = title;
      c.font = { name: EXCEL_FONT_FAMILY, size: 10.5, bold: true, color: { argb: "FF0F172A" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.sectionFill } };
      c.border = EXCEL_THIN_BORDER;
      c.protection = { locked: true };
      ws.getRow(rIdx).height = 21;
      return rIdx;
    },
    addInput({ code, label, symbol, value, unit, numFmt, notes, dropdownFormula }) {
      const rIdx = currentRow++;
      applyCommonLabelCells(rIdx, code, label, symbol, unit, notes);
      const valCell = ws.getCell(`D${rIdx}`);
      valCell.value = value;
      valCell.font = { name: EXCEL_FONT_FAMILY, size: 10, bold: true, color: { argb: EXCEL_COLORS.inputFont } };
      valCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.inputFill } };
      valCell.border = EXCEL_THIN_BORDER;
      valCell.alignment = { horizontal: typeof value === "number" ? "right" : "left" };
      valCell.protection = { locked: false };
      if (numFmt) valCell.numFmt = numFmt;
      if (dropdownFormula) {
        valCell.dataValidation = {
          type: "list",
          allowBlank: false,
          formulae: [dropdownFormula],
        };
      }
      applyStaticDashDiff(rIdx);
      return rIdx;
    },
    addFormula({
      code,
      label,
      symbol,
      formula,
      engineValue,
      unit,
      numFmt,
      notes,
      isNumericDiff = typeof engineValue === "number",
      statusTone,
    }) {
      const rIdx = currentRow++;
      applyCommonLabelCells(rIdx, code, label, symbol, unit, notes);
      const valCell = ws.getCell(`D${rIdx}`);
      setFormulaCell(valCell, formula, engineValue);
      applyTone(valCell, statusTone);
      valCell.border = EXCEL_THIN_BORDER;
      valCell.alignment = { horizontal: typeof engineValue === "number" ? "right" : "center" };
      valCell.protection = { locked: true };
      if (numFmt) valCell.numFmt = numFmt;

      if (isNumericDiff && typeof engineValue === "number") {
        ws.getCell(`F${rIdx}`).value = engineValue;
        applyDiffFormula(rIdx, numFmt);
      } else {
        ws.getCell(`F${rIdx}`).value = engineValue;
        ws.getCell(`F${rIdx}`).font = { name: EXCEL_FONT_FAMILY, size: 10, color: { argb: "FF475569" } };
        ws.getCell(`F${rIdx}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.readonlyFill } };
        ws.getCell(`F${rIdx}`).border = EXCEL_THIN_BORDER;
        ws.getCell(`F${rIdx}`).alignment = { horizontal: "center" };
        ws.getCell(`F${rIdx}`).protection = { locked: true };

        const gCell = ws.getCell(`G${rIdx}`);
        setFormulaCell(gCell, `IF(D${rIdx}=F${rIdx},"MATCH","DIFF")`, "MATCH");
        gCell.font = { name: EXCEL_FONT_FAMILY, size: 10, color: { argb: "FF475569" } };
        gCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.readonlyFill } };
        gCell.border = EXCEL_THIN_BORDER;
        gCell.alignment = { horizontal: "center" };
        gCell.protection = { locked: true };
      }
      return rIdx;
    },
    addStaticValue({ code, label, symbol, value, unit, numFmt, notes, statusTone }) {
      const rIdx = currentRow++;
      applyCommonLabelCells(rIdx, code, label, symbol, unit, notes);
      const valCell = ws.getCell(`D${rIdx}`);
      valCell.value = value;
      applyTone(valCell, statusTone);
      valCell.border = EXCEL_THIN_BORDER;
      valCell.alignment = { horizontal: typeof value === "number" ? "right" : "center" };
      valCell.protection = { locked: true };
      if (numFmt) valCell.numFmt = numFmt;
      applyStaticDashDiff(rIdx);
      return rIdx;
    },
  };

  return { ws, builder };
}

export interface NotesTraceEntry {
  key: string;
  name: string;
  symbol: string;
  value: number | string | null;
  unit: string;
  verification: VerificationTag;
  refId: string;
}

export async function addStandardNotesSheet(
  wb: ExcelJS.Workbook,
  params: {
    moduleTitle: string;
    solverModeLabel: string;
    worstCaseVerification: VerificationTag;
    overallStatusLabel: string;
    warnings: string[];
    traceEntries: NotesTraceEntry[];
  }
): Promise<void> {
  const ws = wb.addWorksheet("Notes");
  ws.columns = [
    { width: 24 },
    { width: 42 },
    { width: 16 },
    { width: 18 },
    { width: 12 },
    { width: 22 },
    { width: 38 },
  ];

  styleTitleBanner(
    ws,
    "G",
    `GRIDINTEL — ${params.moduleTitle.toUpperCase()} AUDIT NOTES & INTERNAL REFERENCES`,
    "DRAFT ENGINEERING CALCULATION WORKBOOK — INTERNAL REFERENCE IDs ONLY (VERIFY PRIOR TO IFC RELEASE)"
  );

  let r = 4;
  const metaRows: Array<[string, string]> = [
    [
      "Draft Disclaimer",
      "Calculated parameters are exported from GridIntel. All reference IDs are internal identifiers; verify design assumptions and site records before IFC approval.",
    ],
    ["Solver Audit Mode", params.solverModeLabel],
    ["Overall Engineering Status", params.overallStatusLabel],
    ["Worst-Case Verification Tag", params.worstCaseVerification],
  ];
  for (const [k, v] of metaRows) {
    const row = ws.getRow(r++);
    row.getCell(1).value = k;
    row.getCell(1).font = { name: EXCEL_FONT_FAMILY, size: 10, bold: true };
    row.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.subHeaderFill } };
    row.getCell(1).border = EXCEL_THIN_BORDER;
    ws.mergeCells(`B${r - 1}:G${r - 1}`);
    row.getCell(2).value = v;
    row.getCell(2).font = { name: EXCEL_FONT_FAMILY, size: 10 };
    row.getCell(2).border = EXCEL_THIN_BORDER;
    row.getCell(2).alignment = { wrapText: true };
  }

  r++;
  ws.mergeCells(`A${r}:G${r}`);
  ws.getCell(`A${r}`).value = "Validation Warnings & Advisories";
  ws.getCell(`A${r}`).font = { name: EXCEL_FONT_FAMILY, size: 10.5, bold: true };
  ws.getCell(`A${r}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.sectionFill } };
  r++;

  if (params.warnings.length === 0) {
    ws.mergeCells(`A${r}:G${r}`);
    ws.getCell(`A${r}`).value = "None — zero solver warnings recorded.";
    ws.getCell(`A${r}`).font = { name: EXCEL_FONT_FAMILY, size: 10, italic: true };
    r++;
  } else {
    for (const w of params.warnings) {
      ws.mergeCells(`A${r}:G${r}`);
      ws.getCell(`A${r}`).value = `• ${w}`;
      ws.getCell(`A${r}`).font = { name: EXCEL_FONT_FAMILY, size: 9.5, color: { argb: "FF92400E" } };
      ws.getCell(`A${r}`).alignment = { wrapText: true };
      r++;
    }
  }

  r++;
  ws.mergeCells(`A${r}:G${r}`);
  ws.getCell(`A${r}`).value = "Verification Trace & Internal Reference Identifiers";
  ws.getCell(`A${r}`).font = { name: EXCEL_FONT_FAMILY, size: 10.5, bold: true };
  ws.getCell(`A${r}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: EXCEL_COLORS.sectionFill } };
  r++;

  styleTableHeaderRow(
    ws,
    r++,
    ["Trace Key", "Parameter", "Symbol", "Computed Value", "Unit", "Verification Tag", "Internal Reference ID"],
    4
  );

  for (const t of params.traceEntries) {
    const row = ws.getRow(r++);
    const vals: Array<string | number> = [
      t.key,
      t.name,
      t.symbol,
      t.value ?? "N/A",
      t.unit || "-",
      t.verification,
      t.refId,
    ];
    vals.forEach((v, idx) => {
      const c = row.getCell(idx + 1);
      c.value = v;
      c.font = { name: EXCEL_FONT_FAMILY, size: 9.5 };
      c.border = EXCEL_THIN_BORDER;
      c.protection = { locked: true };
      if (idx === 3 && typeof v === "number") c.alignment = { horizontal: "right" };
    });
  }

  await protectWorksheet(ws);
}

export async function generateWorkbookUint8Array(wb: ExcelJS.Workbook): Promise<Uint8Array> {
  const rawBuffer = await wb.xlsx.writeBuffer();
  return rawBuffer instanceof Uint8Array ? rawBuffer : new Uint8Array(rawBuffer);
}

export function triggerExcelDownload(bytes: Uint8Array, fileBaseName: string, dateStr?: string): void {
  const blobPart = new Uint8Array(bytes.byteLength);
  blobPart.set(bytes);
  const blob = new Blob([blobPart.buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const safeBase = fileBaseName
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const dateTag = dateStr || new Date().toISOString().slice(0, 10);
  const anchor = document.createElement("a");
  anchor.setAttribute("href", url);
  anchor.setAttribute("download", `${safeBase || "gridintel_calc"}_${dateTag}.xlsx`);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
