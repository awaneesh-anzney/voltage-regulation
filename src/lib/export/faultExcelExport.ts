import type { FaultInput, FaultResults } from "@/lib/faultSolver";
import { deriveWorstCaseVerification } from "@/lib/types/verification";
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

export type FaultExcelExportOptions = StandardExcelExportOptions;

export async function buildFaultExcelWorkbook(
  inputs: FaultInput,
  results: FaultResults,
  options: FaultExcelExportOptions = {}
): Promise<ExcelJS.Workbook> {
  const wb = await createExcelWorkbook();
  const { trace } = results;

  const { ws, builder } = createStandardMainSheet(
    wb,
    "GRIDINTEL — FAULT ANALYSIS SHORT-CIRCUIT WORKBOOK",
    `Symmetrical & Asymmetrical Fault Currents, Peak & Thermal Factors (${trace.voltageKv.toFixed(1)} kV)`,
    {
      ...options,
      docNumber: options.docNumber || `GI-FA-${Math.round(trace.voltageKv)}KV-001`,
    }
  );

  // --- Inputs ---
  builder.addSection("1. Source, Line, Transformer & Motor System Inputs (Blue = Editable)");
  const rVn = builder.addInput({ code: "FA-IN1", label: "System Nominal Voltage", symbol: "V_n", value: trace.voltageKv, unit: "kV", numFmt: "0.00" });
  const rSsc = builder.addInput({ code: "FA-IN2", label: "Source Short-Circuit Fault Level", symbol: "S''_sc", value: trace.sourceMva, unit: "MVA", numFmt: "0.00" });
  const rCfac = builder.addInput({ code: "FA-IN3", label: "Voltage Factor", symbol: "c", value: trace.cFactor, unit: "-", numFmt: "0.00" });
  const rFreq = builder.addInput({ code: "FA-IN4", label: "System Power Frequency", symbol: "f", value: 50, unit: "Hz", numFmt: "0" });
  const rTk = builder.addInput({ code: "FA-IN5", label: "Fault Clearing / Duration Time", symbol: "t_k", value: trace.tk1, unit: "s", numFmt: "0.00" });
  const rSrcR0M = builder.addInput({ code: "FA-IN6", label: "Source Zero-Sequence Resistance Multiplier", symbol: "k_R0,src", value: inputs.sourceGroundingType === "isolated" ? 0 : inputs.sourceR0Mult ?? 2.0, unit: "-", numFmt: "0.00" });
  const rSrcX0M = builder.addInput({ code: "FA-IN7", label: "Source Zero-Sequence Reactance Multiplier", symbol: "k_X0,src", value: inputs.sourceGroundingType === "isolated" ? 0 : inputs.sourceX0Mult ?? 2.0, unit: "-", numFmt: "0.00" });
  const rLfault = builder.addInput({ code: "FA-IN8", label: "Fault Distance Along Line", symbol: "L_fault", value: trace.faultLocationKm, unit: "km", numFmt: "0.00" });
  const rRkm = builder.addInput({ code: "FA-IN9", label: "Line Positive-Sequence Resistance", symbol: "R'_1", value: inputs.lineRPerKm, unit: "Ω/km", numFmt: "0.0000" });
  const rXkm = builder.addInput({ code: "FA-IN10", label: "Line Positive-Sequence Reactance", symbol: "X'_1", value: inputs.lineXPerKm, unit: "Ω/km", numFmt: "0.0000" });
  const rLr0M = builder.addInput({ code: "FA-IN11", label: "Line Zero-Sequence Resistance Multiplier", symbol: "m_R0,line", value: inputs.zeroSeqRMultiplier, unit: "-", numFmt: "0.00" });
  const rLx0M = builder.addInput({ code: "FA-IN12", label: "Line Zero-Sequence Reactance Multiplier", symbol: "m_X0,line", value: inputs.zeroSeqXMultiplier, unit: "-", numFmt: "0.00" });

  const hasTx = trace.includeTransformer && Boolean(trace.zTransPos);
  const rTxMva = builder.addInput({ code: "FA-IN13", label: "Transformer MVA Rating (0 if bypassed)", symbol: "S_T", value: hasTx ? (trace.transformerMva ?? 100) : 0, unit: "MVA", numFmt: "0.00" });
  const rTxPct = builder.addInput({ code: "FA-IN14", label: "Transformer % Impedance", symbol: "%Z_T", value: hasTx ? (trace.transformerReactancePct ?? 12.5) : 0, unit: "%", numFmt: "0.00" });

  const hasMotor = trace.includeMotor && Boolean(trace.zMotorPos);
  const rMotMva = builder.addInput({ code: "FA-IN15", label: "Aggregate Motor Contribution MVA (0 if excluded)", symbol: "MVA_M", value: hasMotor ? (trace.motorMva ?? 0) : 0, unit: "MVA", numFmt: "0.00" });
  const rMotXd = builder.addInput({ code: "FA-IN16", label: "Motor Subtransient Reactance X''_d", symbol: "X''_d", value: trace.motorXdPercent ?? 20, unit: "%", numFmt: "0.0" });
  const rMotXr = builder.addInput({ code: "FA-IN17", label: "Motor X/R Ratio", symbol: "(X/R)_M", value: trace.motorXRRatio ?? 10, unit: "-", numFmt: "0.0" });

  // --- Sequence Impedances ---
  builder.addSection("2. Sequence Network Impedances & Short-Circuit Calculations (Live Formulas)");
  const rZqMag = builder.addFormula({ code: "FA-1a", label: "Source Positive-Sequence Impedance Magnitude", symbol: "|Z_Q1|", formula: `(D${rCfac}*D${rVn}*D${rVn})/D${rSsc}`, engineValue: Number((trace.cFactor * trace.voltageKv * trace.voltageKv / trace.sourceMva).toFixed(4)), unit: "Ω", numFmt: "0.0000" });
  const rXq = builder.addFormula({ code: "FA-1b", label: "Source Positive-Sequence Reactance (X/R = 10)", symbol: "X_Q1", formula: `D${rZqMag}/SQRT(1.01)`, engineValue: trace.zSourcePos.x, unit: "Ω", numFmt: "0.0000" });
  const rRq = builder.addFormula({ code: "FA-1c", label: "Source Positive-Sequence Resistance", symbol: "R_Q1", formula: `0.1*D${rXq}`, engineValue: trace.zSourcePos.r, unit: "Ω", numFmt: "0.0000" });

  const rRq0 =
    inputs.sourceGroundingType === "isolated"
      ? builder.addStaticValue({ code: "FA-1d", label: "Source Zero-Sequence Resistance (Isolated)", symbol: "R_Q0", value: 1e6, unit: "Ω", numFmt: "0.00E+00" })
      : builder.addFormula({ code: "FA-1d", label: "Source Zero-Sequence Resistance", symbol: "R_Q0", formula: `D${rRq}*D${rSrcR0M}`, engineValue: trace.zSourceZero.r, unit: "Ω", numFmt: "0.0000" });
  const rXq0 =
    inputs.sourceGroundingType === "isolated"
      ? builder.addStaticValue({ code: "FA-1e", label: "Source Zero-Sequence Reactance (Isolated)", symbol: "X_Q0", value: 1e6, unit: "Ω", numFmt: "0.00E+00" })
      : builder.addFormula({ code: "FA-1e", label: "Source Zero-Sequence Reactance", symbol: "X_Q0", formula: `D${rXq}*D${rSrcX0M}`, engineValue: trace.zSourceZero.x, unit: "Ω", numFmt: "0.0000" });

  const rXt = builder.addFormula({
    code: "FA-2a",
    label: "Transformer Positive-Sequence Reactance",
    symbol: "X_T1",
    formula: `IF(D${rTxMva}>0,((D${rTxPct}/100)*D${rVn}*D${rVn}/D${rTxMva})/SQRT(1.0025),0)`,
    engineValue: trace.zTransPos?.x ?? 0,
    unit: "Ω",
    numFmt: "0.0000",
  });
  const rRt = builder.addFormula({
    code: "FA-2b",
    label: "Transformer Positive-Sequence Resistance (X/R = 20)",
    symbol: "R_T1",
    formula: `0.05*D${rXt}`,
    engineValue: trace.zTransPos?.r ?? 0,
    unit: "Ω",
    numFmt: "0.0000",
  });

  const rRl1 = builder.addFormula({ code: "FA-3a", label: "Line Positive-Sequence Resistance", symbol: "R_L1", formula: `D${rRkm}*D${rLfault}`, engineValue: trace.zLinePos.r, unit: "Ω", numFmt: "0.0000" });
  const rXl1 = builder.addFormula({ code: "FA-3b", label: "Line Positive-Sequence Reactance", symbol: "X_L1", formula: `D${rXkm}*D${rLfault}`, engineValue: trace.zLinePos.x, unit: "Ω", numFmt: "0.0000" });
  const rRl0 = builder.addFormula({ code: "FA-3c", label: "Line Zero-Sequence Resistance", symbol: "R_L0", formula: `D${rRl1}*D${rLr0M}`, engineValue: trace.zLineZero.r, unit: "Ω", numFmt: "0.0000" });
  const rXl0 = builder.addFormula({ code: "FA-3d", label: "Line Zero-Sequence Reactance", symbol: "X_L0", formula: `D${rXl1}*D${rLx0M}`, engineValue: trace.zLineZero.x, unit: "Ω", numFmt: "0.0000" });

  const rXm = builder.addFormula({
    code: "FA-4a",
    label: "Motor Positive-Sequence Reactance",
    symbol: "X_M",
    formula: `IF(D${rMotMva}>0,((D${rMotXd}/100)*D${rVn}*D${rVn}/D${rMotMva})/SQRT(1+POWER(1/MAX(0.001,D${rMotXr}),2)),0)`,
    engineValue: trace.zMotorPos?.x ?? 0,
    unit: "Ω",
    numFmt: "0.0000",
  });
  const rRm = builder.addFormula({
    code: "FA-4b",
    label: "Motor Positive-Sequence Resistance",
    symbol: "R_M",
    formula: `IF(D${rMotMva}>0,D${rXm}/MAX(0.001,D${rMotXr}),0)`,
    engineValue: trace.zMotorPos?.r ?? 0,
    unit: "Ω",
    numFmt: "0.0000",
  });

  // Series + Parallel motor positive sequence
  const rRs = builder.addFormula({ code: "FA-5a", label: "Series Network Resistance (Source+TX+Line)", symbol: "R_ser1", formula: `D${rRq}+D${rRt}+D${rRl1}`, engineValue: Number(((trace.zSourcePos.r) + (trace.zTransPos?.r ?? 0) + trace.zLinePos.r).toFixed(4)), unit: "Ω", numFmt: "0.0000" });
  const rXs = builder.addFormula({ code: "FA-5b", label: "Series Network Reactance (Source+TX+Line)", symbol: "X_ser1", formula: `D${rXq}+D${rXt}+D${rXl1}`, engineValue: Number(((trace.zSourcePos.x) + (trace.zTransPos?.x ?? 0) + trace.zLinePos.x).toFixed(4)), unit: "Ω", numFmt: "0.0000" });

  const rR1 = builder.addFormula({
    code: "FA-5c",
    label: "Total Positive-Sequence Resistance at Fault Bus",
    symbol: "R_1",
    formula: `IF(D${rMotMva}>0,(((D${rRs}*D${rRm}-D${rXs}*D${rXm})*(D${rRs}+D${rRm})+(D${rRs}*D${rXm}+D${rXs}*D${rRm})*(D${rXs}+D${rXm}))/((D${rRs}+D${rRm})^2+(D${rXs}+D${rXm})^2)),D${rRs})`,
    engineValue: trace.zTotalPos.r,
    unit: "Ω",
    numFmt: "0.0000",
  });
  const rX1 = builder.addFormula({
    code: "FA-5d",
    label: "Total Positive-Sequence Reactance at Fault Bus",
    symbol: "X_1",
    formula: `IF(D${rMotMva}>0,(((D${rRs}*D${rXm}+D${rXs}*D${rRm})*(D${rRs}+D${rRm})-(D${rRs}*D${rRm}-D${rXs}*D${rXm})*(D${rXs}+D${rXm}))/((D${rRs}+D${rRm})^2+(D${rXs}+D${rXm})^2)),D${rXs})`,
    engineValue: trace.zTotalPos.x,
    unit: "Ω",
    numFmt: "0.0000",
  });
  const rZ1mag = builder.addFormula({
    code: "FA-5e",
    label: "Total Positive-Sequence Impedance Magnitude",
    symbol: "|Z_1|",
    formula: `SQRT(D${rR1}*D${rR1}+D${rX1}*D${rX1})`,
    engineValue: trace.zTotalPos.mag,
    unit: "Ω",
    numFmt: "0.0000",
  });

  const isSource0Blocked =
    hasTx &&
    (trace.transformerVectorGroup === "Dyn" ||
      trace.transformerVectorGroup === "Yy" ||
      trace.transformerVectorGroup === "YNy");
  const txUngrounded =
    hasTx &&
    (trace.transformerVectorGroup === "Yy" || trace.transformerVectorGroup === "YNy");

  const rR0 = builder.addFormula({
    code: "FA-5f",
    label: "Total Zero-Sequence Resistance at Fault Bus",
    symbol: "R_0",
    formula: `${isSource0Blocked ? "0" : `D${rRq0}`}+${txUngrounded ? "1000000" : `D${rRt}`}+D${rRl0}`,
    engineValue: trace.zTotalZero.r,
    unit: "Ω",
    numFmt: txUngrounded ? "0.00E+00" : "0.0000",
  });
  const rX0 = builder.addFormula({
    code: "FA-5g",
    label: "Total Zero-Sequence Reactance at Fault Bus",
    symbol: "X_0",
    formula: `${isSource0Blocked ? "0" : `D${rXq0}`}+${txUngrounded ? "1000000" : `D${rXt}`}+D${rXl0}`,
    engineValue: trace.zTotalZero.x,
    unit: "Ω",
    numFmt: txUngrounded ? "0.00E+00" : "0.0000",
  });

  const rIk3 = builder.addFormula({
    code: "FA-6a",
    label: "3-Phase Symmetrical Initial Fault Current",
    symbol: "I''_k3",
    formula: `ROUND((D${rCfac}*D${rVn})/(SQRT(3)*D${rZ1mag}),3)`,
    engineValue: results.i3Phase,
    unit: "kA",
    numFmt: "0.000",
  });
  builder.addFormula({
    code: "FA-6b",
    label: "Line-to-Ground (SLG) Initial Fault Current",
    symbol: "I''_k1",
    formula: `ROUND((3*D${rCfac}*D${rVn})/(SQRT(3)*SQRT(POWER(2*D${rR1}+D${rR0},2)+POWER(2*D${rX1}+D${rX0},2))),3)`,
    engineValue: results.iLineToGround,
    unit: "kA",
    numFmt: "0.000",
  });
  builder.addFormula({
    code: "FA-6c",
    label: "Line-to-Line (LL) Initial Fault Current",
    symbol: "I''_k2",
    formula: `ROUND((D${rCfac}*D${rVn})/(2*D${rZ1mag}),3)`,
    engineValue: results.iLineToLine,
    unit: "kA",
    numFmt: "0.000",
  });

  const rKap = builder.addFormula({
    code: "FA-7a",
    label: "3-Phase Peak Short-Circuit Factor κ",
    symbol: "κ_3ph",
    formula: `ROUND(1.02+0.98*EXP(-3/(D${rX1}/MAX(0.0001,D${rR1}))),4)`,
    engineValue: trace.kappa3ph,
    unit: "-",
    numFmt: "0.0000",
  });
  builder.addFormula({
    code: "FA-7b",
    label: "3-Phase Peak Make Current",
    symbol: "i_p,3ph",
    formula: `ROUND(D${rKap}*SQRT(2)*D${rIk3},3)`,
    engineValue: results.ip3Phase,
    unit: "kA",
    numFmt: "0.000",
  });
  builder.addFormula({
    code: "FA-7c",
    label: "3-Phase DC Decay Time Constant",
    symbol: "τ_3ph",
    formula: `ROUND(D${rX1}/(2*PI()*D${rFreq}*MAX(0.0001,D${rR1})),4)`,
    engineValue: trace.tau3ph,
    unit: "s",
    numFmt: "0.0000",
  });
  const rM3 = builder.addFormula({
    code: "FA-7d",
    label: "3-Phase Thermal Equivalent Factor m",
    symbol: "m_3ph",
    formula: `IF(AND(D${rTk}>0,D${rKap}>1.0001),ROUND((EXP(4*D${rFreq}*D${rTk}*LN(D${rKap}-1))-1)/(2*D${rFreq}*D${rTk}*LN(D${rKap}-1)),4),0)`,
    engineValue: trace.m3ph,
    unit: "-",
    numFmt: "0.0000",
  });
  builder.addFormula({
    code: "FA-7e",
    label: "3-Phase Thermal Equivalent Current",
    symbol: "I_th,3ph",
    formula: `ROUND(D${rIk3}*SQRT(1+D${rM3}),3)`,
    engineValue: results.ith3Phase,
    unit: "kA",
    numFmt: "0.000",
  });

  await protectWorksheet(ws);

  // --- Sheet 2: Fault Matrix ---
  const mWs = wb.addWorksheet("Fault Currents & Seq");
  mWs.columns = [{ width: 28 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }];
  styleTitleBanner(mWs, "F", "GRIDINTEL — COMPLETE FAULT CURRENT MATRIX (kA & MVA)", "All 4 Fault Types Across Initial, Peak, Breaking & Thermal Stages");
  styleTableHeaderRow(mWs, 4, ["Fault Condition", "Initial I''_k (kA)", "Peak i_p (kA)", "Breaking I_b (kA)", "Thermal I_th (kA)", "Power (MVA)"], 2);
  const fRows: Array<[string, number, number, number, number, number]> = [
    ["3-Phase Symmetrical", results.i3Phase, results.ip3Phase, results.ib3Phase, results.ith3Phase, results.mva3Phase],
    ["Line-to-Ground (SLG)", results.iLineToGround, results.ipLineToGround, results.ibLineToGround, results.ithLineToGround, results.mvaLineToGround],
    ["Line-to-Line (LL)", results.iLineToLine, results.ipLineToLine, results.ibLineToLine, results.ithLineToLine, results.mvaLineToLine],
    ["Line-to-Line-to-Ground (LLG)", results.iLineToLineToGround, results.ipLineToLineToGround, results.ibLineToLineToGround, results.ithLineToLineToGround, results.mvaLineToLineToGround],
  ];
  fRows.forEach((vals, idx) => {
    const row = mWs.getRow(5 + idx);
    vals.forEach((v, cIdx) => {
      const c = row.getCell(cIdx + 1);
      c.value = v;
      c.font = { name: EXCEL_FONT_FAMILY, size: 10, bold: cIdx === 0 || cIdx === 1 };
      c.border = EXCEL_THIN_BORDER;
      if (typeof v === "number") {
        c.alignment = { horizontal: "right" };
      }
    });
  });
  await protectWorksheet(mWs);

  const traceEntries: NotesTraceEntry[] = results.clauseReferences.map((c, idx) => ({
    key: `fault_clause_${idx + 1}`,
    name: c.label,
    symbol: "-",
    value: results.i3Phase,
    unit: "kA (ref 3-ph)",
    verification: c.verification,
    refId: c.refId,
  }));

  const worstTag = deriveWorstCaseVerification(traceEntries.map((t) => t.verification));

  await addStandardNotesSheet(wb, {
    moduleTitle: "Fault Analysis Short-Circuit Study",
    solverModeLabel: `Fault Regime: ${trace.faultType ?? "far-from-generator"}`,
    worstCaseVerification: worstTag,
    overallStatusLabel: `3-Ph I''k = ${results.i3Phase.toFixed(3)} kA · SLG I''k = ${results.iLineToGround.toFixed(3)} kA`,
    warnings: [
      ...(hasMotor
        ? [
            "Motor impedance correction factor K_M assumed = 1.0 and motor breaking decay (q-factor) excluded conservatively.",
          ]
        : []),
    ],
    traceEntries,
  });

  return wb;
}

export async function generateFaultExcelBuffer(
  inputs: FaultInput,
  results: FaultResults,
  options: FaultExcelExportOptions = {}
): Promise<Uint8Array> {
  const wb = await buildFaultExcelWorkbook(inputs, results, options);
  return generateWorkbookUint8Array(wb);
}

export async function downloadFaultExcel(
  inputs: FaultInput,
  results: FaultResults,
  options: FaultExcelExportOptions = {}
): Promise<void> {
  const bytes = await generateFaultExcelBuffer(inputs, results, options);
  triggerExcelDownload(
    bytes,
    options.projectName || `fault_analysis_${Math.round(inputs.voltageKv)}kv`,
    options.exportDateStr
  );
}
