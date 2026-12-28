import { FAULT_SOLVER_REGISTRY } from "@/lib/registries/faultSolverRegistry";
import { deriveWorstCaseVerification } from "@/lib/types/verification";
import type { FaultInput, FaultResults } from "@/lib/faultSolver";
import type {
  ReportDocumentMeta,
  ReportInputGroup,
  ReportStepCalculation,
  ReportVerificationRow,
  ReportWarningsData,
} from "./reportTypes";

export interface FaultCurrentMatrixRow {
  faultType: string;
  initialIkKa: string;
  peakIpKa: string;
  breakingIbKa: string;
  thermalIthKa: string;
  mva: string;
}

export interface SequenceImpedanceRow {
  component: string;
  rOhm: string;
  xOhm: string;
  magOhm: string;
}

export interface FaultReportData {
  meta: ReportDocumentMeta;
  inputGroups: ReportInputGroup[];
  steps: ReportStepCalculation[];
  faultCurrentRows: FaultCurrentMatrixRow[];
  sequenceRows: SequenceImpedanceRow[];
  warningsData: ReportWarningsData;
  verificationRows: ReportVerificationRow[];
}

export function buildFaultReportData(
  inputs: FaultInput,
  results: FaultResults,
  metaOverrides?: Partial<ReportDocumentMeta>
): FaultReportData {
  const { trace } = results;
  const worstCaseVerification = deriveWorstCaseVerification(
    results.clauseReferences.map((c) => c.verification)
  );

  const meta: ReportDocumentMeta = {
    title: "Substation Short-Circuit Fault Analysis Report",
    subtitle: `${trace.voltageKv.toFixed(1)} kV Bus · Source ${trace.sourceMva.toFixed(1)} MVA · 3-Ph I''_k = ${results.i3Phase.toFixed(3)} kA · SLG I''_k = ${results.iLineToGround.toFixed(3)} kA`,
    projectName: metaOverrides?.projectName || `${trace.voltageKv.toFixed(1)} kV Fault Level Study`,
    docNumber: metaOverrides?.docNumber || `GI-FA-${Math.round(trace.voltageKv)}KV-001`,
    revision: metaOverrides?.revision || "0",
    dateStr: metaOverrides?.dateStr || new Date().toLocaleDateString("en-GB"),
    preparedBy: metaOverrides?.preparedBy || "GridIntel Engineer",
    checkedBy: metaOverrides?.checkedBy || "Lead Electrical Engineer",
    approvedBy: metaOverrides?.approvedBy || "Pending Review",
    solverModeLabel:
      trace.faultType === "near-to-generator"
        ? "Near-to-Generator Regime (μ-Factor Applied)"
        : "Far-from-Generator Symmetrical Regime",
    standardBasisLabel: "IEC 60909 Sequence Network Method",
    worstCaseVerification,
    overallVerdictLabel: `MAX SYMMETRICAL I''_k: ${Math.max(results.i3Phase, results.iLineToGround, results.iLineToLine, results.iLineToLineToGround).toFixed(3)} kA`,
    overallVerdictTone: "pass",
  };

  const inputGroups: ReportInputGroup[] = [
    {
      groupTitle: "1.1 Grid Source & Line Sequence Inputs",
      rows: [
        { parameter: "System Nominal Voltage & Voltage Factor c", symbol: "V_n / c", value: `${trace.voltageKv.toFixed(2)} kV / ${trace.cFactor.toFixed(2)}`, unit: "-" },
        { parameter: "Source Fault Capacity & Grounding Type", symbol: "S''_sc / Gnd", value: `${trace.sourceMva.toFixed(2)} MVA (${inputs.sourceGroundingType ?? "solid"})`, unit: "-" },
        { parameter: "Fault Distance & Line Length", symbol: "L_fault / L_line", value: `${trace.faultLocationKm.toFixed(2)} km / ${inputs.lineLengthKm.toFixed(2)} km`, unit: "-" },
        { parameter: "Line Pos. Sequence R' / X' & Zero Mult.", symbol: "R',X' / m_0", value: `${inputs.lineRPerKm}, ${inputs.lineXPerKm} Ω/km (${inputs.zeroSeqRMultiplier}×R, ${inputs.zeroSeqXMultiplier}×X)`, unit: "-" },
        { parameter: "Fault Clearing Duration & Fault Regime", symbol: "t_k / Regime", value: `${trace.tk1} s / ${trace.faultType ?? "far-from-generator"}`, unit: "-" },
      ],
    },
    ...(trace.includeTransformer || trace.includeMotor
      ? [
          {
            groupTitle: "1.2 In-Feed Transformer & Rotating Motor Contribution Inputs",
            rows: [
              ...(trace.includeTransformer
                ? [
                    {
                      parameter: "Power Transformer MVA, %Z & Vector Group",
                      symbol: "S_T / %Z / Vec",
                      value: `${trace.transformerMva?.toFixed(2) ?? "-"} MVA / ${trace.transformerReactancePct?.toFixed(2) ?? "-"}% / ${trace.transformerVectorGroup ?? "Dyn"}`,
                      unit: "-",
                    },
                  ]
                : []),
              ...(trace.includeMotor
                ? [
                    {
                      parameter: "Aggregate Motor Contribution MVA, X''_d & X/R",
                      symbol: "MVA_M / X''_d / X/R",
                      value: `${trace.motorMva?.toFixed(2) ?? "-"} MVA / ${trace.motorXdPercent?.toFixed(1) ?? "-"}% / ${trace.motorXRRatio?.toFixed(1) ?? "-"}`,
                      unit: "-",
                    },
                  ]
                : []),
            ],
          },
        ]
      : []),
  ];

  const steps: ReportStepCalculation[] = [
    {
      stepNumber: "FA-1",
      title: "Grid Source Positive & Zero Sequence Impedances (Z_Q1, Z_Q0)",
      formula: "|Z_Q1| = c·V_n² / S''_sc,  X_Q1 = |Z_Q1|/√1.01,  R_Q1 = 0.1·X_Q1,  Z_Q0 = k_0·Z_Q1",
      substitution: `V_n=${trace.voltageKv.toFixed(1)} kV, S''_sc=${trace.sourceMva.toFixed(1)} MVA, c=${trace.cFactor.toFixed(2)} ⇒ Z_Q1=${trace.zSourcePos.r.toFixed(4)} + j${trace.zSourcePos.x.toFixed(4)} Ω (|Z|=${trace.zSourcePos.mag.toFixed(4)} Ω), Z_Q0=${trace.zSourceZero.r.toFixed(4)} + j${trace.zSourceZero.x.toFixed(4)} Ω`,
      resultLabel: "Source Positive Impedance |Z_Q1|",
      resultValue: `${trace.zSourcePos.mag.toFixed(4)}`,
      unit: "Ω",
      status: "INFO",
      refId: FAULT_SOLVER_REGISTRY.cFactorDefault,
      verification: "NOT_YET_ASSESSED",
    },
    {
      stepNumber: "FA-2",
      title: "Total Positive & Zero Sequence Fault Bus Impedances (Z_1, Z_0)",
      formula: trace.includeMotor
        ? "Z_1 = (Z_Q1 + Z_T1 + Z_L1) || Z_M,  Z_0 = Z_Q0(eff) + Z_T0 + Z_L0"
        : "Z_1 = Z_Q1 + Z_T1 + Z_L1,  Z_0 = Z_Q0(eff) + Z_T0 + Z_L0",
      substitution: `Z_L1=${trace.zLinePos.r.toFixed(4)} + j${trace.zLinePos.x.toFixed(4)} Ω${trace.zTransPos ? `, Z_T1=${trace.zTransPos.r.toFixed(4)} + j${trace.zTransPos.x.toFixed(4)} Ω` : ""}${trace.zMotorPos ? `, Z_M=${trace.zMotorPos.r.toFixed(4)} + j${trace.zMotorPos.x.toFixed(4)} Ω` : ""} ⇒ Z_1=${trace.zTotalPos.r.toFixed(4)} + j${trace.zTotalPos.x.toFixed(4)} Ω (|Z_1|=${trace.zTotalPos.mag.toFixed(4)} Ω), Z_0=${trace.zTotalZero.r.toFixed(4)} + j${trace.zTotalZero.x.toFixed(4)} Ω (|Z_0|=${trace.zTotalZero.mag.toFixed(4)} Ω)`,
      resultLabel: "Total Sequence Magnitudes |Z_1| / |Z_0|",
      resultValue: `${trace.zTotalPos.mag.toFixed(4)} / ${trace.zTotalZero.mag.toFixed(4)}`,
      unit: "Ω",
      status: "INFO",
      refId: trace.includeMotor ? FAULT_SOLVER_REGISTRY.motorContribution : FAULT_SOLVER_REGISTRY.threePhaseSC,
      verification: "NOT_YET_ASSESSED",
    },
    {
      stepNumber: "FA-3",
      title: "Initial Symmetrical Fault Currents (3-Phase, SLG, L-L, L-L-G)",
      formula: "I''_k3 = c·V_n/(√3·|Z_1|),  I''_k1 = 3·c·V_n/(√3·|2·Z_1 + Z_0|),  I''_k2 = c·V_n/(2·|Z_1|)",
      substitution: `I''_k3=${results.i3Phase.toFixed(3)} kA (${results.mva3Phase.toFixed(1)} MVA), I''_k1(SLG)=${results.iLineToGround.toFixed(3)} kA (${results.mvaLineToGround.toFixed(1)} MVA), I''_k2(LL)=${results.iLineToLine.toFixed(3)} kA, I''_k2g(LLG)=${results.iLineToLineToGround.toFixed(3)} kA`,
      resultLabel: "3-Phase / SLG Initial Symmetrical Fault Currents",
      resultValue: `${results.i3Phase.toFixed(3)} kA / ${results.iLineToGround.toFixed(3)} kA`,
      unit: "-",
      status: "INFO",
      refId: FAULT_SOLVER_REGISTRY.lineToEarthSC,
      verification: "NOT_YET_ASSESSED",
    },
    {
      stepNumber: "FA-4",
      title: "Peak Make (i_p), Breaking (I_b) & Thermal Equivalent (I_th) Quantities",
      formula: "κ = 1.02 + 0.98·exp(-3/(X/R)),  i_p = κ·√2·I''_k,  I_th = I''_k·√(1 + m)",
      substitution: `3-Ph: κ=${trace.kappa3ph.toFixed(4)}, τ=${trace.tau3ph.toFixed(4)} s, m=${trace.m3ph.toFixed(4)} ⇒ i_p=${results.ip3Phase.toFixed(3)} kA, I_b=${results.ib3Phase.toFixed(3)} kA, I_th=${results.ith3Phase.toFixed(3)} kA; SLG: κ=${trace.kappaLG.toFixed(4)} ⇒ i_p=${results.ipLineToGround.toFixed(3)} kA, I_th=${results.ithLineToGround.toFixed(3)} kA`,
      resultLabel: "3-Ph Peak i_p / Thermal I_th",
      resultValue: `${results.ip3Phase.toFixed(3)} kA / ${results.ith3Phase.toFixed(3)} kA`,
      unit: "-",
      status: "INFO",
      refId: FAULT_SOLVER_REGISTRY.kappaPeakFactor,
      verification: "NOT_YET_ASSESSED",
    },
  ];

  const faultCurrentRows: FaultCurrentMatrixRow[] = [
    { faultType: "3-Phase Symmetrical", initialIkKa: results.i3Phase.toFixed(3), peakIpKa: results.ip3Phase.toFixed(3), breakingIbKa: results.ib3Phase.toFixed(3), thermalIthKa: results.ith3Phase.toFixed(3), mva: results.mva3Phase.toFixed(1) },
    { faultType: "Line-to-Ground (SLG)", initialIkKa: results.iLineToGround.toFixed(3), peakIpKa: results.ipLineToGround.toFixed(3), breakingIbKa: results.ibLineToGround.toFixed(3), thermalIthKa: results.ithLineToGround.toFixed(3), mva: results.mvaLineToGround.toFixed(1) },
    { faultType: "Line-to-Line (L-L)", initialIkKa: results.iLineToLine.toFixed(3), peakIpKa: results.ipLineToLine.toFixed(3), breakingIbKa: results.ibLineToLine.toFixed(3), thermalIthKa: results.ithLineToLine.toFixed(3), mva: results.mvaLineToLine.toFixed(1) },
    { faultType: "Line-to-Line-to-Ground (LLG)", initialIkKa: results.iLineToLineToGround.toFixed(3), peakIpKa: results.ipLineToLineToGround.toFixed(3), breakingIbKa: results.ibLineToLineToGround.toFixed(3), thermalIthKa: results.ithLineToLineToGround.toFixed(3), mva: results.mvaLineToLineToGround.toFixed(1) },
  ];

  const sequenceRows: SequenceImpedanceRow[] = [
    { component: "Source (Positive)", rOhm: results.zSource.r.toFixed(4), xOhm: results.zSource.x.toFixed(4), magOhm: results.zSource.mag.toFixed(4) },
    { component: "Source (Zero)", rOhm: trace.zSourceZero.r.toFixed(4), xOhm: trace.zSourceZero.x.toFixed(4), magOhm: trace.zSourceZero.mag.toFixed(4) },
    ...(trace.includeTransformer && trace.zTransPos
      ? [{ component: `Transformer (${trace.transformerVectorGroup ?? "Dyn"})`, rOhm: trace.zTransPos.r.toFixed(4), xOhm: trace.zTransPos.x.toFixed(4), magOhm: trace.zTransPos.mag.toFixed(4) }]
      : []),
    ...(trace.includeMotor && trace.zMotorPos
      ? [{ component: "Motor In-Feed (Positive)", rOhm: trace.zMotorPos.r.toFixed(4), xOhm: trace.zMotorPos.x.toFixed(4), magOhm: trace.zMotorPos.mag.toFixed(4) }]
      : []),
    { component: "Line (Positive)", rOhm: results.zLinePositive.r.toFixed(4), xOhm: results.zLinePositive.x.toFixed(4), magOhm: results.zLinePositive.mag.toFixed(4) },
    { component: "Line (Zero)", rOhm: results.zLineZero.r.toFixed(4), xOhm: results.zLineZero.x.toFixed(4), magOhm: results.zLineZero.mag.toFixed(4) },
    { component: "Total Positive (Z_1)", rOhm: results.zTotalPositive.r.toFixed(4), xOhm: results.zTotalPositive.x.toFixed(4), magOhm: results.zTotalPositive.mag.toFixed(4) },
    { component: "Total Zero (Z_0)", rOhm: results.zTotalZero.r.toFixed(4), xOhm: results.zTotalZero.x.toFixed(4), magOhm: results.zTotalZero.mag.toFixed(4) },
  ];

  const warnings: string[] = [
    "Source X/R assumed = 10; power transformer X/R assumed = 20 when included.",
    ...(trace.includeMotor
      ? [
          "Motor impedance correction factor K_M = 1.0 and non-decaying motor breaking current assumed (safe overestimate).",
        ]
      : []),
  ];

  const warningsData: ReportWarningsData = {
    fatalErrors: [],
    warnings,
    reasons: [],
    mitigations: [],
  };

  const verificationRows: ReportVerificationRow[] = results.clauseReferences.map((c, idx) => ({
    key: `fault_clause_${idx + 1}`,
    name: c.label,
    symbol: "-",
    computedValue: results.i3Phase.toFixed(3),
    unit: "kA (3-Ph ref)",
    applicable: true,
    refId: c.refId,
    verification: c.verification,
  }));

  return {
    meta,
    inputGroups,
    steps,
    faultCurrentRows,
    sequenceRows,
    warningsData,
    verificationRows,
  };
}
