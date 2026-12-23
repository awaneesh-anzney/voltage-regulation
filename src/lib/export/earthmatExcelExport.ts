import type * as ExcelJS from "exceljs";
import {
  IEEE80_MATERIAL_DB,
  IEEE80_TABLE10_DF,
  JOINT_TYPE_LIMITS_C,
  MATERIAL_DB,
  SURFACE_MATERIAL_DB,
  type EarthmatInput,
  type EarthmatJointType,
  type EarthmatResult,
  type MaterialProperties,
} from "@/lib/earthmatEngine";
import type { EarthmatFaultLinkStatus } from "@/lib/earthmatFaultLink";

export interface EarthmatExcelExportOptions {
  projectName?: string;
  docNumber?: string;
  revision?: string;
  preparedBy?: string;
  checkedBy?: string;
  approvedBy?: string;
  exportDateStr?: string;
  faultLinkStatus?: EarthmatFaultLinkStatus;
}

// Worksheet reference coordinates (kept synchronized between builder and formulas)
const REF_MAT_START = 5;
const REF_MAT_END = 17;
const REF_SURF_START = 21;
const REF_SURF_END = 32;
const REF_JOINT_START = 36;
const REF_JOINT_END = 40;

const FONT_FAMILY = "Calibri";

const COLORS = {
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

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: COLORS.borderHex } },
  left: { style: "thin", color: { argb: COLORS.borderHex } },
  bottom: { style: "thin", color: { argb: COLORS.borderHex } },
  right: { style: "thin", color: { argb: COLORS.borderHex } },
};

function getKiiModeFlag(inputs: EarthmatInput): "IEEE80_2000" | "REPRO" | "LEGACY" {
  if (inputs.standardMode === "ieee80_2000") return "IEEE80_2000";
  if (inputs.reproductionMode) return "REPRO";
  return "LEGACY";
}

function getEffectiveRodKmOverrides(inputs: EarthmatInput): {
  activeKmOverride: number;
  noRodKmOverride: number;
  withRodKmOverride: number;
} {
  const lr = Math.max(0, inputs.Neb) * Math.max(0, inputs.Leb);
  let activeKmOverride = 0;
  if (inputs.reproductionMode && lr > 0 && inputs.overrideKmWithRods !== undefined) {
    activeKmOverride = inputs.overrideKmWithRods;
  } else if (inputs.reproductionMode && lr === 0 && inputs.overrideKmWithoutRods !== undefined) {
    activeKmOverride = inputs.overrideKmWithoutRods;
  } else if (inputs.overrideKm !== undefined) {
    activeKmOverride = inputs.overrideKm;
  }

  let noRodKmOverride = 0;
  if (inputs.reproductionMode && inputs.overrideKmWithoutRods !== undefined) {
    noRodKmOverride = inputs.overrideKmWithoutRods;
  } else if (inputs.overrideKm !== undefined && lr === 0) {
    noRodKmOverride = inputs.overrideKm;
  }

  let withRodKmOverride = 0;
  if (inputs.reproductionMode && inputs.overrideKmWithRods !== undefined) {
    withRodKmOverride = inputs.overrideKmWithRods;
  } else if (inputs.overrideKm !== undefined && lr > 0) {
    withRodKmOverride = inputs.overrideKm;
  }

  return { activeKmOverride, noRodKmOverride, withRodKmOverride };
}

function resolveSurfaceRhoSInputForSheet(inputs: EarthmatInput): {
  surfaceLabel: string;
  customRhoSOverride: number;
} {
  const key = inputs.surfaceMaterialKey ?? "CUSTOM";
  const spec = SURFACE_MATERIAL_DB[key] ?? SURFACE_MATERIAL_DB.CUSTOM;
  if (key === "CUSTOM" || !SURFACE_MATERIAL_DB[key]) {
    return { surfaceLabel: SURFACE_MATERIAL_DB.CUSTOM.label, customRhoSOverride: inputs.rho_s };
  }
  if (inputs.reproductionMode && inputs.rho_s > 0) {
    return { surfaceLabel: spec.label, customRhoSOverride: inputs.rho_s };
  }
  if (inputs.rho_s > 0 && Math.abs(inputs.rho_s - spec.wetDesign_ohm_m) > 1e-6) {
    return { surfaceLabel: spec.label, customRhoSOverride: inputs.rho_s };
  }
  return { surfaceLabel: spec.label, customRhoSOverride: 0 };
}

function setFormulaCell(
  cell: ExcelJS.Cell,
  formula: string,
  result: number | string
): void {
  cell.value = { formula, result };
  // ExcelJS FormulaValue._copyModel drops falsy results (0, ""); write directly on model so <v>0</v> serializes.
  if (result === 0 || result === "") {
    cell.model.result = result;
  }
}

async function buildReferenceTablesSheet(
  wb: ExcelJS.Workbook,
  activeDb: Record<string, MaterialProperties>,
  materialTableUsed: "IEEE80_2000" | "LEGACY_COMPAT"
): Promise<void> {
  const ws = wb.addWorksheet("Reference Tables", {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  ws.columns = [
    { width: 26 },
    { width: 44 },
    { width: 22 },
    { width: 22 },
    { width: 18 },
    { width: 14 },
    { width: 12 },
    { width: 18 },
    { width: 14 },
  ];

  ws.mergeCells("A1:I1");
  const title = ws.getCell("A1");
  title.value = "GRIDINTEL — EARTHMAT STANDARD REFERENCE TABLES & DROPDOWN DATA";
  title.font = { name: FONT_FAMILY, size: 13, bold: true, color: { argb: "FFFFFFFF" } };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.headerFill } };
  title.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 26;

  ws.mergeCells("A2:I2");
  const sub = ws.getCell("A2");
  sub.value = `Active Conductor Constants Profile: ${materialTableUsed} · Surface Resistivity Catalog · Joint Thermal Caps · 60 Hz Decrement Factors`;
  sub.font = { name: FONT_FAMILY, size: 10, italic: true, color: { argb: "FF1E293B" } };
  sub.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.subHeaderFill } };
  sub.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 20;

  ws.mergeCells("A3:I3");
  ws.getCell("A3").value = "1. Grounding Conductor Thermal & Electrical Constants";
  ws.getCell("A3").font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: "FF0F172A" } };
  ws.getCell("A3").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.sectionFill } };

  const matHeaders = [
    "Material Key",
    "Material Name",
    "Cond (% IACS)",
    "alpha_r (1/°C)",
    "rho_r (µΩ·cm)",
    "Tm (°C)",
    "K0 (°C)",
    "TCAP (J/cm³·°C)",
    "Kf Constant",
  ];
  const matHeaderRow = ws.getRow(4);
  matHeaders.forEach((h, idx) => {
    const c = matHeaderRow.getCell(idx + 1);
    c.value = h;
    c.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: "FF0F172A" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.subHeaderFill } };
    c.border = THIN_BORDER;
    c.alignment = { horizontal: idx >= 2 ? "right" : "left", vertical: "middle" };
  });

  const matEntries = Object.entries(activeDb);
  matEntries.forEach(([key, m], idx) => {
    const rowIdx = REF_MAT_START + idx;
    const row = ws.getRow(rowIdx);
    const vals: Array<string | number> = [
      key,
      m.name,
      m.conductivityPct ?? 0,
      m.alpha_r,
      m.rho_r,
      m.Tm,
      m.K0,
      m.TCAP,
      m.Kf ?? 7.0,
    ];
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.font = { name: FONT_FAMILY, size: 10 };
      cell.border = THIN_BORDER;
      cell.protection = { locked: true };
      if (cIdx >= 2) {
        cell.alignment = { horizontal: "right" };
      }
      if (cIdx === 3) cell.numFmt = "0.00000";
      if (cIdx === 4 || cIdx === 7 || cIdx === 8) cell.numFmt = "0.00";
    });
  });

  // 2. Surface Material Table
  ws.mergeCells("A19:E19");
  ws.getCell("A19").value = "2. Substation Surface Layer Resistivities (Surfacing Catalog)";
  ws.getCell("A19").font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: "FF0F172A" } };
  ws.getCell("A19").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.sectionFill } };

  const surfHeaders = [
    "Surface Key",
    "Surface Material Label",
    "Dry Range",
    "Wet Range",
    "Wet Design rho_s (Ω·m)",
  ];
  const surfHeaderRow = ws.getRow(20);
  surfHeaders.forEach((h, idx) => {
    const c = surfHeaderRow.getCell(idx + 1);
    c.value = h;
    c.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: "FF0F172A" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.subHeaderFill } };
    c.border = THIN_BORDER;
    c.alignment = { horizontal: idx === 4 ? "right" : "left", vertical: "middle" };
  });

  Object.values(SURFACE_MATERIAL_DB).forEach((s, idx) => {
    const rowIdx = REF_SURF_START + idx;
    const row = ws.getRow(rowIdx);
    const wetDesignValue = s.key === "CUSTOM" ? 0 : s.wetDesign_ohm_m;
    const vals: Array<string | number> = [
      s.key,
      s.label,
      s.dryDisplay,
      s.wetDisplay,
      wetDesignValue,
    ];
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.font = { name: FONT_FAMILY, size: 10 };
      cell.border = THIN_BORDER;
      cell.protection = { locked: true };
      if (cIdx === 4) {
        cell.alignment = { horizontal: "right" };
        cell.numFmt = "#,##0";
      }
    });
  });

  // 3. Joint Type Limiting Temperature Caps
  ws.mergeCells("A34:E34");
  ws.getCell("A34").value = "3. Joint Limiting Temperature Presets (Requires Client Confirmation)";
  ws.getCell("A34").font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: "FF0F172A" } };
  ws.getCell("A34").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.sectionFill } };

  const jointHeaders = [
    "Joint Key",
    "Joint Type Label",
    "Temp Cap Tm (°C, 0=Material/Custom)",
    "Verification Tag",
    "Note",
  ];
  const jointHeaderRow = ws.getRow(35);
  jointHeaders.forEach((h, idx) => {
    const c = jointHeaderRow.getCell(idx + 1);
    c.value = h;
    c.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: "FF0F172A" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.subHeaderFill } };
    c.border = THIN_BORDER;
  });

  (Object.keys(JOINT_TYPE_LIMITS_C) as EarthmatJointType[]).forEach((jk, idx) => {
    const spec = JOINT_TYPE_LIMITS_C[jk];
    const rowIdx = REF_JOINT_START + idx;
    const row = ws.getRow(rowIdx);
    const vals: Array<string | number> = [
      jk,
      spec.label,
      spec.cap_C ?? 0,
      spec.unverified ? "UNVERIFIED_CANDIDATE" : "VERIFIED",
      jk === "custom" ? "Uses Custom Tm input cell" : spec.cap_C ? "Capped at joint limit" : "Uses Material Tm",
    ];
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.font = { name: FONT_FAMILY, size: 10 };
      cell.border = THIN_BORDER;
      cell.protection = { locked: true };
      if (cIdx === 2) cell.alignment = { horizontal: "right" };
    });
  });

  // 4. 60 Hz Decrement Factor Reference Table
  ws.mergeCells("A42:F42");
  ws.getCell("A42").value = "4. Typical 60 Hz DC Offset Decrement Factor Df Reference";
  ws.getCell("A42").font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: "FF0F172A" } };
  ws.getCell("A42").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.sectionFill } };

  const dfHeaders = ["Fault Duration tf (s)", "60 Hz Cycles", "X/R = 10", "X/R = 20", "X/R = 30", "X/R = 40"];
  const dfHeaderRow = ws.getRow(43);
  dfHeaders.forEach((h, idx) => {
    const c = dfHeaderRow.getCell(idx + 1);
    c.value = h;
    c.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: "FF0F172A" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.subHeaderFill } };
    c.border = THIN_BORDER;
    c.alignment = { horizontal: "right" };
  });

  IEEE80_TABLE10_DF.forEach((r, idx) => {
    const row = ws.getRow(44 + idx);
    const vals = [r.tf_s, r.cycles60Hz, r.xr10, r.xr20, r.xr30, r.xr40];
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.font = { name: FONT_FAMILY, size: 10 };
      cell.border = THIN_BORDER;
      cell.protection = { locked: true };
      cell.alignment = { horizontal: "right" };
      cell.numFmt = cIdx === 0 ? "0.00000" : cIdx === 1 ? "0.0" : "0.000";
    });
  });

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

