import type { SagTensionInputs, SagTensionResults } from "@/lib/sagTensionEngine";
import { SAG_TENSION_REGISTRY } from "@/lib/registries/sagTensionRegistry";
import {
  addStandardNotesSheet,
  createExcelWorkbook,
  createStandardMainSheet,
  EXCEL_FONT_FAMILY,
  EXCEL_THIN_BORDER,
  generateWorkbookUint8Array,
  protectWorksheet,
  styleTableHeaderRow,
  styleTitleBanner,
  triggerExcelDownload,
  type NotesTraceEntry,
  type StandardExcelExportOptions,
} from "./excelWorkbookUtils";
import type * as ExcelJS from "exceljs";

export type SagTensionExcelExportOptions = StandardExcelExportOptions;

export async function buildSagTensionExcelWorkbook(
  inputs: SagTensionInputs,
  results: SagTensionResults,
  options: SagTensionExcelExportOptions = {}
): Promise<ExcelJS.Workbook> {
  const wb = await createExcelWorkbook();
  const tr = results.trace;
  const effectiveWindPa =
    tr?.effectiveWindPressurePa ??
    (inputs.standard === "IS802"
      ? (tr?.pDesign ?? inputs.windPressure_Pa) * (tr?.conductorGustFactor ?? 1)
      : inputs.windPressure_Pa);

  const { ws, builder } = createStandardMainSheet(
    wb,
    "GRIDINTEL — OVERHEAD CONDUCTOR SAG-TENSION WORKBOOK",
    `Catenary Change-of-State & Weather Load Envelope (${inputs.conductorName} · Span ${inputs.span_m} m)`,
    {
      ...options,
      docNumber: options.docNumber || `GI-ST-${Math.round(inputs.span_m)}M-001`,
    }
  );

  builder.addSection("1. Conductor Properties, Span Geometry & Weather Inputs (Blue = Editable)");
  const rSpan = builder.addInput({ code: "ST-IN1", label: "Actual Span Length", symbol: "L_span", value: inputs.span_m, unit: "m", numFmt: "0.00" });
  const rRul = builder.addInput({ code: "ST-IN2", label: "Ruling Span (0 uses Actual Span)", symbol: "L_ruling", value: inputs.rulingSpan_m, unit: "m", numFmt: "0.00" });
  const rArea = builder.addInput({ code: "ST-IN3", label: "Conductor Cross-Section Area", symbol: "A_mm2", value: inputs.area_mm2, unit: "mm²", numFmt: "0.00" });
  const rDiam = builder.addInput({ code: "ST-IN4", label: "Overall Conductor Diameter", symbol: "d_mm", value: inputs.diameter_mm, unit: "mm", numFmt: "0.00" });
  const rWt = builder.addInput({ code: "ST-IN5", label: "Conductor Self-Weight Mass", symbol: "w_kg/m", value: inputs.weight_kg_m, unit: "kg/m", numFmt: "0.000" });
  const rUts = builder.addInput({ code: "ST-IN6", label: "Rated Ultimate Tensile Strength", symbol: "UTS", value: inputs.uts_kN, unit: "kN", numFmt: "0.00" });
  const rEinit = builder.addInput({ code: "ST-IN7", label: "Initial Elastic Modulus", symbol: "E_init", value: inputs.elasticModulus_N_mm2, unit: "N/mm²", numFmt: "0" });
  const rEfin = builder.addInput({ code: "ST-IN8", label: "Final Post-Creep Modulus", symbol: "E_final", value: inputs.finalModulus_N_mm2 > 0 ? inputs.finalModulus_N_mm2 : inputs.elasticModulus_N_mm2, unit: "N/mm²", numFmt: "0" });
  const rAlpha = builder.addInput({ code: "ST-IN9", label: "Thermal Linear Expansion Coeff.", symbol: "α", value: inputs.thermalExpCoeff, unit: "/°C", numFmt: "0.00E+00" });
  const rInitPct = builder.addInput({ code: "ST-IN10", label: "Everyday Initial Stringing Tension (% UTS)", symbol: "%UTS_init", value: inputs.initialTension_pctUTS, unit: "%", numFmt: "0.00" });
  const rSf = builder.addInput({ code: "ST-IN11", label: "Everyday UTS Safety Factor", symbol: "SF", value: inputs.safetyFactor, unit: "-", numFmt: "0.00" });
  const rEffWindPa = builder.addInput({ code: "ST-IN12", label: "Effective Conductor Wind Pressure", symbol: "P_eff", value: effectiveWindPa, unit: "Pa", numFmt: "0.00" });
  const rCd = builder.addInput({ code: "ST-IN13", label: "Conductor Wind Drag Coefficient", symbol: "C_dc", value: tr?.dragCoeffConductor ?? inputs.dragCoeff_conductor ?? inputs.dragCoeff, unit: "-", numFmt: "0.00" });
  const rHtwr = builder.addInput({ code: "ST-IN14", label: "Conductor Attachment Height", symbol: "H_twr", value: inputs.towerHeight_m, unit: "m", numFmt: "0.00" });
  const rInsLen = builder.addInput({ code: "ST-IN15", label: "Suspension Insulator Length", symbol: "L_ins", value: inputs.insulatorLength_m, unit: "m", numFmt: "0.00" });
  const rMinCl = builder.addInput({ code: "ST-IN16", label: "Required Minimum Ground Clearance", symbol: "CL_min", value: inputs.minGroundClearance_m, unit: "m", numFmt: "0.00" });

  builder.addSection("2. Unit Weight, Wind Load & Static Everyday Tension (Live Formulas)");
  const rL = builder.addFormula({ code: "ST-1", label: "Effective Ruling Span", symbol: "L_eff", formula: `IF(D${rRul}>0,D${rRul},D${rSpan})`, engineValue: results.rulingSpan_m, unit: "m", numFmt: "0.00" });
  const rWSelf = builder.addFormula({ code: "ST-2", label: "Conductor Self-Weight Force per Meter", symbol: "w_self", formula: `D${rWt}*9.807`, engineValue: tr?.wSelf_N_m ?? inputs.weight_kg_m * 9.807, unit: "N/m", numFmt: "0.000" });
  const rWWind = builder.addFormula({ code: "ST-3", label: "Bare Conductor Horizontal Wind Load", symbol: "w_wind", formula: `D${rCd}*D${rEffWindPa}*(D${rDiam}*0.001)`, engineValue: results.windForce_N_m, unit: "N/m", numFmt: "0.000" });
  builder.addFormula({ code: "ST-4", label: "Resultant Combined Unit Load (Self + Wind)", symbol: "w_comb", formula: `SQRT(D${rWSelf}*D${rWSelf}+D${rWWind}*D${rWWind})`, engineValue: results.totalCombinedLoad_N_m, unit: "N/m", numFmt: "0.000" });
  const rTrefN = builder.addFormula({ code: "ST-5", label: "Everyday Initial Tension (Newton)", symbol: "T_1", formula: `(D${rInitPct}/100)*D${rUts}*1000`, engineValue: results.staticTension_kN * 1000, unit: "N", numFmt: "0.0" });
  const rTrefKg = builder.addFormula({ code: "ST-6", label: "Static Everyday Tension (feeds SC Forces)", symbol: "F_st", formula: `D${rTrefN}/9.807`, engineValue: results.staticTension_kg, unit: "kgf", numFmt: "0.00" });
  const rMaxAllowKg = builder.addFormula({ code: "ST-7", label: "Allowable Tension Limit (UTS / SF)", symbol: "T_allow", formula: `(D${rUts}*1000/D${rSf})/9.807`, engineValue: (inputs.uts_kN * 1000) / inputs.safetyFactor / 9.807, unit: "kgf", numFmt: "0.0" });

  builder.addFormula({ code: "ST-8", label: "Reference Catenary Sag at Everyday Condition", symbol: "sag_ref", formula: `(D${rTrefN}/D${rWSelf})*(COSH((D${rWSelf}*D${rSpan})/(2*D${rTrefN}))-1)`, engineValue: (results.staticTension_kN * 1000 / (tr?.wSelf_N_m ?? inputs.weight_kg_m * 9.807)) * (Math.cosh(((tr?.wSelf_N_m ?? inputs.weight_kg_m * 9.807) * inputs.span_m) / (2 * results.staticTension_kN * 1000)) - 1), unit: "m", numFmt: "0.000" });

  builder.addSection("3. Governing Design Envelope & Broken-Wire Summary");
  builder.addStaticValue({ code: "ST-9a", label: `Maximum Design Vertical Sag (at ${results.maxSag_temp_C}°C)`, symbol: "Sag_max", value: results.maxSag_m, unit: "m", numFmt: "0.000" });
  const rClGov = builder.addStaticValue({
    code: "ST-9b",
    label: `Minimum Ground Clearance (at ${results.minClearance_temp_C}°C vs ${inputs.minGroundClearance_m} m)`,
    symbol: "CL_gov",
    value: results.minClearance_m,
    unit: "m",
    numFmt: "0.000",
    statusTone: results.clearance_check ? "PASS" : "FAIL",
  });
  builder.addFormula({
    code: "ST-9c",
    label: "Governing Ground Clearance Check",
    symbol: "CL_OK",
    formula: `IF(D${rClGov}>=D${rMinCl},"PASS","FAIL")`,
    engineValue: results.clearance_check ? "PASS" : "FAIL",
    unit: "-",
    isNumericDiff: false,
    statusTone: results.clearance_check ? "PASS" : "FAIL",
  });
  builder.addStaticValue({ code: "ST-10a", label: `Max Final Tension (${results.maxTension_temp_C}°C) vs Allowable`, symbol: "T_max,fin", value: results.maxTension_kg, unit: "kgf", numFmt: "0.00" });
  builder.addStaticValue({
    code: "ST-10b",
    label: `Max Initial Tension (${results.initial_maxTension_temp_C}°C)`,
    symbol: "T_max,init",
    value: results.initial_maxTension_kg,
    unit: "kgf",
    numFmt: "0.00",
    statusTone: results.uts_check ? "PASS" : "FAIL",
  });
  builder.addFormula({
    code: "ST-10c",
    label: "Initial Everyday Tension vs UTS/SF Safety Check",
    symbol: "Init_OK",
    formula: `IF(D${rTrefKg}<=D${rMaxAllowKg},"OK","EXCEEDS")`,
    engineValue: results.staticTension_kg <= (inputs.uts_kN * 1000) / inputs.safetyFactor / 9.807 ? "OK" : "EXCEEDS",
    unit: "-",
    isNumericDiff: false,
  });

  if (results.brokenWire) {
    const bwPct = builder.addInput({ code: "ST-BW1", label: `Broken-Wire Longitudinal Load Factor (${results.brokenWire.towerType})`, symbol: "LF_bw", value: results.brokenWire.loadFactorApplied_pct, unit: "%", numFmt: "0.0" });
    builder.addFormula({ code: "ST-BW2", label: "Broken-Wire Longitudinal Tower Load", symbol: "F_bw", formula: `D${rTrefKg}*(D${bwPct}/100)`, engineValue: results.brokenWire.longitudinalLoad_kg, unit: "kgf", numFmt: "0.0" });
  }

  void rArea;
  void rEinit;
  void rEfin;
  void rAlpha;
  void rHtwr;
  void rInsLen;
  void rL;

  await protectWorksheet(ws);

  // --- Sheet 2: Full Multi-Temperature Weather Matrix ---
  const mWs = wb.addWorksheet("Sag-Tension Matrix");
  mWs.columns = [
    { width: 10 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
  ];
  styleTitleBanner(mWs, "K", "GRIDINTEL — COMPLETE SAG-TENSION TEMPERATURE & WEATHER MATRIX", "As-Strung (Initial) vs Post-Creep (Final) Track States Across All Evaluated Cases");
  styleTableHeaderRow(
    mWs,
    4,
    ["Temp (°C)", "Condition", "T_init (kgf)", "Sag_init (m)", "CL_init (m)", "T_final (kgf)", "% UTS", "Sag_final (m)", "CL_final (m)", "Blowout (m)", "Clear OK"],
    1
  );
  results.sagTable.forEach((row, idx) => {
    const r = mWs.getRow(5 + idx);
    const vals: Array<string | number> = [
      row.temperature_C,
      row.condition,
      Number(row.initial_tension_kg.toFixed(2)),
      Number(row.initial_sag_m.toFixed(3)),
      Number(row.initial_clearance_m.toFixed(2)),
      Number(row.final_tension_kg.toFixed(2)),
      Number(row.tension_pctUTS.toFixed(1)),
      Number(row.final_sag_m.toFixed(3)),
      Number(row.final_clearance_m.toFixed(2)),
      Number(row.blowout_m.toFixed(2)),
      row.final_clearance_ok ? "OK" : "FAIL",
    ];
    vals.forEach((v, cIdx) => {
      const c = r.getCell(cIdx + 1);
      c.value = v;
      c.font = { name: EXCEL_FONT_FAMILY, size: 9.5, bold: cIdx === 7 || cIdx === 10 };
      c.border = EXCEL_THIN_BORDER;
      if (typeof v === "number") c.alignment = { horizontal: "right" };
    });
  });
  await protectWorksheet(mWs);

  const traceEntries: NotesTraceEntry[] = [
    { key: "st_standard", name: "Standard Meteorological Wind Basis", symbol: "Std", value: tr?.standard ?? (inputs.standard ?? "IS802"), unit: "-", verification: "UNVERIFIED_CANDIDATE", refId: SAG_TENSION_REGISTRY.standardFlag },
    { key: "st_vd", name: "Design Wind Speed", symbol: "V_d", value: tr?.vDesign ?? null, unit: "m/s", verification: "NOT_YET_ASSESSED", refId: SAG_TENSION_REGISTRY.designWindSpeed },
    { key: "st_pd", name: "Design Wind Pressure", symbol: "P_d", value: tr?.pDesign ?? inputs.windPressure_Pa, unit: "Pa", verification: "UNVERIFIED_CANDIDATE", refId: SAG_TENSION_REGISTRY.windPressureTable },
    { key: "st_w_wind", name: "Conductor Wind Load", symbol: "w_wind", value: results.windForce_N_m, unit: "N/m", verification: "NOT_YET_ASSESSED", refId: SAG_TENSION_REGISTRY.conductorWindLoad },
    { key: "st_f_ins", name: "Insulator Wind Force", symbol: "F_w,ins", value: tr?.fWindIns ?? null, unit: "N", verification: "NOT_YET_ASSESSED", refId: SAG_TENSION_REGISTRY.insulatorWindForce },
  ];

  await addStandardNotesSheet(wb, {
    moduleTitle: "Overhead Conductor Sag-Tension Profile",
    solverModeLabel: `Wind Basis: ${tr?.standard ?? (inputs.standard ?? "IS802")}`,
    worstCaseVerification: "UNVERIFIED_CANDIDATE",
    overallStatusLabel: results.clearance_check && results.uts_check ? "ALL CLEARANCE & UTS CHECKS PASS" : "CHECK CLEARANCE / UTS LIMITS",
    warnings: results.warnings,
    traceEntries,
  });

  return wb;
}

export async function generateSagTensionExcelBuffer(
  inputs: SagTensionInputs,
  results: SagTensionResults,
  options: SagTensionExcelExportOptions = {}
): Promise<Uint8Array> {
  const wb = await buildSagTensionExcelWorkbook(inputs, results, options);
  return generateWorkbookUint8Array(wb);
}

export async function downloadSagTensionExcel(
  inputs: SagTensionInputs,
  results: SagTensionResults,
  options: SagTensionExcelExportOptions = {}
): Promise<void> {
  const bytes = await generateSagTensionExcelBuffer(inputs, results, options);
  triggerExcelDownload(
    bytes,
    options.projectName || `sag_tension_${inputs.conductorName}`,
    options.exportDateStr
  );
}