async function buildMainCalculationSheet(
  wb: ExcelJS.Workbook,
  results: EarthmatResult,
  options: EarthmatExcelExportOptions
): Promise<Record<string, string>> {
  const ws = wb.addWorksheet("Inputs & Calculations", {
    views: [{ state: "frozen", ySplit: 6 }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  ws.columns = [
    { width: 15 }, // A: Step / Group
    { width: 42 }, // B: Parameter / Description
    { width: 16 }, // C: Symbol
    { width: 28 }, // D: Editable Input / Live Formula
    { width: 12 }, // E: Unit
    { width: 22 }, // F: Engine Value at Export
    { width: 16 }, // G: Diff (Live - Engine)
    { width: 34 }, // H: Reference ID / Basis Note
  ];

  const { inputs, material, step1Fault, step2, step3, step4, step5, step6, step7, step8, rodComparison, verdict } = results;
  const activeWeight = verdict.bodyWeight;

  // Title & Draft Disclaimer
  ws.mergeCells("A1:H1");
  const r1 = ws.getCell("A1");
  r1.value = "GRIDINTEL — SUBSTATION EARTHMAT & GROUNDING CALCULATION WORKBOOK";
  r1.font = { name: FONT_FAMILY, size: 13, bold: true, color: { argb: "FFFFFFFF" } };
  r1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.headerFill } };
  r1.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 26;

  ws.mergeCells("A2:H2");
  const r2 = ws.getCell("A2");
  r2.value =
    "DRAFT ENGINEERING WORKBOOK — INTERNAL REFERENCE IDs ONLY. Blue cells are unlocked editable inputs; all white/slate formula cells are locked for integrity.";
  r2.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: COLORS.failFont } };
  r2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.failFill } };
  r2.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 20;

  ws.mergeCells("A3:H3");
  const projectLabel = options.projectName || `${inputs.Vs} kV Substation Earthing Study`;
  const modeLabel = inputs.reproductionMode
    ? "Workbook Reproduction Mode"
    : inputs.standardMode === "ieee80_2000"
    ? "Rigorous Physics Mode"
    : "Legacy Compatibility Mode";
  const r3 = ws.getCell("A3");
  r3.value = `Project: ${projectLabel}  |  Doc No: ${options.docNumber || `GI-EM-${Math.round(inputs.Vs)}KV-001`} (Rev ${options.revision || "0"})  |  Mode: ${modeLabel}  |  Worst-Case Tag: ${results.worstCaseVerification}`;
  r3.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: "FF0F172A" } };
  r3.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.subHeaderFill } };
  r3.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(3).height = 20;

  // Legend row
  ws.mergeCells("A4:H4");
  const r4 = ws.getCell("A4");
  r4.value = `Color Key: [Blue Fill = Unlocked Input]   [White = Locked Live Formula]   [Export Snapshot Status: ${activeWeight} kg -> ${verdict.summaryStatus}]   [Date: ${options.exportDateStr || new Date().toISOString().slice(0, 10)}]`;
  r4.font = { name: FONT_FAMILY, size: 9.5, italic: true, color: { argb: "FF334155" } };
  ws.getRow(4).height = 18;

  // Column Header Row (Row 6)
  ws.getRow(5).height = 6;
  const colHeaders = [
    "Section / Step",
    "Parameter / Calculation",
    "Symbol",
    "Input / Live Formula",
    "Unit",
    "Engine Value at Export",
    "Diff",
    "Internal Reference ID / Note",
  ];
  const headerRow = ws.getRow(6);
  headerRow.height = 24;
  colHeaders.forEach((h, idx) => {
    const c = headerRow.getCell(idx + 1);
    c.value = h;
    c.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF334155" } };
    c.border = THIN_BORDER;
    c.alignment = {
      horizontal: idx === 3 || idx === 5 || idx === 6 ? "right" : idx === 4 ? "center" : "left",
      vertical: "middle",
    };
    c.protection = { locked: true };
  });

  let rowCursor = 7;
  const addr: Record<string, string> = {};

  const addSectionBanner = (title: string) => {
    const row = ws.getRow(rowCursor);
    ws.mergeCells(`A${rowCursor}:H${rowCursor}`);
    const c = row.getCell(1);
    c.value = title;
    c.font = { name: FONT_FAMILY, size: 10.5, bold: true, color: { argb: "FF0F172A" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.sectionFill } };
    c.border = THIN_BORDER;
    c.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    c.protection = { locked: true };
    row.height = 21;
    rowCursor++;
  };

  const addInputRow = (opts: {
    key: string;
    section: string;
    label: string;
    symbol: string;
    value: number | string;
    unit: string;
    numFmt?: string;
    validation?: ExcelJS.DataValidation;
    note?: string;
  }) => {
    const r = rowCursor;
    const row = ws.getRow(r);
    const cellAddrD = `D${r}`;
    addr[opts.key] = cellAddrD;

    row.getCell(1).value = opts.section;
    row.getCell(2).value = opts.label;
    row.getCell(3).value = opts.symbol;

    const dCell = row.getCell(4);
    dCell.value = opts.value;
    dCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.inputFill } };
    dCell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: COLORS.inputFont } };
    dCell.protection = { locked: false };
    dCell.alignment = { horizontal: typeof opts.value === "number" ? "right" : "left", vertical: "middle" };
    if (opts.numFmt) dCell.numFmt = opts.numFmt;
    if (opts.validation) dCell.dataValidation = opts.validation;

    row.getCell(5).value = opts.unit;
    row.getCell(5).alignment = { horizontal: "center", vertical: "middle" };

    const fCell = row.getCell(6);
    fCell.value = opts.value;
    fCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.readonlyFill } };
    fCell.font = { name: FONT_FAMILY, size: 10, color: { argb: "FF475569" } };
    fCell.alignment = { horizontal: typeof opts.value === "number" ? "right" : "left", vertical: "middle" };
    if (opts.numFmt) fCell.numFmt = opts.numFmt;

    const gCell = row.getCell(7);
    setFormulaCell(
      gCell,
      `IF(ISNUMBER(${cellAddrD}),ABS(${cellAddrD}-F${r}),IF(${cellAddrD}=F${r},0,"CHANGED"))`,
      0
    );
    gCell.numFmt = "0.0000";
    gCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.readonlyFill } };
    gCell.alignment = { horizontal: "right", vertical: "middle" };

    row.getCell(8).value = opts.note ?? "Editable input parameter";

    for (let c = 1; c <= 8; c++) {
      const cell = row.getCell(c);
      cell.border = THIN_BORDER;
      if (c !== 4) {
        cell.protection = { locked: true };
        if (c !== 6 && c !== 7) {
          cell.font = { name: FONT_FAMILY, size: 10, color: { argb: "FF0F172A" } };
        }
      }
    }
    row.height = 19;
    rowCursor++;
    return cellAddrD;
  };

  const addFormulaRow = (opts: {
    key: string;
    section: string;
    label: string;
    symbol: string;
    formula: string;
    result: number | string;
    unit: string;
    numFmt?: string;
    refNote?: string;
    highlightTone?: "pass" | "fail" | "warn";
  }) => {
    const r = rowCursor;
    const row = ws.getRow(r);
    const cellAddrD = `D${r}`;
    addr[opts.key] = cellAddrD;

    row.getCell(1).value = opts.section;
    row.getCell(2).value = opts.label;
    row.getCell(3).value = opts.symbol;

    const dCell = row.getCell(4);
    setFormulaCell(dCell, opts.formula, opts.result);
    dCell.alignment = { horizontal: typeof opts.result === "number" ? "right" : "center", vertical: "middle" };
    if (opts.numFmt) dCell.numFmt = opts.numFmt;

    if (opts.highlightTone === "pass") {
      dCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.passFill } };
      dCell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: COLORS.passFont } };
    } else if (opts.highlightTone === "fail") {
      dCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.failFill } };
      dCell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: COLORS.failFont } };
    } else if (opts.highlightTone === "warn") {
      dCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.warnFill } };
      dCell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: COLORS.warnFont } };
    } else {
      dCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.formulaFill } };
      dCell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: "FF0F172A" } };
    }

    row.getCell(5).value = opts.unit;
    row.getCell(5).alignment = { horizontal: "center", vertical: "middle" };

    const fCell = row.getCell(6);
    fCell.value = opts.result;
    fCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.readonlyFill } };
    fCell.font = { name: FONT_FAMILY, size: 10, color: { argb: "FF475569" } };
    fCell.alignment = { horizontal: typeof opts.result === "number" ? "right" : "center", vertical: "middle" };
    if (opts.numFmt) fCell.numFmt = opts.numFmt;

    const gCell = row.getCell(7);
    setFormulaCell(
      gCell,
      `IF(ISNUMBER(${cellAddrD}),ABS(${cellAddrD}-F${r}),IF(${cellAddrD}=F${r},0,"DIFF"))`,
      0
    );
    gCell.numFmt = "0.000000";
    gCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.readonlyFill } };
    gCell.alignment = { horizontal: "right", vertical: "middle" };

    row.getCell(8).value = opts.refNote ?? "";

    for (let c = 1; c <= 8; c++) {
      const cell = row.getCell(c);
      cell.border = THIN_BORDER;
      cell.protection = { locked: true };
      if (c !== 4 && c !== 6) {
        cell.font = { name: FONT_FAMILY, size: 10, color: { argb: "FF0F172A" } };
      }
    }
    row.height = 19;
    rowCursor++;
    return cellAddrD;
  };

  // ==================== SECTION 1: PRIMARY EDITABLE INPUTS ====================
  addSectionBanner("SECTION 1 — DESIGN INPUT PARAMETERS (Blue Cells Are Unlocked for Manual Sensitivity Adjustment)");

  const yesNoValidation: ExcelJS.DataValidation = {
    type: "list",
    allowBlank: false,
    formulae: ['"YES,NO"'],
  };

  addInputRow({ key: "Vs", section: "Input 1.1", label: "Nominal System Voltage", symbol: "V_s", value: inputs.Vs, unit: "kV", numFmt: "0.0" });
  addInputRow({ key: "Isc", section: "Input 1.1", label: "Symmetrical System Fault Current", symbol: "I_sc", value: inputs.Isc, unit: "kA", numFmt: "0.000" });
  addInputRow({ key: "IF_man", section: "Input 1.1", label: "Manual Thermal Sizing Fault Current", symbol: "I_F,man", value: Math.max(0, inputs.IF), unit: "kA", numFmt: "0.000" });
  addInputRow({
    key: "I3I0_man",
    section: "Input 1.1",
    label: "Manual Station Ground Fault Current",
    symbol: "3I_0,man",
    value: inputs.I_3I0 !== undefined ? Math.max(0, inputs.I_3I0) : Math.max(0, inputs.IF),
    unit: "kA",
    numFmt: "0.000",
    note: options.faultLinkStatus?.isLinked
      ? options.faultLinkStatus.isStale
        ? "Linked from Fault Analysis (STALE)"
        : "Linked from Fault Analysis (SLG 3I_0 only; S_f manual)"
      : "Editable input parameter",
  });
  addInputRow({
    key: "baseFaultOvr_A",
    section: "Input 1.1",
    label: "Explicit Base Fault Current Override (0 = use 3I_0)",
    symbol: "I_base,ovr",
    value: inputs.baseFaultCurrent_A !== undefined ? Math.max(0, inputs.baseFaultCurrent_A) : 0,
    unit: "A",
    numFmt: "#,##0.0",
  });
  addInputRow({ key: "tc_in", section: "Input 1.1", label: "Conductor Thermal Sizing Duration", symbol: "t_c", value: inputs.tc, unit: "s", numFmt: "0.000" });
  addInputRow({ key: "ts_in", section: "Input 1.1", label: "Human Shock Fibrillation Duration", symbol: "t_s", value: inputs.ts, unit: "s", numFmt: "0.000" });
  addInputRow({ key: "tf_in", section: "Input 1.1", label: "Fault Clearing Time for Decrement Factor", symbol: "t_f", value: inputs.tf, unit: "s", numFmt: "0.000" });
  addInputRow({
    key: "freq",
    section: "Input 1.1",
    label: "System Frequency",
    symbol: "f",
    value: inputs.frequency ?? 50,
    unit: "Hz",
    numFmt: "0",
    validation: { type: "list", allowBlank: false, formulae: ['"50,60"'] },
  });
  addInputRow({
    key: "XR_man",
    section: "Input 1.1",
    label: "Manual System X/R Ratio",
    symbol: "X/R_man",
    value: Math.max(0, inputs.X_over_R ?? 15),
    unit: "-",
    numFmt: "0.00",
    note: options.faultLinkStatus?.isLinked
      ? options.faultLinkStatus.isStale
        ? "Linked SLG loop X/R (STALE)"
        : "Linked SLG loop X/R from Fault Analysis"
      : "Editable input parameter",
  });
  addInputRow({ key: "Sf", section: "Input 1.1", label: "Fault Current Division (Split) Factor", symbol: "S_f", value: Math.max(0, inputs.Sf), unit: "-", numFmt: "0.000" });
  addInputRow({ key: "Cp", section: "Input 1.1", label: "Station Growth / Corrective Factor", symbol: "C_p", value: Math.max(0, inputs.Cp ?? 1.0), unit: "-", numFmt: "0.000" });
  addInputRow({
    key: "bodyWeight",
    section: "Input 1.1",
    label: "Active Body Weight Criterion",
    symbol: "W_body",
    value: activeWeight,
    unit: "kg",
    numFmt: "0",
    validation: { type: "list", allowBlank: false, formulae: ['"50,70"'] },
  });

  addInputRow({ key: "L_in", section: "Input 1.2", label: "Switchyard Grid Length", symbol: "L_x", value: inputs.L, unit: "m", numFmt: "0.00" });
  addInputRow({ key: "B_in", section: "Input 1.2", label: "Switchyard Grid Breadth", symbol: "L_y", value: inputs.B, unit: "m", numFmt: "0.00" });
  addInputRow({ key: "areaOvr", section: "Input 1.2", label: "Irregular Grid Enclosed Area Override (0 = Lx*Ly)", symbol: "A_ovr", value: inputs.areaOverride_m2 ?? 0, unit: "m²", numFmt: "#,##0.0" });
  addInputRow({ key: "LcOvr", section: "Input 1.2", label: "Horizontal Buried Length Override (0 = Auto)", symbol: "L_c,ovr", value: inputs.LcOverride_m ?? 0, unit: "m", numFmt: "#,##0.0" });
  addInputRow({ key: "DmOvr", section: "Input 1.2", label: "Max Grid Diagonal Override (0 = Auto)", symbol: "D_m,ovr", value: inputs.Dm_override_m ?? 0, unit: "m", numFmt: "0.00" });
  addInputRow({ key: "D_in", section: "Input 1.2", label: "Grid Mesh Conductor Spacing", symbol: "D", value: inputs.D, unit: "m", numFmt: "0.00" });
  addInputRow({ key: "h_in", section: "Input 1.2", label: "Grid Burial Depth", symbol: "h", value: inputs.h, unit: "m", numFmt: "0.00" });
  addInputRow({ key: "rho_in", section: "Input 1.2", label: "Native Soil Resistivity", symbol: "ρ", value: inputs.rho, unit: "Ω·m", numFmt: "#,##0.0" });

  const { surfaceLabel, customRhoSOverride } = resolveSurfaceRhoSInputForSheet(inputs);
  addInputRow({
    key: "surfPreset",
    section: "Input 1.2",
    label: "Surface Material Selection (Dropdown)",
    symbol: "Surface",
    value: surfaceLabel,
    unit: "-",
    validation: { type: "list", allowBlank: false, formulae: [`'Reference Tables'!$B$${REF_SURF_START}:$B$${REF_SURF_END}`] },
    note: "Select surfacing rock/gravel preset from Reference Tables",
  });
  addInputRow({ key: "rhoSOvr", section: "Input 1.2", label: "Custom Surface Resistivity Override (0 = Preset)", symbol: "ρ_s,ovr", value: customRhoSOverride, unit: "Ω·m", numFmt: "#,##0.0" });
  addInputRow({ key: "Hs_in", section: "Input 1.2", label: "Surface Crushed Rock Layer Thickness", symbol: "H_s", value: Math.max(0, inputs.Hs ?? 0.102), unit: "m", numFmt: "0.000" });

  const jointTypeUsed: EarthmatJointType = inputs.jointType ?? "material_default";
  addInputRow({
    key: "matName",
    section: "Input 1.3",
    label: "Grounding Conductor Material (Dropdown)",
    symbol: "Material",
    value: material.name,
    unit: "-",
    validation: { type: "list", allowBlank: false, formulae: [`'Reference Tables'!$B$${REF_MAT_START}:$B$${REF_MAT_END}`] },
    note: "Select conductor alloy from Reference Tables",
  });
  addInputRow({
    key: "jointLabel",
    section: "Input 1.3",
    label: "Joint Type Thermal Limit (Dropdown)",
    symbol: "Joint",
    value: JOINT_TYPE_LIMITS_C[jointTypeUsed].label,
    unit: "-",
    validation: { type: "list", allowBlank: false, formulae: [`'Reference Tables'!$B$${REF_JOINT_START}:$B$${REF_JOINT_END}`] },
    note: "Non-default joint caps are recalled candidates requiring confirmation",
  });
  addInputRow({ key: "customJointTm", section: "Input 1.3", label: "Custom Joint Temp Limit (when Joint = Custom)", symbol: "T_m,cust", value: inputs.customJointTm_C ?? 250, unit: "°C", numFmt: "0.0" });
  addInputRow({ key: "Ta", section: "Input 1.3", label: "Design Ambient Temperature", symbol: "T_a", value: inputs.Ta, unit: "°C", numFmt: "0.0" });
  addInputRow({
    key: "condShape",
    section: "Input 1.3",
    label: "Conductor Cross-Section Shape",
    symbol: "Shape",
    value: inputs.conductorShape,
    unit: "-",
    validation: { type: "list", allowBlank: false, formulae: ['"flat,round"'] },
  });
  addInputRow({ key: "condWidth", section: "Input 1.3", label: "Flat Strip Conductor Width", symbol: "w_cond", value: inputs.conductorWidth ?? 16, unit: "mm", numFmt: "0.0" });
  addInputRow({ key: "condThick", section: "Input 1.3", label: "Flat Strip Conductor Thickness", symbol: "t_cond", value: inputs.conductorThickness ?? 4, unit: "mm", numFmt: "0.0" });
  addInputRow({ key: "condDia", section: "Input 1.3", label: "Round Conductor Diameter", symbol: "d_cond", value: inputs.conductorDiameter ?? 10, unit: "mm", numFmt: "0.0" });
  addInputRow({ key: "dOvr", section: "Input 1.3", label: "Conductor Diameter Override for Km/Ks (0 = Geometry)", symbol: "d_ovr", value: inputs.d_override ?? 0, unit: "m", numFmt: "0.0000" });
  addInputRow({ key: "corrPct", section: "Input 1.3", label: "Corrosion Area Allowance", symbol: "Corr", value: inputs.corrosionAllowancePct ?? 0, unit: "%", numFmt: "0.0" });
  addInputRow({ key: "Neb", section: "Input 1.3", label: "Total Vertical Ground Rods", symbol: "N_eb", value: inputs.Neb, unit: "Nos", numFmt: "0" });
  addInputRow({ key: "Leb", section: "Input 1.3", label: "Length per Ground Rod", symbol: "L_eb", value: inputs.Leb, unit: "m", numFmt: "0.00" });

  // Sequence Fault & HV-to-LV Transfer Inputs
  const fs = inputs.faultSource;
  addInputRow({
    key: "faultMode",
    section: "Input 1.4",
    label: "Sequence Fault Mode",
    symbol: "FaultMode",
    value: fs?.faultMode ?? "manual",
    unit: "-",
    validation: { type: "list", allowBlank: false, formulae: ['"manual,sequence_lg,sequence_llg"'] },
  });
  addInputRow({
    key: "applySeqToGrid",
    section: "Input 1.4",
    label: "Auto-Feed Sequence Current to Grid Sizing",
    symbol: "FeedSeq",
    value: fs?.applyCalculatedToGrid ? "YES" : "NO",
    unit: "-",
    validation: yesNoValidation,
  });
  addInputRow({ key: "vLL_src", section: "Input 1.4", label: "Sequence Source L-L Voltage", symbol: "V_LL", value: fs?.lineToLineVoltage_V ?? inputs.Vs * 1000, unit: "V", numFmt: "#,##0.0" });
  addInputRow({ key: "Rf_seq", section: "Input 1.4", label: "Fault Resistance", symbol: "R_f", value: fs?.Rf_ohm ?? 0, unit: "Ω", numFmt: "0.000" });
  addInputRow({ key: "R1_seq", section: "Input 1.4", label: "Positive-Sequence Resistance", symbol: "R_1", value: fs?.R1_ohm ?? 4, unit: "Ω", numFmt: "0.000" });
  addInputRow({ key: "R2_seq", section: "Input 1.4", label: "Negative-Sequence Resistance", symbol: "R_2", value: fs?.R2_ohm ?? 4, unit: "Ω", numFmt: "0.000" });
  addInputRow({ key: "R0_seq", section: "Input 1.4", label: "Zero-Sequence Resistance", symbol: "R_0", value: fs?.R0_ohm ?? 10, unit: "Ω", numFmt: "0.000" });
  addInputRow({ key: "X1_seq", section: "Input 1.4", label: "Positive-Sequence Reactance", symbol: "X_1", value: fs?.X1_ohm ?? 10, unit: "Ω", numFmt: "0.000" });
  addInputRow({ key: "X2_seq", section: "Input 1.4", label: "Negative-Sequence Reactance", symbol: "X_2", value: fs?.X2_ohm ?? 10, unit: "Ω", numFmt: "0.000" });
  addInputRow({ key: "X0_seq", section: "Input 1.4", label: "Zero-Sequence Reactance", symbol: "X_0", value: fs?.X0_ohm ?? 40, unit: "Ω", numFmt: "0.000" });
  addInputRow({
    key: "enableLvTx",
    section: "Input 1.4",
    label: "Delta-Wye HV-to-LV Impedance Transfer Enabled",
    symbol: "LV_TX",
    value: fs?.enableLvSideTransfer ? "YES" : "NO",
    unit: "-",
    validation: yesNoValidation,
  });
  addInputRow({
    key: "vHV",
    section: "Input 1.4",
    label: "Transformer HV Side Voltage",
    symbol: "V_HV",
    value: fs?.hvSideVoltage_V ?? fs?.txSecondaryVoltage_V ?? inputs.Vs * 1000,
    unit: "V",
    numFmt: "#,##0.0",
  });
  addInputRow({
    key: "vLV",
    section: "Input 1.4",
    label: "Transformer LV Side Voltage",
    symbol: "V_LV",
    value: fs?.lvSideVoltage_V ?? fs?.txPrimaryVoltage_V ?? 3450,
    unit: "V",
    numFmt: "#,##0.0",
  });
  addInputRow({ key: "RT_tx", section: "Input 1.4", label: "Transformer Resistance", symbol: "R_T", value: fs?.RT_ohm ?? 0.034, unit: "Ω", numFmt: "0.0000" });
  addInputRow({ key: "XT_tx", section: "Input 1.4", label: "Transformer Reactance", symbol: "X_T", value: fs?.XT_ohm ?? 1.014, unit: "Ω", numFmt: "0.0000" });

  // Value Engineering & Solver Calibration Parameters
  const ve = inputs.valueEngineering;
  const { activeKmOverride, noRodKmOverride, withRodKmOverride } = getEffectiveRodKmOverrides(inputs);
  addInputRow({ key: "veEnabled", section: "Input 1.5", label: "Value Engineering SI Check Enabled", symbol: "VE_On", value: ve?.enabled ? "YES" : "NO", unit: "-", validation: yesNoValidation });
  addInputRow({ key: "veTm", section: "Input 1.5", label: "VE Max Conductor Temp", symbol: "T_m,VE", value: ve?.Tm_C ?? 620, unit: "°C", numFmt: "0.0" });
  addInputRow({ key: "veTa", section: "Input 1.5", label: "VE Ambient Temp", symbol: "T_a,VE", value: ve?.Ta_C ?? 50, unit: "°C", numFmt: "0.0" });
  addInputRow({ key: "veAlpha", section: "Input 1.5", label: "VE Temp Coefficient of Resistance", symbol: "α_r,VE", value: ve?.alpha_r ?? 0.00423, unit: "1/°C", numFmt: "0.00000" });
  addInputRow({ key: "veRhoR", section: "Input 1.5", label: "VE Reference Resistivity", symbol: "ρ_r,VE", value: ve?.rho_r ?? 15.0, unit: "µΩ·cm", numFmt: "0.00" });
  addInputRow({ key: "veK0", section: "Input 1.5", label: "VE Reference Constant K0", symbol: "K_0,VE", value: ve?.K0_C ?? 216, unit: "°C", numFmt: "0.0" });
  addInputRow({ key: "veTcap", section: "Input 1.5", label: "VE Thermal Capacity", symbol: "TCAP_VE", value: ve?.TCAP ?? 3.75, unit: "J/cm³", numFmt: "0.00" });
  addInputRow({ key: "veSelD_m", section: "Input 1.5", label: "VE Selected Diameter", symbol: "d_sel,VE", value: ve?.selectedDiameter_m ?? 0.04, unit: "m", numFmt: "0.000" });

  // Mode / Override Flags (keep Excel strictly aligned with Physics / Repro / Legacy)
  const useExactTwoTf = inputs.standardMode === "ieee80_2000" ? "YES" : "NO";
  const roundCsKs = inputs.reproductionMode && inputs.standardMode !== "ieee80_2000" ? "YES" : "NO";
  const reproFlag = inputs.reproductionMode ? "YES" : "NO";
  const kiiMode = getKiiModeFlag(inputs);

  addInputRow({ key: "useExactTwoTfFormula", section: "Mode 1.6", label: "Use Exact 2*tf/tau Decrement Formula", symbol: "ExactDf", value: useExactTwoTf, unit: "-", validation: yesNoValidation });
  addInputRow({
    key: "kiiMode",
    section: "Mode 1.6",
    label: "Kii Weighting Mode",
    symbol: "K_iiMode",
    value: kiiMode,
    unit: "-",
    validation: { type: "list", allowBlank: false, formulae: ['"IEEE80_2000,REPRO,LEGACY"'] },
  });
  addInputRow({ key: "reproFlag", section: "Mode 1.6", label: "Workbook Reproduction Flag", symbol: "Repro", value: reproFlag, unit: "-", validation: yesNoValidation });
  addInputRow({ key: "roundCsKs", section: "Mode 1.6", label: "Round Cs & Ks (Legacy Repro Compatibility)", symbol: "RndCsKs", value: roundCsKs, unit: "-", validation: yesNoValidation });
  addInputRow({ key: "kcmilFactor", section: "Mode 1.6", label: "kcmil to mm² Conversion Factor", symbol: "k_mm2", value: step2.kcmilToMm2Factor_used, unit: "mm²/kcmil", numFmt: "0.000000" });
  addInputRow({ key: "tcapOvr", section: "Mode 1.6", label: "TCAP Override (0 = Use Reference Table)", symbol: "TCAP_ovr", value: inputs.tcapOverride ?? 0, unit: "J/cm³", numFmt: "0.00" });
  addInputRow({ key: "dfOvr", section: "Mode 1.6", label: "Decrement Factor Df Override (0 = Formula)", symbol: "D_f,ovr", value: inputs.Df_override ?? 0, unit: "-", numFmt: "0.0000" });
  addInputRow({
    key: "rgOvr",
    section: "Mode 1.6",
    label: "Grid Resistance Rg Repro Override (0 = Sverak)",
    symbol: "R_g,ovr",
    value: inputs.reproductionMode && inputs.overrideRg !== undefined ? inputs.overrideRg : 0,
    unit: "Ω",
    numFmt: "0.00000",
  });
  addInputRow({ key: "kmActOvr", section: "Mode 1.6", label: "Active Km Override (0 = Formula)", symbol: "K_m,ovr", value: activeKmOverride, unit: "-", numFmt: "0.000000" });
  addInputRow({ key: "kmNoRodOvr", section: "Mode 1.6", label: "Without-Rods Km Override (0 = Formula)", symbol: "K_m0,ovr", value: noRodKmOverride, unit: "-", numFmt: "0.000000" });
  addInputRow({ key: "kmWithRodOvr", section: "Mode 1.6", label: "With-Rods Km Override (0 = Formula)", symbol: "K_mR,ovr", value: withRodKmOverride, unit: "-", numFmt: "0.000000" });
  addInputRow({ key: "kiiOvr", section: "Mode 1.6", label: "Kii Explicit Override (0 = Formula)", symbol: "K_ii,ovr", value: inputs.overrideKii ?? 0, unit: "-", numFmt: "0.0000" });
  addInputRow({ key: "ksOvr", section: "Mode 1.6", label: "Ks Explicit Override (0 = Formula)", symbol: "K_s,ovr", value: inputs.overrideKs ?? 0, unit: "-", numFmt: "0.0000" });

  // ==================== SECTION 2: SANITIZED ENGINE DOMAIN BASIS ====================
  addSectionBanner("SECTION 2 — SANITIZED GEOMETRY & SYSTEM DOMAIN VALUES");

  const sanL = Math.max(1.0, inputs.L || 70);
  const sanB = Math.max(1.0, inputs.B || 70);
  const sanD = Math.max(0.5, inputs.D || 7);
  const sanH = Math.max(0.1, inputs.h || 0.5);
  const sanTc = Math.max(0.01, inputs.tc || 0.5);
  const sanTs = Math.max(0.01, inputs.ts || 0.5);
  const sanTf = Math.max(0.01, inputs.tf || 0.5);
  const sanRho = Math.max(1.0, inputs.rho || 400);
  const sanHs = Math.max(0.0, inputs.Hs ?? 0.102);

  addFormulaRow({
    key: "L",
    section: "Domain",
    label: "Sanitized Grid Length",
    symbol: "L_x,eff",
    formula: `MAX(1,IF(${addr.L_in}=0,70,${addr.L_in}))`,
    result: sanL,
    unit: "m",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "B",
    section: "Domain",
    label: "Sanitized Grid Breadth",
    symbol: "L_y,eff",
    formula: `MAX(1,IF(${addr.B_in}=0,70,${addr.B_in}))`,
    result: sanB,
    unit: "m",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "D",
    section: "Domain",
    label: "Sanitized Mesh Spacing",
    symbol: "D_eff",
    formula: `MAX(0.5,IF(${addr.D_in}=0,7,${addr.D_in}))`,
    result: sanD,
    unit: "m",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "h",
    section: "Domain",
    label: "Sanitized Burial Depth",
    symbol: "h_eff",
    formula: `MAX(0.1,IF(${addr.h_in}=0,0.5,${addr.h_in}))`,
    result: sanH,
    unit: "m",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "tc",
    section: "Domain",
    label: "Sanitized Sizing Duration",
    symbol: "t_c,eff",
    formula: `MAX(0.01,IF(${addr.tc_in}=0,0.5,${addr.tc_in}))`,
    result: sanTc,
    unit: "s",
    numFmt: "0.000",
  });
  addFormulaRow({
    key: "ts",
    section: "Domain",
    label: "Sanitized Shock Duration",
    symbol: "t_s,eff",
    formula: `MAX(0.01,IF(${addr.ts_in}=0,0.5,${addr.ts_in}))`,
    result: sanTs,
    unit: "s",
    numFmt: "0.000",
  });
  addFormulaRow({
    key: "tf",
    section: "Domain",
    label: "Sanitized Fault Clearing Time",
    symbol: "t_f,eff",
    formula: `MAX(0.01,IF(${addr.tf_in}=0,0.5,${addr.tf_in}))`,
    result: sanTf,
    unit: "s",
    numFmt: "0.000",
  });
  addFormulaRow({
    key: "rho",
    section: "Domain",
    label: "Sanitized Soil Resistivity",
    symbol: "ρ_eff",
    formula: `MAX(1,IF(${addr.rho_in}=0,400,${addr.rho_in}))`,
    result: sanRho,
    unit: "Ω·m",
    numFmt: "#,##0.0",
  });
  addFormulaRow({
    key: "Hs",
    section: "Domain",
    label: "Sanitized Surface Layer Thickness",
    symbol: "H_s,eff",
    formula: `MAX(0,${addr.Hs_in})`,
    result: sanHs,
    unit: "m",
    numFmt: "0.000",
  });

  // ==================== SECTION 3: STEP 1 SEQUENCE FAULT & LV TRANSFER ====================
  addSectionBanner("SECTION 3 — STEP 1: SEQUENCE IMPEDANCE FAULT CURRENT & DELTA-WYE TRANSFER");

  const faultActive = Boolean(step1Fault && step1Fault.applicable);
  const vLL_calc = Math.max(100, fs?.lineToLineVoltage_V ?? inputs.Vs * 1000);
  const ePh_res = step1Fault ? step1Fault.phaseToNeutral_V : vLL_calc / Math.sqrt(3);
  const rf_v = Math.max(0, fs?.Rf_ohm ?? 0);
  const rSum_res = 3 * rf_v + (fs?.R1_ohm ?? 4) + (fs?.R2_ohm ?? 4) + (fs?.R0_ohm ?? 10);
  const xSum_res = (fs?.X1_ohm ?? 10) + (fs?.X2_ohm ?? 10) + (fs?.X0_ohm ?? 40);
  const i0Lg_res = step1Fault ? step1Fault.I0_lg_A : ePh_res / Math.max(1e-4, Math.hypot(rSum_res, xSum_res));
  const ifLg_res = step1Fault ? step1Fault.If_lg_A : 3 * i0Lg_res;
  const xrLg_res = step1Fault ? step1Fault.XR_lg : rSum_res > 1e-6 ? xSum_res / rSum_res : 20;

  addFormulaRow({
    key: "E_ph",
    section: "Step 1A",
    label: "Source Phase-to-Neutral Voltage",
    symbol: "E_ph",
    formula: `MAX(100,${addr.vLL_src})/SQRT(3)`,
    result: ePh_res,
    unit: "V",
    numFmt: "#,##0.00",
  });
  addFormulaRow({
    key: "R_sum",
    section: "Step 1A",
    label: "SLG Sequence Resistance Sum",
    symbol: "ΣR_seq",
    formula: `3*MAX(0,${addr.Rf_seq})+${addr.R1_seq}+${addr.R2_seq}+${addr.R0_seq}`,
    result: rSum_res,
    unit: "Ω",
    numFmt: "0.000",
  });
  addFormulaRow({
    key: "X_sum",
    section: "Step 1A",
    label: "SLG Sequence Reactance Sum",
    symbol: "ΣX_seq",
    formula: `${addr.X1_seq}+${addr.X2_seq}+${addr.X0_seq}`,
    result: xSum_res,
    unit: "Ω",
    numFmt: "0.000",
  });
  addFormulaRow({
    key: "I0_lg",
    section: "Step 1A",
    label: "SLG Zero-Sequence Current (I_0)",
    symbol: "I_0,LG",
    formula: `${addr.E_ph}/MAX(0.0001,SQRT(${addr.R_sum}^2+${addr.X_sum}^2))`,
    result: i0Lg_res,
    unit: "A",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatFaultCurrentLg",
  });
  addFormulaRow({
    key: "If_lg",
    section: "Step 1A",
    label: "SLG Symmetrical Fault Current (3I_0)",
    symbol: "3I_0,LG",
    formula: `3*${addr.I0_lg}`,
    result: ifLg_res,
    unit: "A",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatFaultCurrentLg",
  });
  addFormulaRow({
    key: "XR_lg",
    section: "Step 1A",
    label: "SLG Loop X/R Ratio",
    symbol: "X/R_LG",
    formula: `IF(${addr.R_sum}>0.000001,${addr.X_sum}/${addr.R_sum},20)`,
    result: xrLg_res,
    unit: "-",
    numFmt: "0.00",
  });

  // DLG complex decomposition helpers (real/imag of Z1*(Z2+Z0)+Z2*Z0)
  const r1v = fs?.R1_ohm ?? 4;
  const r2v = fs?.R2_ohm ?? 4;
  const r0v = fs?.R0_ohm ?? 10;
  const x1v = fs?.X1_ohm ?? 10;
  const x2v = fs?.X2_ohm ?? 10;
  const x0v = fs?.X0_ohm ?? 40;
  const denR_v = r1v * (r2v + r0v) - x1v * (x2v + x0v) + (r2v * r0v - x2v * x0v);
  const denX_v = r1v * (x2v + x0v) + x1v * (r2v + r0v) + (r2v * x0v + x2v * r0v);
  const i0Llg_res = step1Fault
    ? step1Fault.I0_llg_A
    : (ePh_res * Math.hypot(r2v, x2v)) / Math.max(1e-4, Math.hypot(denR_v, denX_v));
  const ifLlg_res = 3 * i0Llg_res;
  const z2Sq_v = r2v * r2v + x2v * x2v;
  const xrLlg_res = step1Fault
    ? step1Fault.XR_llg
    : z2Sq_v > 1e-10
    ? (denR_v * r2v + denX_v * x2v) / z2Sq_v > 1e-6
      ? Math.max(0, (denX_v * r2v - denR_v * x2v) / z2Sq_v / ((denR_v * r2v + denX_v * x2v) / z2Sq_v))
      : xrLg_res
    : xrLg_res;

  addFormulaRow({
    key: "denR",
    section: "Step 1B",
    label: "DLG Complex Denominator Real Part",
    symbol: "Re(Z_den)",
    formula: `(${addr.R1_seq}*(${addr.R2_seq}+${addr.R0_seq})-${addr.X1_seq}*(${addr.X2_seq}+${addr.X0_seq}))+(${addr.R2_seq}*${addr.R0_seq}-${addr.X2_seq}*${addr.X0_seq})`,
    result: denR_v,
    unit: "Ω²",
    numFmt: "0.000",
  });
  addFormulaRow({
    key: "denX",
    section: "Step 1B",
    label: "DLG Complex Denominator Imag Part",
    symbol: "Im(Z_den)",
    formula: `(${addr.R1_seq}*(${addr.X2_seq}+${addr.X0_seq})+${addr.X1_seq}*(${addr.R2_seq}+${addr.R0_seq}))+(${addr.R2_seq}*${addr.X0_seq}+${addr.X2_seq}*${addr.R0_seq})`,
    result: denX_v,
    unit: "Ω²",
    numFmt: "0.000",
  });
  addFormulaRow({
    key: "I0_llg",
    section: "Step 1B",
    label: "DLG Zero-Sequence Current (I_0)",
    symbol: "I_0,DLG",
    formula: `IF(${addr.reproFlag}="YES",(${addr.E_ph}*ABS(${addr.X2_seq}))/MAX(0.0001,ABS(${addr.X1_seq}*(${addr.X2_seq}+${addr.X0_seq})+${addr.X2_seq}*${addr.X0_seq})),(${addr.E_ph}*SQRT(${addr.R2_seq}^2+${addr.X2_seq}^2))/MAX(0.0001,SQRT(${addr.denR}^2+${addr.denX}^2)))`,
    result: i0Llg_res,
    unit: "A",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatFaultCurrentLlg",
  });
  addFormulaRow({
    key: "If_llg",
    section: "Step 1B",
    label: "DLG Fault Current (3I_0)",
    symbol: "3I_0,DLG",
    formula: `3*${addr.I0_llg}`,
    result: ifLlg_res,
    unit: "A",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatFaultCurrentLlg",
  });
  addFormulaRow({
    key: "XR_llg",
    section: "Step 1B",
    label: "DLG Zero-Sequence Equivalent X/R",
    symbol: "X/R_DLG",
    formula: `IF(${addr.reproFlag}="YES",${addr.XR_lg},IF((${addr.R2_seq}^2+${addr.X2_seq}^2)>0.0000000001,IF(((${addr.denR}*${addr.R2_seq}+${addr.denX}*${addr.X2_seq})/(${addr.R2_seq}^2+${addr.X2_seq}^2))>0.000001,MAX(0,((${addr.denX}*${addr.R2_seq}-${addr.denR}*${addr.X2_seq})/(${addr.R2_seq}^2+${addr.X2_seq}^2))/((${addr.denR}*${addr.R2_seq}+${addr.denX}*${addr.X2_seq})/(${addr.R2_seq}^2+${addr.X2_seq}^2))),${addr.XR_lg}),${addr.XR_lg}))`,
    result: xrLlg_res,
    unit: "-",
    numFmt: "0.00",
  });

  // LV Transfer
  const hvV_calc = fs?.hvSideVoltage_V ?? fs?.txSecondaryVoltage_V ?? inputs.Vs * 1000;
  const lvV_calc = fs?.lvSideVoltage_V ?? fs?.txPrimaryVoltage_V ?? 3450;
  const ratioSq_calc = step1Fault?.lvRatioSquared ?? Math.pow(lvV_calc / Math.max(100, hvV_calc), 2);
  const rt_v = fs?.RT_ohm ?? 0.034;
  const xt_v = fs?.XT_ohm ?? 1.014;
  const r11_res = step1Fault?.R11_ohm ?? rt_v + r1v * ratioSq_calc;
  const x11_res = step1Fault?.X11_ohm ?? xt_v + x1v * ratioSq_calc;
  const r21_calc = rt_v + r2v * ratioSq_calc;
  const x21_calc = xt_v + x2v * ratioSq_calc;
  const rLvSum_calc = r11_res + r21_calc + rt_v;
  const xLvSum_calc = x11_res + x21_calc + xt_v;
  const ifLv_res = step1Fault?.If_lv_A ?? 3 * ((lvV_calc / Math.sqrt(3)) / Math.max(1e-4, Math.hypot(rLvSum_calc, xLvSum_calc)));
  const xrLv_res = step1Fault?.XR_lv ?? (rLvSum_calc > 1e-6 ? xLvSum_calc / rLvSum_calc : 25);

  addFormulaRow({
    key: "lvRatioSq",
    section: "Step 1C",
    label: "HV-to-LV Turns Ratio Squared",
    symbol: "(V_LV/V_HV)²",
    formula: `(${addr.vLV}/MAX(100,${addr.vHV}))^2`,
    result: ratioSq_calc,
    unit: "-",
    numFmt: "0.000000",
    refNote: "EARTHMAT_REGISTRY.earthmatHvLvImpedanceTransfer",
  });
  addFormulaRow({
    key: "R11_lv",
    section: "Step 1C",
    label: "LV Transferred Positive Resistance",
    symbol: "R_11",
    formula: `${addr.RT_tx}+${addr.R1_seq}*${addr.lvRatioSq}`,
    result: r11_res,
    unit: "Ω",
    numFmt: "0.0000",
  });
  addFormulaRow({
    key: "X11_lv",
    section: "Step 1C",
    label: "LV Transferred Positive Reactance",
    symbol: "X_11",
    formula: `${addr.XT_tx}+${addr.X1_seq}*${addr.lvRatioSq}`,
    result: x11_res,
    unit: "Ω",
    numFmt: "0.0000",
  });
  addFormulaRow({
    key: "If_lv",
    section: "Step 1C",
    label: "LV Side Transferred SLG Fault Current",
    symbol: "3I_0,LV",
    formula: `3*((${addr.vLV}/SQRT(3))/MAX(0.0001,SQRT((${addr.R11_lv}+(${addr.RT_tx}+${addr.R2_seq}*${addr.lvRatioSq})+${addr.RT_tx})^2+(${addr.X11_lv}+(${addr.XT_tx}+${addr.X2_seq}*${addr.lvRatioSq})+${addr.XT_tx})^2)))`,
    result: ifLv_res,
    unit: "A",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatHvLvImpedanceTransfer",
  });
  addFormulaRow({
    key: "XR_lv",
    section: "Step 1C",
    label: "LV Side Transferred Fault X/R Ratio",
    symbol: "X/R_LV",
    formula: `IF((${addr.R11_lv}+(${addr.RT_tx}+${addr.R2_seq}*${addr.lvRatioSq})+${addr.RT_tx})>0.000001,(${addr.X11_lv}+(${addr.XT_tx}+${addr.X2_seq}*${addr.lvRatioSq})+${addr.XT_tx})/(${addr.R11_lv}+(${addr.RT_tx}+${addr.R2_seq}*${addr.lvRatioSq})+${addr.RT_tx}),25)`,
    result: xrLv_res,
    unit: "-",
    numFmt: "0.00",
  });

  // Active governing currents routed to Steps 2 & 6
  const isSeqLinked = faultActive && Boolean(fs?.applyCalculatedToGrid);
  const effBaseA_res = step6.baseCurrentUsed_A;
  const effIf_kA_res = step2.sizingCurrent_kA;
  const effXR_res = step6.effectiveXR_used;

  addFormulaRow({
    key: "IF_eff_kA",
    section: "Step 1 Out",
    label: "Effective Thermal Sizing Current",
    symbol: "I_F,eff",
    formula: `IF(AND(${addr.faultMode}<>"manual",${addr.applySeqToGrid}="YES"),IF(${addr.enableLvTx}="YES",${addr.If_lv}/1000,IF(${addr.faultMode}="sequence_llg",${addr.If_llg}/1000,${addr.If_lg}/1000)),${addr.IF_man})`,
    result: effIf_kA_res,
    unit: "kA",
    numFmt: "0.000",
  });
  addFormulaRow({
    key: "Ibase_eff_A",
    section: "Step 1 Out",
    label: "Effective Base Grid Fault Current",
    symbol: "3I_0,eff",
    formula: `IF(AND(${addr.faultMode}<>"manual",${addr.applySeqToGrid}="YES"),IF(${addr.enableLvTx}="YES",${addr.If_lv},IF(${addr.faultMode}="sequence_llg",${addr.If_llg},${addr.If_lg})),IF(${addr.baseFaultOvr_A}>0,${addr.baseFaultOvr_A},${addr.I3I0_man}*1000))`,
    result: effBaseA_res,
    unit: "A",
    numFmt: "#,##0.0",
    refNote: isSeqLinked ? "Linked to active sequence solver" : "From manual base fault input",
  });
  addFormulaRow({
    key: "XR_eff",
    section: "Step 1 Out",
    label: "Effective Fault X/R Ratio",
    symbol: "X/R_eff",
    formula: `IF(AND(${addr.faultMode}<>"manual",${addr.applySeqToGrid}="YES"),IF(${addr.enableLvTx}="YES",${addr.XR_lv},IF(${addr.faultMode}="sequence_llg",${addr.XR_llg},${addr.XR_lg})),${addr.XR_man})`,
    result: effXR_res,
    unit: "-",
    numFmt: "0.00",
  });

  // ==================== SECTION 4: STEP 2 CONDUCTOR THERMAL SIZING ====================
  addSectionBanner("SECTION 4 — STEP 2: CONDUCTOR MATERIAL LOOKUP & ADIABATIC THERMAL SIZING");

  const matNameRange = `'Reference Tables'!$B$${REF_MAT_START}:$B$${REF_MAT_END}`;
  addFormulaRow({
    key: "alpha_r",
    section: "Step 2 Lookup",
    label: "Material Temp Coefficient (alpha_r)",
    symbol: "α_r",
    formula: `INDEX('Reference Tables'!$D$${REF_MAT_START}:$D$${REF_MAT_END},MATCH(${addr.matName},${matNameRange},0))`,
    result: material.alpha_r,
    unit: "1/°C",
    numFmt: "0.00000",
    refNote: "EARTHMAT_REGISTRY.earthmatMaterialTable1",
  });
  addFormulaRow({
    key: "rho_r",
    section: "Step 2 Lookup",
    label: "Material Resistivity at Tr (rho_r)",
    symbol: "ρ_r",
    formula: `INDEX('Reference Tables'!$E$${REF_MAT_START}:$E$${REF_MAT_END},MATCH(${addr.matName},${matNameRange},0))`,
    result: material.rho_r,
    unit: "µΩ·cm",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "Tm_mat",
    section: "Step 2 Lookup",
    label: "Material Melting Limit (Tm)",
    symbol: "T_m,mat",
    formula: `INDEX('Reference Tables'!$F$${REF_MAT_START}:$F$${REF_MAT_END},MATCH(${addr.matName},${matNameRange},0))`,
    result: material.Tm,
    unit: "°C",
    numFmt: "0.0",
  });
  addFormulaRow({
    key: "TCAP_eff",
    section: "Step 2 Lookup",
    label: "Effective Thermal Capacity (TCAP)",
    symbol: "TCAP",
    formula: `IF(${addr.tcapOvr}>0,${addr.tcapOvr},INDEX('Reference Tables'!$H$${REF_MAT_START}:$H$${REF_MAT_END},MATCH(${addr.matName},${matNameRange},0)))`,
    result: step2.TCAP,
    unit: "J/cm³·°C",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "K0",
    section: "Step 2A",
    label: "Zero-Resistance Constant (K_0)",
    symbol: "K_0",
    formula: `(1/${addr.alpha_r})-20`,
    result: step2.K0,
    unit: "°C",
    numFmt: "0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatConductorSizingSi",
  });

  const jointLabelRange = `'Reference Tables'!$B$${REF_JOINT_START}:$B$${REF_JOINT_END}`;
  addFormulaRow({
    key: "Tm_eff",
    section: "Step 2A",
    label: "Governing Joint-Capped Temperature Limit",
    symbol: "T_m,eff",
    formula: `IF(INDEX('Reference Tables'!$A$${REF_JOINT_START}:$A$${REF_JOINT_END},MATCH(${addr.jointLabel},${jointLabelRange},0))="custom",MIN(${addr.Tm_mat},MAX(${addr.Ta}+1,${addr.customJointTm})),IF(INDEX('Reference Tables'!$C$${REF_JOINT_START}:$C$${REF_JOINT_END},MATCH(${addr.jointLabel},${jointLabelRange},0))>0,MIN(${addr.Tm_mat},INDEX('Reference Tables'!$C$${REF_JOINT_START}:$C$${REF_JOINT_END},MATCH(${addr.jointLabel},${jointLabelRange},0))),${addr.Tm_mat}))`,
    result: step2.effectiveTm_C,
    unit: "°C",
    numFmt: "0.0",
    refNote: step2.isJointLimitUnverified ? "IEEE80_JOINT_LIMIT_RECALLED_UNVERIFIED" : "EARTHMAT_REGISTRY.earthmatMaterialTable1",
  });
  addFormulaRow({
    key: "Akcmil",
    section: "Step 2B",
    label: "Required Circular-Mil Conductor Area",
    symbol: "A_kcmil",
    formula: `${addr.IF_eff_kA}*(197.4/SQRT(MAX(0.000001,(${addr.TCAP_eff}/(${addr.tc}*${addr.alpha_r}*${addr.rho_r}))*LN(MAX(1.0001,(${addr.K0}+${addr.Tm_eff})/(${addr.K0}+${addr.Ta}))))))`,
    result: step2.Akcmil,
    unit: "kcmil",
    numFmt: "0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatConductorSizingKcmil",
  });
  addFormulaRow({
    key: "A_req",
    section: "Step 2B",
    label: "Required Minimum Conductor Cross-Section",
    symbol: "A_req",
    formula: `${addr.Akcmil}*${addr.kcmilFactor}`,
    result: step2.A_req_mm2,
    unit: "mm²",
    numFmt: "0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatConductorSizingKcmil",
  });
  addFormulaRow({
    key: "A_req_si",
    section: "Step 2B",
    label: "Required Conductor Area (Direct SI Formula)",
    symbol: "A_req,SI",
    formula: `${addr.IF_eff_kA}/SQRT(MAX(0.000001,((${addr.TCAP_eff}*0.0001)/(${addr.tc}*${addr.alpha_r}*${addr.rho_r}))*LN(MAX(1.0001,(${addr.K0}+${addr.Tm_eff})/(${addr.K0}+${addr.Ta})))))`,
    result: step2.A_req_mm2_si,
    unit: "mm²",
    numFmt: "0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatConductorSizingSi",
  });
  addFormulaRow({
    key: "A_sel",
    section: "Step 2B",
    label: "Selected Gross Conductor Area",
    symbol: "A_sel",
    formula: `IF(${addr.condShape}="flat",IF(${addr.condWidth}=0,16,${addr.condWidth})*IF(${addr.condThick}=0,4,${addr.condThick}),PI()*(IF(${addr.condDia}=0,10,${addr.condDia})^2)/4)`,
    result: step2.A_selected_mm2,
    unit: "mm²",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "A_eff",
    section: "Step 2B",
    label: "Effective Conductor Area (Post-Corrosion)",
    symbol: "A_eff",
    formula: `${addr.A_sel}*(1-MIN(99,MAX(0,${addr.corrPct}))/100)`,
    result: step2.effectiveArea_mm2,
    unit: "mm²",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "d_calc_mm",
    section: "Step 2B",
    label: "Minimum Equivalent Conductor Diameter",
    symbol: "d_calc",
    formula: `SQRT((4*${addr.A_req})/PI())`,
    result: step2.d_calc_mm,
    unit: "mm",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "d_sel_mm",
    section: "Step 2B",
    label: "Selected Conductor Diameter / Equivalent",
    symbol: "d_sel",
    formula: `IF(${addr.condShape}="flat",SQRT((4*(MAX(0.1,IF(${addr.condWidth}=0,16,${addr.condWidth}))*MAX(0.1,IF(${addr.condThick}=0,4,${addr.condThick}))))/PI()),IF(${addr.condDia}=0,10,${addr.condDia}))`,
    result: step2.d_selected_mm,
    unit: "mm",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "condSafe",
    section: "Step 2 Out",
    label: "Conductor Thermal Sizing Status",
    symbol: "Check_Cond",
    formula: `IF(${addr.A_eff}>=${addr.A_req},"PASS","FAIL")`,
    result: step2.isConductorSafe ? "PASS" : "FAIL",
    unit: "-",
    highlightTone: step2.isConductorSafe ? "pass" : "fail",
  });

  // Step 2C: Optional Value Engineering SI Check
  const veRes = step2.valueEngineering;
  addFormulaRow({
    key: "veAreaReq",
    section: "Step 2C",
    label: "Value Engineering Required Area",
    symbol: "A_VE",
    formula: `IF(${addr.veEnabled}="YES",${addr.IF_eff_kA}/SQRT(MAX(0.000001,((${addr.veTcap}*0.0001)/(${addr.tc}*${addr.veAlpha}*${addr.veRhoR}))*LN(MAX(1.0001,(IF(${addr.reproFlag}="YES",(1/MAX(0.00001,${addr.veAlpha}))-20,${addr.veK0})+${addr.veTm})/(IF(${addr.reproFlag}="YES",(1/MAX(0.00001,${addr.veAlpha}))-20,${addr.veK0})+${addr.veTa}))))),"N/A")`,
    result: veRes ? veRes.A_req_mm2 : "N/A",
    unit: "mm²",
    numFmt: "0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatConductorSizingSi",
  });
  addFormulaRow({
    key: "veDiaCalc",
    section: "Step 2C",
    label: "Value Engineering Required Diameter",
    symbol: "d_calc,VE",
    formula: `IF(${addr.veEnabled}="YES",SQRT((4*${addr.veAreaReq})/PI()),"N/A")`,
    result: veRes ? veRes.d_calc_mm : "N/A",
    unit: "mm",
    numFmt: "0.00",
  });

  // ==================== SECTION 5: STEP 3 SURFACE DERATING & TOLERABLE LIMITS ====================
  addSectionBanner("SECTION 5 — STEP 3: SURFACE REFLECTION FACTOR & TOLERABLE TOUCH/STEP POTENTIALS");

  const surfLabelRange = `'Reference Tables'!$B$${REF_SURF_START}:$B$${REF_SURF_END}`;
  addFormulaRow({
    key: "rho_s_cat",
    section: "Step 3 Lookup",
    label: "Catalog Wet Design Surface Resistivity",
    symbol: "ρ_s,cat",
    formula: `INDEX('Reference Tables'!$E$${REF_SURF_START}:$E$${REF_SURF_END},MATCH(${addr.surfPreset},${surfLabelRange},0))`,
    result: (SURFACE_MATERIAL_DB[inputs.surfaceMaterialKey ?? "CUSTOM"]?.key ?? "CUSTOM") === "CUSTOM"
      ? 0
      : SURFACE_MATERIAL_DB[inputs.surfaceMaterialKey ?? "CUSTOM"].wetDesign_ohm_m,
    unit: "Ω·m",
    numFmt: "#,##0.0",
    refNote: "EARTHMAT_REGISTRY.earthmatSurfaceTable7",
  });
  addFormulaRow({
    key: "rho_s_eff",
    section: "Step 3A",
    label: "Effective Surface Resistivity Applied",
    symbol: "ρ_s,eff",
    formula: `IF(${addr.Hs}<=0,${addr.rho},IF(${addr.rhoSOvr}>0,${addr.rhoSOvr},IF(${addr.rho_s_cat}>0,${addr.rho_s_cat},${addr.rho})))`,
    result: step3.effectiveRhoS_ohm_m,
    unit: "Ω·m",
    numFmt: "#,##0.0",
    refNote: "EARTHMAT_REGISTRY.earthmatSurfaceTable7",
  });
  addFormulaRow({
    key: "reflK",
    section: "Step 3A",
    label: "Soil-to-Surface Reflection Factor",
    symbol: "K",
    formula: `(${addr.rho}-${addr.rho_s_eff})/MAX(1,${addr.rho}+${addr.rho_s_eff})`,
    result: step3.reflectionK,
    unit: "-",
    numFmt: "0.0000",
    refNote: "EARTHMAT_REGISTRY.earthmatReflectionCs",
  });
  addFormulaRow({
    key: "Cs",
    section: "Step 3A",
    label: "Surface Layer Derating Factor",
    symbol: "C_s",
    formula: `IF(AND(${addr.Hs}>0,${addr.rho_s_eff}>0,${addr.rho_s_eff}<>${addr.rho}),IF(${addr.roundCsKs}="YES",ROUND(1-(0.09*(1-${addr.rho}/${addr.rho_s_eff}))/(2*${addr.Hs}+0.09),3),1-(0.09*(1-${addr.rho}/${addr.rho_s_eff}))/(2*${addr.Hs}+0.09)),1)`,
    result: step3.Cs,
    unit: "-",
    numFmt: "0.0000",
    refNote: "EARTHMAT_REGISTRY.earthmatReflectionCs",
  });
  addFormulaRow({
    key: "Etouch50",
    section: "Step 3B",
    label: "Tolerable Touch Voltage (50 kg Criteria)",
    symbol: "E_touch50",
    formula: `(1000+1.5*${addr.Cs}*${addr.rho_s_eff})*(0.116/SQRT(${addr.ts}))`,
    result: step3.Etouch50,
    unit: "V",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatTolerableStepTouch",
  });
  addFormulaRow({
    key: "Estep50",
    section: "Step 3B",
    label: "Tolerable Step Voltage (50 kg Criteria)",
    symbol: "E_step50",
    formula: `(1000+6*${addr.Cs}*${addr.rho_s_eff})*(0.116/SQRT(${addr.ts}))`,
    result: step3.Estep50,
    unit: "V",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatTolerableStepTouch",
  });
  addFormulaRow({
    key: "Etouch70",
    section: "Step 3B",
    label: "Tolerable Touch Voltage (70 kg Criteria)",
    symbol: "E_touch70",
    formula: `(1000+1.5*${addr.Cs}*${addr.rho_s_eff})*(0.157/SQRT(${addr.ts}))`,
    result: step3.Etouch70,
    unit: "V",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatTolerableStepTouch",
  });
  addFormulaRow({
    key: "Estep70",
    section: "Step 3B",
    label: "Tolerable Step Voltage (70 kg Criteria)",
    symbol: "E_step70",
    formula: `(1000+6*${addr.Cs}*${addr.rho_s_eff})*(0.157/SQRT(${addr.ts}))`,
    result: step3.Estep70,
    unit: "V",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatTolerableStepTouch",
  });

  // ==================== SECTION 6: STEP 4 GRID LAYOUT & STEP 5 SVERAK RG ====================
  addSectionBanner("SECTION 6 — STEP 4 & STEP 5: GRID GEOMETRY & SVERAK GROUND RESISTANCE");

  addFormulaRow({ key: "nA", section: "Step 4", label: "Parallel Conductors Along Y", symbol: "n_A", formula: `ROUND(${addr.L}/${addr.D},0)+1`, result: step4.nA, unit: "Nos", numFmt: "0" });
  addFormulaRow({ key: "nB", section: "Step 4", label: "Parallel Conductors Along X", symbol: "n_B", formula: `ROUND(${addr.B}/${addr.D},0)+1`, result: step4.nB, unit: "Nos", numFmt: "0" });
  addFormulaRow({ key: "Lc", section: "Step 4", label: "Total Horizontal Grid Conductor Length", symbol: "L_c", formula: `IF(${addr.LcOvr}>0,${addr.LcOvr},${addr.nA}*${addr.B}+${addr.nB}*${addr.L})`, result: step4.Lc, unit: "m", numFmt: "#,##0.0" });
  addFormulaRow({ key: "LR", section: "Step 4", label: "Total Ground Rod Length", symbol: "L_R", formula: `MAX(0,${addr.Neb})*MAX(0,${addr.Leb})`, result: step4.LR, unit: "m", numFmt: "#,##0.0" });
  addFormulaRow({ key: "LT", section: "Step 4", label: "Total Buried Conductor + Rod Length", symbol: "L_T", formula: `MAX(1,${addr.Lc}+${addr.LR})`, result: step4.LT, unit: "m", numFmt: "#,##0.0" });
  addFormulaRow({ key: "Lp", section: "Step 4", label: "Grid Perimeter Length", symbol: "L_p", formula: `2*(${addr.L}+${addr.B})`, result: step4.Lp, unit: "m", numFmt: "#,##0.0" });
  addFormulaRow({ key: "A_area", section: "Step 4", label: "Enclosed Grid Area", symbol: "A", formula: `IF(${addr.areaOvr}>0,MIN(${addr.L}*${addr.B},${addr.areaOvr}),${addr.L}*${addr.B})`, result: step4.A_area, unit: "m²", numFmt: "#,##0.0" });
  addFormulaRow({ key: "diag", section: "Step 4", label: "Bounding Rectangle Diagonal", symbol: "diag", formula: `SQRT(${addr.L}^2+${addr.B}^2)`, result: Math.hypot(sanL, sanB), unit: "m", numFmt: "0.00" });
  addFormulaRow({ key: "Dm", section: "Step 4", label: "Max Distance Between Any Two Points", symbol: "D_m", formula: `IF(${addr.DmOvr}>0,${addr.DmOvr},${addr.diag})`, result: step4.Dm, unit: "m", numFmt: "0.00" });
  addFormulaRow({ key: "recRods", section: "Step 4", label: "Recommended Perimeter Rod Count", symbol: "N_rec", formula: `ROUNDUP(${addr.Lp}/${addr.D},0)`, result: step4.recommendedPerimeterRods, unit: "Nos", numFmt: "0" });

  addFormulaRow({
    key: "Rg_theo",
    section: "Step 5",
    label: "Sverak Theoretical Grid Resistance",
    symbol: "R_g,theo",
    formula: `${addr.rho}*((1/MAX(1,${addr.LT}))+((1+1/(1+${addr.h}*SQRT(20/${addr.A_area})))/SQRT(20*${addr.A_area})))`,
    result: step5.Rg_theoretical,
    unit: "Ω",
    numFmt: "0.0000",
    refNote: "EARTHMAT_REGISTRY.earthmatSverakRg",
  });
  addFormulaRow({
    key: "Rg",
    section: "Step 5",
    label: "Active Substation Earth Grid Resistance",
    symbol: "R_g",
    formula: `IF(${addr.rgOvr}>0,${addr.rgOvr},${addr.Rg_theo})`,
    result: step5.Rg,
    unit: "Ω",
    numFmt: "0.0000",
    refNote: inputs.reproductionMode && inputs.overrideRg !== undefined ? "EARTHMAT_REGISTRY.earthmatExcelReproQuirks" : "EARTHMAT_REGISTRY.earthmatSverakRg",
  });

  // ==================== SECTION 7: STEP 6 & STEP 7 DECREMENT, IG & GPR ====================
  addSectionBanner("SECTION 7 — STEP 6 & STEP 7: DECREMENT FACTOR (Df), MAXIMUM GRID CURRENT (IG) & GPR");

  addFormulaRow({ key: "tau_s", section: "Step 6", label: "DC Subtransient Time Constant", symbol: "τ", formula: `${addr.XR_eff}/(2*PI()*${addr.freq})`, result: step6.tau_s, unit: "s", numFmt: "0.0000" });
  addFormulaRow({
    key: "Df",
    section: "Step 6",
    label: "DC Offset Decrement Factor",
    symbol: "D_f",
    formula: `IF(${addr.dfOvr}>0,${addr.dfOvr},IF(OR(${addr.tf}<=0,${addr.XR_eff}<=0,${addr.freq}<=0),1,SQRT(1+(${addr.tau_s}/${addr.tf})*(1-EXP((IF(${addr.useExactTwoTfFormula}="YES",-2,-1)*${addr.tf})/${addr.tau_s})))))`,
    result: step6.Df,
    unit: "-",
    numFmt: "0.0000",
    refNote: step6.dfFormulaUsed === "LEGACY_1TF" ? "EARTHMAT_REGISTRY.earthmatDecrementLegacy" : "EARTHMAT_REGISTRY.earthmatDecrementFactor",
  });
  addFormulaRow({ key: "Ig", section: "Step 6", label: "Symmetrical Grid Return Current", symbol: "I_g", formula: `MAX(0,${addr.Sf})*${addr.Ibase_eff_A}`, result: step6.Ig, unit: "A", numFmt: "#,##0.0" });
  addFormulaRow({
    key: "IG",
    section: "Step 6",
    label: "Maximum Grid Current",
    symbol: "I_G",
    formula: `MAX(0,${addr.Cp})*${addr.Df}*${addr.Ig}`,
    result: step6.IG,
    unit: "A",
    numFmt: "#,##0.0",
    refNote: "EARTHMAT_REGISTRY.earthmatMaxGridCurrent",
  });
  addFormulaRow({
    key: "GPR",
    section: "Step 7",
    label: "Ground Potential Rise",
    symbol: "GPR",
    formula: `${addr.IG}*${addr.Rg}`,
    result: step7.GPR,
    unit: "V",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatMaxGridCurrent",
  });
  const activeGprBelow = activeWeight === 50 ? step7.isGprBelowEtouch50 : step7.isGprBelowEtouch70;
  addFormulaRow({
    key: "gprScreen",
    section: "Step 7",
    label: "GPR vs Active Touch Limit Screening",
    symbol: "GPR_Chk",
    formula: `IF(${addr.GPR}<IF(${addr.bodyWeight}=50,${addr.Etouch50},${addr.Etouch70}),"SAFE (< Etouch)","CAUTION (>= Etouch)")`,
    result: activeGprBelow ? "SAFE (< Etouch)" : "CAUTION (>= Etouch)",
    unit: "-",
    highlightTone: activeGprBelow ? "pass" : "warn",
  });

  // ==================== SECTION 8: STEP 8 MESH & STEP POTENTIALS ====================
  addSectionBanner("SECTION 8 — STEP 8: GEOMETRIC WEIGHTING FACTORS, MESH (Em) & STEP (Es) POTENTIALS");

  const rawN_calc = step8.na * step8.nb * step8.nc * step8.nd;
  addFormulaRow({ key: "na", section: "Step 8A", label: "Geometric Factor n_a", symbol: "n_a", formula: `(2*${addr.Lc})/${addr.Lp}`, result: step8.na, unit: "-", numFmt: "0.0000" });
  addFormulaRow({ key: "nb", section: "Step 8A", label: "Aspect Ratio Factor n_b", symbol: "n_b", formula: `SQRT(${addr.Lp}/(4*SQRT(${addr.A_area})))`, result: step8.nb, unit: "-", numFmt: "0.0000" });
  addFormulaRow({
    key: "nc",
    section: "Step 8A",
    label: "Shape Cutout Factor n_c",
    symbol: "n_c",
    formula: `IF(ABS(((${addr.L}*${addr.B})/${addr.A_area})-1)<0.000001,1,POWER((${addr.L}*${addr.B})/${addr.A_area},(0.7*${addr.A_area})/(${addr.L}*${addr.B})))`,
    result: step8.nc,
    unit: "-",
    numFmt: "0.0000",
  });
  addFormulaRow({ key: "nd", section: "Step 8A", label: "Diagonal Aspect Factor n_d", symbol: "n_d", formula: `${addr.Dm}/${addr.diag}`, result: step8.nd, unit: "-", numFmt: "0.0000" });
  addFormulaRow({ key: "rawN", section: "Step 8A", label: "Unclamped Effective Parallel Conductors", symbol: "n_raw", formula: `${addr.na}*${addr.nb}*${addr.nc}*${addr.nd}`, result: rawN_calc, unit: "-", numFmt: "0.0000" });
  addFormulaRow({ key: "n", section: "Step 8A", label: "Effective Conductor Count (Clamped >= 1)", symbol: "n", formula: `MAX(1,${addr.rawN})`, result: step8.n, unit: "-", numFmt: "0.0000" });
  addFormulaRow({ key: "Ki", section: "Step 8A", label: "Irregularity Current Correction Factor", symbol: "K_i", formula: `0.644+0.148*${addr.n}`, result: step8.Ki, unit: "-", numFmt: "0.0000" });
  addFormulaRow({ key: "Kh", section: "Step 8A", label: "Depth Weighting Factor", symbol: "K_h", formula: `SQRT(1+${addr.h})`, result: step8.Kh, unit: "-", numFmt: "0.0000" });
  addFormulaRow({ key: "d_m", section: "Step 8A", label: "Active Conductor Diameter in Meters", symbol: "d_m", formula: `MAX(0.001,IF(${addr.dOvr}>0,${addr.dOvr},${addr.d_sel_mm}/1000))`, result: step8.d_m, unit: "m", numFmt: "0.00000" });
  addFormulaRow({
    key: "Kii",
    section: "Step 8A",
    label: "Perimeter Rod Weighting Factor",
    symbol: "K_ii",
    formula: `IF(${addr.kiiOvr}>0,${addr.kiiOvr},IF(${addr.kiiMode}="IEEE80_2000",IF(${addr.LR}>0,1,1/POWER(2*${addr.n},2/${addr.n})),IF(${addr.kiiMode}="REPRO",1/POWER(2*${addr.n},2/${addr.n}),IF(${addr.LR}>0,1/POWER(2*${addr.n},2/${addr.n}),1))))`,
    result: step8.Kii,
    unit: "-",
    numFmt: "0.0000",
  });
  addFormulaRow({
    key: "Km",
    section: "Step 8A",
    label: "Geometric Mesh Voltage Factor",
    symbol: "K_m",
    formula: `IF(${addr.kmActOvr}>0,${addr.kmActOvr},MAX(0.005,(1/(2*PI()))*(LN(MAX(0.001,(${addr.D}^2)/(16*${addr.h}*${addr.d_m})+((${addr.D}+2*${addr.h})^2)/(8*${addr.D}*${addr.d_m})-${addr.h}/(4*${addr.d_m})))+(${addr.Kii}/${addr.Kh})*LN(MAX(0.0001,8/(PI()*(2*${addr.n}-1)))))))`,
    result: step8.Km,
    unit: "-",
    numFmt: "0.000000",
    refNote: "EARTHMAT_REGISTRY.earthmatGeometricFactors",
  });
  addFormulaRow({
    key: "Ks",
    section: "Step 8A",
    label: "Geometric Step Voltage Factor",
    symbol: "K_s",
    formula: `IF(${addr.ksOvr}>0,${addr.ksOvr},IF(${addr.roundCsKs}="YES",ROUND(MAX(0.001,(1/PI())*(1/(2*${addr.h})+1/(${addr.D}+${addr.h})+(1/${addr.D})*MAX(0,1-POWER(0.5,MAX(2,${addr.n})-2)))),3),MAX(0.001,(1/PI())*(1/(2*${addr.h})+1/(${addr.D}+${addr.h})+(1/${addr.D})*MAX(0,1-POWER(0.5,MAX(2,${addr.n})-2))))))`,
    result: step8.Ks,
    unit: "-",
    numFmt: "0.000000",
    refNote: "EARTHMAT_REGISTRY.earthmatStepVoltageEs",
  });
  addFormulaRow({
    key: "Lm",
    section: "Step 8B",
    label: "Effective Buried Length for Mesh Voltage",
    symbol: "L_M",
    formula: `${addr.Lc}+(1.55+1.22*(MAX(0,${addr.Leb})/${addr.diag}))*${addr.LR}`,
    result: step8.Lm,
    unit: "m",
    numFmt: "#,##0.00",
  });
  addFormulaRow({
    key: "Ls",
    section: "Step 8C",
    label: "Effective Buried Length for Step Voltage",
    symbol: "L_S",
    formula: `0.75*${addr.Lc}+0.85*${addr.LR}`,
    result: step8.Ls,
    unit: "m",
    numFmt: "#,##0.00",
  });
  addFormulaRow({
    key: "Em",
    section: "Step 8B",
    label: "Attainable Mesh Touch Voltage",
    symbol: "E_m",
    formula: `(${addr.rho}*${addr.Km}*${addr.Ki}*${addr.IG})/${addr.Lm}`,
    result: step8.Em,
    unit: "V",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatGeometricFactors",
    highlightTone: verdict.hasFatalErrors ? "fail" : (activeWeight === 50 ? verdict.touchSafe50 : verdict.touchSafe70) ? "pass" : "fail",
  });
  addFormulaRow({
    key: "Es",
    section: "Step 8C",
    label: "Attainable Step Voltage",
    symbol: "E_s",
    formula: `(${addr.rho}*${addr.Ks}*${addr.Ki}*${addr.IG})/${addr.Ls}`,
    result: step8.Es,
    unit: "V",
    numFmt: "#,##0.00",
    refNote: "EARTHMAT_REGISTRY.earthmatStepVoltageEs",
    highlightTone: verdict.hasFatalErrors ? "fail" : (activeWeight === 50 ? verdict.stepSafe50 : verdict.stepSafe70) ? "pass" : "fail",
  });

  // ==================== SECTION 9: SAFETY COMPLIANCE SUMMARY (50 kg & 70 kg) ====================
  addSectionBanner("SECTION 9 — SAFETY COMPLIANCE SUMMARY (50 kg & 70 kg CRITERIA + FATAL DOMAIN GUARD)");

  const fatalCondFormula = `OR(${addr.L_in}<=0,${addr.B_in}<=0,${addr.D_in}<=0,${addr.h_in}<=0,${addr.rho_in}<=0,${addr.tc_in}<=0,${addr.ts_in}<=0,${addr.tf_in}<=0,${addr.rawN}<2)`;
  addFormulaRow({
    key: "fatalGuard",
    section: "Guard",
    label: "FATAL Domain & Mesh Density Check",
    symbol: "FATAL_Chk",
    formula: `IF(${fatalCondFormula},"FATAL","OK")`,
    result: verdict.hasFatalErrors ? "FATAL" : "OK",
    unit: "-",
    highlightTone: verdict.hasFatalErrors ? "fail" : "pass",
  });

  addFormulaRow({
    key: "touchMargin50",
    section: "Compliance",
    label: "Touch Margin (50 kg Criterion)",
    symbol: "ΔE_t50",
    formula: `${addr.Etouch50}-${addr.Em}`,
    result: verdict.touchMargin50,
    unit: "V",
    numFmt: "+#,##0.00;-#,##0.00;0.00",
  });
  addFormulaRow({
    key: "stepMargin50",
    section: "Compliance",
    label: "Step Margin (50 kg Criterion)",
    symbol: "ΔE_s50",
    formula: `${addr.Estep50}-${addr.Es}`,
    result: verdict.stepMargin50,
    unit: "V",
    numFmt: "+#,##0.00;-#,##0.00;0.00",
  });
  addFormulaRow({
    key: "touchMargin70",
    section: "Compliance",
    label: "Touch Margin (70 kg Criterion)",
    symbol: "ΔE_t70",
    formula: `${addr.Etouch70}-${addr.Em}`,
    result: verdict.touchMargin70,
    unit: "V",
    numFmt: "+#,##0.00;-#,##0.00;0.00",
  });
  addFormulaRow({
    key: "stepMargin70",
    section: "Compliance",
    label: "Step Margin (70 kg Criterion)",
    symbol: "ΔE_s70",
    formula: `${addr.Estep70}-${addr.Es}`,
    result: verdict.stepMargin70,
    unit: "V",
    numFmt: "+#,##0.00;-#,##0.00;0.00",
  });
  addFormulaRow({
    key: "status50",
    section: "Verdict 50kg",
    label: "50 kg Overall Verdict",
    symbol: "Status_50",
    formula: `IF(${addr.fatalGuard}="FATAL","INVALID",IF(AND(${addr.condSafe}="PASS",${addr.Em}<=${addr.Etouch50},${addr.Es}<=${addr.Estep50}),"SAFE","NOT_SAFE"))`,
    result: verdict.hasFatalErrors ? "INVALID" : verdict.overallSafe50 ? "SAFE" : "NOT_SAFE",
    unit: "-",
    highlightTone: verdict.hasFatalErrors || !verdict.overallSafe50 ? "fail" : "pass",
  });
  addFormulaRow({
    key: "status70",
    section: "Verdict 70kg",
    label: "70 kg Overall Verdict",
    symbol: "Status_70",
    formula: `IF(${addr.fatalGuard}="FATAL","INVALID",IF(AND(${addr.condSafe}="PASS",${addr.Em}<=${addr.Etouch70},${addr.Es}<=${addr.Estep70}),"SAFE","NOT_SAFE"))`,
    result: verdict.hasFatalErrors ? "INVALID" : verdict.overallSafe70 ? "SAFE" : "NOT_SAFE",
    unit: "-",
    highlightTone: verdict.hasFatalErrors || !verdict.overallSafe70 ? "fail" : "pass",
  });
  addFormulaRow({
    key: "summaryStatus",
    section: "OVERALL",
    label: "Governing Verdict (Driven by Active Body Weight)",
    symbol: "VERDICT",
    formula: `IF(${addr.bodyWeight}=50,${addr.status50},${addr.status70})`,
    result: verdict.summaryStatus,
    unit: "-",
    highlightTone: verdict.summaryStatus === "SAFE" ? "pass" : "fail",
    refNote: `Active Weight = ${activeWeight} kg`,
  });

  // ==================== SECTION 10: WITHOUT vs WITH GROUND RODS COMPARISON ====================
  addSectionBanner("SECTION 10 — SIDE-BY-SIDE GROUND ROD COMPARISON (GRID ONLY vs WITH PERIMETER RODS)");

  addFormulaRow({ key: "noRod_Rg", section: "No Rods", label: "Without Rods — Grid Resistance Rg", symbol: "R_g,noRod", formula: `IF(AND(${addr.LR}=0,${addr.rgOvr}>0),${addr.rgOvr},${addr.rho}*((1/MAX(1,${addr.Lc}))+((1+1/(1+${addr.h}*SQRT(20/${addr.A_area})))/SQRT(20*${addr.A_area}))))`, result: rodComparison.withoutRods.Rg_ohm, unit: "Ω", numFmt: "0.0000" });
  addFormulaRow({
    key: "noRod_Kii",
    section: "No Rods",
    label: "Without Rods — Weighting K_ii",
    symbol: "K_ii,noRod",
    formula: `IF(AND(${addr.LR}=0,${addr.kiiOvr}>0),${addr.kiiOvr},IF(${addr.kiiMode}="IEEE80_2000",1/POWER(2*${addr.n},2/${addr.n}),IF(${addr.kiiMode}="REPRO",1/POWER(2*${addr.n},2/${addr.n}),1)))`,
    result: rodComparison.withoutRods.Kii,
    unit: "-",
    numFmt: "0.0000",
  });
  addFormulaRow({
    key: "noRod_Km",
    section: "No Rods",
    label: "Without Rods — Mesh Factor K_m",
    symbol: "K_m,noRod",
    formula: `IF(${addr.kmNoRodOvr}>0,${addr.kmNoRodOvr},MAX(0.005,(1/(2*PI()))*(LN(MAX(0.001,(${addr.D}^2)/(16*${addr.h}*${addr.d_m})+((${addr.D}+2*${addr.h})^2)/(8*${addr.D}*${addr.d_m})-${addr.h}/(4*${addr.d_m})))+(${addr.noRod_Kii}/${addr.Kh})*LN(MAX(0.0001,8/(PI()*(2*${addr.n}-1)))))))`,
    result: rodComparison.withoutRods.Km,
    unit: "-",
    numFmt: "0.000000",
  });
  addFormulaRow({
    key: "noRod_Em",
    section: "No Rods",
    label: "Without Rods — Mesh Voltage Em",
    symbol: "E_m,noRod",
    formula: `(${addr.rho}*${addr.noRod_Km}*${addr.Ki}*${addr.IG})/MAX(1,${addr.Lc})`,
    result: rodComparison.withoutRods.Em_V,
    unit: "V",
    numFmt: "#,##0.00",
  });
  addFormulaRow({
    key: "noRod_Es",
    section: "No Rods",
    label: "Without Rods — Step Voltage Es",
    symbol: "E_s,noRod",
    formula: `(${addr.rho}*${addr.Ks}*${addr.Ki}*${addr.IG})/MAX(1,0.75*${addr.Lc})`,
    result: rodComparison.withoutRods.Es_V,
    unit: "V",
    numFmt: "#,##0.00",
  });

  addFormulaRow({
    key: "compRodCount",
    section: "With Rods",
    label: "Comparison Scenario Rod Count",
    symbol: "N_comp",
    formula: `IF(${addr.LR}>0,MAX(1,${addr.Neb}),${addr.recRods})`,
    result: inputs.Neb > 0 && inputs.Leb > 0 ? Math.max(1, inputs.Neb) : step4.recommendedPerimeterRods,
    unit: "Nos",
    numFmt: "0",
  });
  addFormulaRow({
    key: "compRodLen",
    section: "With Rods",
    label: "Comparison Individual Rod Length",
    symbol: "L_eb,comp",
    formula: `IF(${addr.LR}>0,MAX(0.5,${addr.Leb}),3)`,
    result: inputs.Neb > 0 && inputs.Leb > 0 ? Math.max(0.5, inputs.Leb) : 3.0,
    unit: "m",
    numFmt: "0.00",
  });
  addFormulaRow({
    key: "compLR",
    section: "With Rods",
    label: "Comparison Total Rod Length",
    symbol: "L_R,comp",
    formula: `${addr.compRodCount}*${addr.compRodLen}`,
    result: rodComparison.withRods.LT_m - step4.Lc,
    unit: "m",
    numFmt: "#,##0.0",
  });
  addFormulaRow({
    key: "withRod_Rg",
    section: "With Rods",
    label: "With Rods — Grid Resistance Rg",
    symbol: "R_g,rod",
    formula: `IF(AND(${addr.LR}>0,${addr.rgOvr}>0),${addr.rgOvr},${addr.rho}*((1/MAX(1,${addr.Lc}+${addr.compLR}))+((1+1/(1+${addr.h}*SQRT(20/${addr.A_area})))/SQRT(20*${addr.A_area}))))`,
    result: rodComparison.withRods.Rg_ohm,
    unit: "Ω",
    numFmt: "0.0000",
  });
  addFormulaRow({
    key: "withRod_Kii",
    section: "With Rods",
    label: "With Rods — Weighting K_ii",
    symbol: "K_ii,rod",
    formula: `IF(AND(${addr.LR}>0,${addr.kiiOvr}>0),${addr.kiiOvr},IF(${addr.kiiMode}="IEEE80_2000",1,IF(${addr.kiiMode}="REPRO",1/POWER(2*${addr.n},2/${addr.n}),1/POWER(2*${addr.n},2/${addr.n}))))`,
    result: rodComparison.withRods.Kii,
    unit: "-",
    numFmt: "0.0000",
  });
  addFormulaRow({
    key: "withRod_Km",
    section: "With Rods",
    label: "With Rods — Mesh Factor K_m",
    symbol: "K_m,rod",
    formula: `IF(${addr.kmWithRodOvr}>0,${addr.kmWithRodOvr},MAX(0.005,(1/(2*PI()))*(LN(MAX(0.001,(${addr.D}^2)/(16*${addr.h}*${addr.d_m})+((${addr.D}+2*${addr.h})^2)/(8*${addr.D}*${addr.d_m})-${addr.h}/(4*${addr.d_m})))+(${addr.withRod_Kii}/${addr.Kh})*LN(MAX(0.0001,8/(PI()*(2*${addr.n}-1)))))))`,
    result: rodComparison.withRods.Km,
    unit: "-",
    numFmt: "0.000000",
  });
  addFormulaRow({
    key: "withRod_Em",
    section: "With Rods",
    label: "With Rods — Mesh Voltage Em",
    symbol: "E_m,rod",
    formula: `(${addr.rho}*${addr.withRod_Km}*${addr.Ki}*${addr.IG})/MAX(1,${addr.Lc}+(1.55+1.22*(MAX(0,${addr.compRodLen})/${addr.diag}))*${addr.compLR})`,
    result: rodComparison.withRods.Em_V,
    unit: "V",
    numFmt: "#,##0.00",
  });
  addFormulaRow({
    key: "withRod_Es",
    section: "With Rods",
    label: "With Rods — Step Voltage Es",
    symbol: "E_s,rod",
    formula: `(${addr.rho}*${addr.Ks}*${addr.Ki}*${addr.IG})/MAX(1,0.75*${addr.Lc}+0.85*${addr.compLR})`,
    result: rodComparison.withRods.Es_V,
    unit: "V",
    numFmt: "#,##0.00",
  });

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

  return addr;
}

async function buildNotesSheet(
  wb: ExcelJS.Workbook,
  results: EarthmatResult,
  options: EarthmatExcelExportOptions
): Promise<void> {
  const ws = wb.addWorksheet("Notes", {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  ws.columns = [
    { width: 22 },
    { width: 38 },
    { width: 16 },
    { width: 18 },
    { width: 12 },
    { width: 24 },
    { width: 42 },
  ];

  ws.mergeCells("A1:G1");
  const r1 = ws.getCell("A1");
  r1.value = "GRIDINTEL — ENGINEERING DISCLAIMER, SOLVER NOTES & VERIFICATION AUDIT";
  r1.font = { name: FONT_FAMILY, size: 13, bold: true, color: { argb: "FFFFFFFF" } };
  r1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.headerFill } };
  r1.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 26;

  ws.mergeCells("A2:G2");
  const r2 = ws.getCell("A2");
  r2.value =
    "DRAFT ENGINEERING CALCULATION WORKBOOK — INTERNAL REFERENCE IDs ONLY. Verify field soil measurements, joint thermal limits, and fault split factors prior to construction release.";
  r2.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: COLORS.failFont } };
  r2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.failFill } };
  r2.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 22;

  ws.mergeCells("A3:G3");
  const modeStr = results.inputs.reproductionMode
    ? "Workbook Reproduction Mode"
    : results.inputs.standardMode === "ieee80_2000"
    ? "Rigorous Physics Mode"
    : "Legacy Compatibility Mode";
  ws.getCell("A3").value = `Project: ${options.projectName || `${results.inputs.Vs} kV Substation Earthing Study`}  |  Solver Mode: ${modeStr}  |  Worst-Case Tag: ${results.worstCaseVerification}  |  Active Body Weight: ${results.verdict.bodyWeight} kg`;
  ws.getCell("A3").font = { name: FONT_FAMILY, size: 10, bold: true };
  ws.getCell("A3").fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.subHeaderFill } };
  ws.getRow(3).height = 20;

  let rowCursor = 5;

  // Usage Notes
  ws.mergeCells(`A${rowCursor}:G${rowCursor}`);
  ws.getCell(`A${rowCursor}`).value = "1. Workbook Protection & Formula Audit Instructions";
  ws.getCell(`A${rowCursor}`).font = { name: FONT_FAMILY, size: 11, bold: true };
  ws.getCell(`A${rowCursor}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.sectionFill } };
  rowCursor++;

  const usageNotes = [
    ["Editable Inputs", "Blue unlocked cells on 'Inputs & Calculations' can be edited freely (including Material, Surface, and Joint dropdowns)."],
    ["Protected Formulas", "Calculation cells use legacy-safe Excel formulas (SQRT, LN, EXP, INDEX/MATCH) and are worksheet-locked to prevent accidental edits."],
    ["Audit Baseline", "Column F preserves the GridIntel TypeScript solver output at export time; Column G computes |Live Formula - Engine Value at Export|."],
    ["Reference Policy", "All regulatory/method tags use Internal Reference Identifiers and VerificationTags (VERIFIED / ANALYTICAL_DERIVATION / APPROXIMATE / UNVERIFIED_CANDIDATE)."],
    ...(options.faultLinkStatus?.isLinked
      ? [
          [
            "Fault Analysis Link",
            options.faultLinkStatus.isStale
              ? "STALE — Upstream Fault Analysis changed since last sync (3I_0 & SLG loop X/R linked; S_f remains manual)."
              : "LINKED — Base fault current 3I_0 and SLG loop X/R synced from Fault Analysis (S_f, I_sc, I_F remain strictly manual).",
          ],
        ]
      : []),
  ];
  for (const [k, desc] of usageNotes) {
    const r = ws.getRow(rowCursor);
    r.getCell(1).value = k;
    r.getCell(1).font = { name: FONT_FAMILY, size: 10, bold: true };
    ws.mergeCells(`B${rowCursor}:G${rowCursor}`);
    r.getCell(2).value = desc;
    r.getCell(2).font = { name: FONT_FAMILY, size: 10 };
    for (let c = 1; c <= 7; c++) {
      r.getCell(c).border = THIN_BORDER;
      r.getCell(c).protection = { locked: true };
    }
    rowCursor++;
  }

  rowCursor++;
  ws.mergeCells(`A${rowCursor}:G${rowCursor}`);
  ws.getCell(`A${rowCursor}`).value = "2. Active Validation Issues, Warnings & Safety Verdict Notes";
  ws.getCell(`A${rowCursor}`).font = { name: FONT_FAMILY, size: 11, bold: true };
  ws.getCell(`A${rowCursor}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.sectionFill } };
  rowCursor++;

  const issueItems: Array<[string, string]> = [
    ...(options.faultLinkStatus?.isStale && options.faultLinkStatus.staleMessage
      ? ([["STALE LINK", options.faultLinkStatus.staleMessage]] as Array<[string, string]>)
      : []),
    ...(options.faultLinkStatus?.voltageMismatchNote
      ? ([["VOLTAGE NOTE", options.faultLinkStatus.voltageMismatchNote]] as Array<[string, string]>)
      : []),
    ...results.verdict.fatalErrors.map((e): [string, string] => ["FATAL ERROR", e]),
    ...results.verdict.warnings.map((w): [string, string] => ["WARNING", w]),
    ...results.verdict.reasons.map((rsn): [string, string] => ["FAIL REASON", rsn]),
  ];
  if (issueItems.length === 0) {
    issueItems.push(["CLEAR", "No active validation errors or design warnings at export."]);
  }
  for (const [sev, msg] of issueItems) {
    const r = ws.getRow(rowCursor);
    r.getCell(1).value = sev;
    r.getCell(1).font = {
      name: FONT_FAMILY,
      size: 10,
      bold: true,
      color: { argb: sev === "FATAL ERROR" || sev === "FAIL REASON" ? COLORS.failFont : sev === "WARNING" ? COLORS.warnFont : COLORS.passFont },
    };
    ws.mergeCells(`B${rowCursor}:G${rowCursor}`);
    r.getCell(2).value = msg;
    r.getCell(2).font = { name: FONT_FAMILY, size: 10 };
    for (let c = 1; c <= 7; c++) {
      r.getCell(c).border = THIN_BORDER;
      r.getCell(c).protection = { locked: true };
    }
    rowCursor++;
  }

  rowCursor++;
  ws.mergeCells(`A${rowCursor}:G${rowCursor}`);
  ws.getCell(`A${rowCursor}`).value = "3. Parameter Verification & Internal Reference Audit Trace";
  ws.getCell(`A${rowCursor}`).font = { name: FONT_FAMILY, size: 11, bold: true };
  ws.getCell(`A${rowCursor}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.sectionFill } };
  rowCursor++;

  const traceHeaders = [
    "Key",
    "Parameter",
    "Symbol",
    "Computed Value",
    "Unit",
    "Verification Tag",
    "Internal Reference ID",
  ];
  const thRow = ws.getRow(rowCursor);
  traceHeaders.forEach((h, idx) => {
    const c = thRow.getCell(idx + 1);
    c.value = h;
    c.font = { name: FONT_FAMILY, size: 10, bold: true };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.subHeaderFill } };
    c.border = THIN_BORDER;
    c.protection = { locked: true };
  });
  rowCursor++;

  for (const tr of results.traceRows) {
    const r = ws.getRow(rowCursor);
    const vals: Array<string | number> = [
      tr.key,
      tr.name,
      tr.symbol,
      tr.applicable && tr.value !== null ? tr.value : "N/A",
      tr.unit || "-",
      tr.verification,
      tr.clauseRef,
    ];
    vals.forEach((v, idx) => {
      const c = r.getCell(idx + 1);
      c.value = v;
      c.font = { name: FONT_FAMILY, size: 10 };
      c.border = THIN_BORDER;
      c.protection = { locked: true };
      if (idx === 3 && typeof v === "number") c.alignment = { horizontal: "right" };
    });
    rowCursor++;
  }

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

/**
 * Dynamically imports exceljs and constructs a multi-sheet Earthmat workbook
 * with live legacy-safe Excel formulas, cached engine results, unlocked input cells,
 * Reference Tables data-validation dropdowns, and internal-reference audit Notes.
 */
export async function buildEarthmatExcelWorkbook(
  results: EarthmatResult,
  options: EarthmatExcelExportOptions = {}
): Promise<ExcelJS.Workbook> {
  const ExcelJSModule = await import("exceljs");
  const WorkbookCtor =
    ExcelJSModule.Workbook ??
    (ExcelJSModule as unknown as { default?: { Workbook?: typeof ExcelJS.Workbook } }).default?.Workbook;

  if (!WorkbookCtor) {
    throw new Error("Unable to initialize ExcelJS Workbook constructor.");
  }

  const wb = new WorkbookCtor();
  wb.creator = "GridIntel Substation Engineering Suite";
  wb.created = new Date();
  wb.modified = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const activeDb =
    results.step2.materialTableUsed === "IEEE80_2000" ? IEEE80_MATERIAL_DB : MATERIAL_DB;

  // Build main calculation sheet first so Excel opens directly to it
  await buildMainCalculationSheet(wb, results, options);
  await buildReferenceTablesSheet(wb, activeDb, results.step2.materialTableUsed);
  await buildNotesSheet(wb, results, options);

  return wb;
}

export async function generateEarthmatExcelBuffer(
  results: EarthmatResult,
  options: EarthmatExcelExportOptions = {}
): Promise<Uint8Array> {
  const wb = await buildEarthmatExcelWorkbook(results, options);
  const rawBuffer = await wb.xlsx.writeBuffer();
  return rawBuffer instanceof Uint8Array ? rawBuffer : new Uint8Array(rawBuffer);
}

export async function downloadEarthmatExcel(
  results: EarthmatResult,
  options: EarthmatExcelExportOptions = {}
): Promise<void> {
  const bytes = await generateEarthmatExcelBuffer(results, options);
  const blobPart = new Uint8Array(bytes.byteLength);
  blobPart.set(bytes);
  const blob = new Blob([blobPart.buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const safeProj = (options.projectName || `earthmat_${Math.round(results.inputs.Vs)}kv`)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const dateTag = options.exportDateStr || new Date().toISOString().slice(0, 10);
  const anchor = document.createElement("a");
  anchor.setAttribute("href", url);
  anchor.setAttribute("download", `${safeProj || "earthmat"}_${dateTag}.xlsx`);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
