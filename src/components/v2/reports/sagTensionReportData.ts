import { SAG_TENSION_REGISTRY } from "@/lib/registries/sagTensionRegistry";
import type { SagTensionInputs, SagTensionResults } from "@/lib/sagTensionEngine";
import type {
  ReportDocumentMeta,
  ReportInputGroup,
  ReportStepCalculation,
  ReportVerificationRow,
  ReportWarningsData,
} from "./reportTypes";

export interface SagTensionMatrixRowFormatted {
  key: string;
  tempC: string;
  condition: string;
  tInitKg: string;
  sagInitM: string;
  clInitM: string;
  tFinalKg: string;
  pctUts: string;
  sagFinalM: string;
  clFinalM: string;
  blowoutM: string;
  status: string;
}

export interface SagTensionReportData {
  meta: ReportDocumentMeta;
  inputGroups: ReportInputGroup[];
  steps: ReportStepCalculation[];
  matrixRows: SagTensionMatrixRowFormatted[];
  warningsData: ReportWarningsData;
  verificationRows: ReportVerificationRow[];
}

export function buildSagTensionReportData(
  inputs: SagTensionInputs,
  results: SagTensionResults,
  metaOverrides?: Partial<ReportDocumentMeta>
): SagTensionReportData {
  const tr = results.trace;
  const overallOk = results.clearance_check && results.uts_check;

  const meta: ReportDocumentMeta = {
    title: "Overhead Conductor Sag-Tension & Clearance Report",
    subtitle: `${inputs.conductorName} · Span ${inputs.span_m.toFixed(1)} m (Ruling ${results.rulingSpan_m.toFixed(1)} m) · Static Tension ${results.staticTension_kg.toFixed(1)} kgf`,
    projectName: metaOverrides?.projectName || `${inputs.conductorName} Sag-Tension Profile Study`,
    docNumber: metaOverrides?.docNumber || `GI-ST-${Math.round(inputs.span_m)}M-001`,
    revision: metaOverrides?.revision || "0",
    dateStr: metaOverrides?.dateStr || new Date().toLocaleDateString("en-GB"),
    preparedBy: metaOverrides?.preparedBy || "GridIntel Engineer",
    checkedBy: metaOverrides?.checkedBy || "Lead Electrical Engineer",
    approvedBy: metaOverrides?.approvedBy || "Pending Review",
    solverModeLabel: `Wind Load Basis: ${tr?.standard ?? inputs.standard ?? "IS802"}`,
    standardBasisLabel: "IS 802 / IEC 60826 Catenary Change-of-State",
    worstCaseVerification: "UNVERIFIED_CANDIDATE",
    overallVerdictLabel: overallOk
      ? "CLEARANCE & UTS COMPLIANT"
      : "CLEARANCE / UTS LIMIT VIOLATED",
    overallVerdictTone: overallOk ? "pass" : "fail",
  };

  const inputGroups: ReportInputGroup[] = [
    {
      groupTitle: "1.1 Conductor Mechanical & Creep Parameters",
      rows: [
        { parameter: "Conductor Designation & Cross-Section Area", symbol: "Cond / A", value: `${inputs.conductorName} / ${inputs.area_mm2.toFixed(2)} mm²`, unit: "-" },
        { parameter: "Overall Diameter, Unit Weight & Rated UTS", symbol: "d / w / UTS", value: `${inputs.diameter_mm.toFixed(2)} mm / ${inputs.weight_kg_m.toFixed(3)} kg/m / ${inputs.uts_kN.toFixed(2)} kN`, unit: "-" },
        { parameter: "Initial & Final Elastic Moduli", symbol: "E_init / E_fin", value: `${inputs.elasticModulus_N_mm2.toFixed(0)} / ${(inputs.finalModulus_N_mm2 > 0 ? inputs.finalModulus_N_mm2 : inputs.elasticModulus_N_mm2).toFixed(0)}`, unit: "N/mm²" },
        { parameter: "Thermal Linear Expansion & Creep Offset", symbol: "α / Creep", value: `${inputs.thermalExpCoeff.toExponential(2)} /°C / ${inputs.creepStrain_pct ?? 0}%`, unit: "-" },
        { parameter: "Everyday Initial Stringing Tension (% UTS / SF)", symbol: "%UTS / SF", value: `${inputs.initialTension_pctUTS.toFixed(2)}% (SF: ${inputs.safetyFactor.toFixed(2)})`, unit: "-" },
      ],
    },
    {
      groupTitle: "1.2 Span Geometry & Meteorological Loading Parameters",
      rows: [
        { parameter: "Actual Span & Effective Ruling Span", symbol: "L / L_rul", value: `${inputs.span_m.toFixed(2)} / ${results.rulingSpan_m.toFixed(2)}`, unit: "m" },
        { parameter: "Reference Temperature & Evaluated Range", symbol: "T_ref / Cases", value: `${inputs.refTemp_C}°C / [${inputs.tempCases_C.join(", ")}]°C`, unit: "-" },
        { parameter: "Wind Pressure, Zone, Terrain & Ice Radial Thickness", symbol: "P / Zone / Ice", value: `${(tr?.pDesign ?? inputs.windPressure_Pa).toFixed(1)} Pa / Z${inputs.windZone ?? 4} T${inputs.terrainCategory ?? 2} / ${inputs.iceFactor} mm`, unit: "-" },
        { parameter: "Tower Attachment, Insulator Length & Min Ground Clearance", symbol: "H_twr / L_ins / Clr_min", value: `${inputs.towerHeight_m.toFixed(2)} / ${inputs.insulatorLength_m.toFixed(2)} / ${inputs.minGroundClearance_m.toFixed(2)}`, unit: "m" },
      ],
    },
  ];

  const steps: ReportStepCalculation[] = [
    {
      stepNumber: "ST-1",
      title: "Unit Self-Weight, Conductor Wind Force & Combined Load Vector",
      formula: "w_self = w_kg·g,  w_wind = C_dc·P_eff·d,  w_comb = √(w_self² + w_wind²)",
      substitution: `w_self=${(tr?.wSelf_N_m ?? 0).toFixed(3)} N/m, V_d=${(tr?.vDesign ?? 0).toFixed(2)} m/s, P_eff=${(tr?.effectiveWindPressurePa ?? inputs.windPressure_Pa).toFixed(1)} Pa ⇒ w_wind=${results.windForce_N_m.toFixed(3)} N/m, w_comb=${results.totalCombinedLoad_N_m.toFixed(3)} N/m`,
      resultLabel: "Wind Load / Combined Load",
      resultValue: `${results.windForce_N_m.toFixed(3)} / ${results.totalCombinedLoad_N_m.toFixed(3)}`,
      unit: "N/m",
      status: "INFO",
      refId: SAG_TENSION_REGISTRY.conductorWindLoad,
      verification: "NOT_YET_ASSESSED",
    },
    {
      stepNumber: "ST-2",
      title: "Everyday Initial Stringing Tension & SC Forces Feed Value",
      formula: "T_ref = (%UTS / 100) · UTS_N,  F_st = T_ref / g",
      substitution: `UTS=${inputs.uts_kN.toFixed(2)} kN, %UTS=${inputs.initialTension_pctUTS.toFixed(2)}%, SF=${inputs.safetyFactor.toFixed(2)} ⇒ T_ref=${results.staticTension_kN.toFixed(3)} kN (${results.staticTension_kg.toFixed(2)} kgf)`,
      resultLabel: "Static Everyday Tension",
      resultValue: `${results.staticTension_kg.toFixed(2)} kgf (${results.staticTension_kN.toFixed(3)} kN)`,
      unit: "-",
      status: "INFO",
      refId: SAG_TENSION_REGISTRY.standardFlag,
      verification: "UNVERIFIED_CANDIDATE",
    },
    {
      stepNumber: "ST-3",
      title: "Catenary Change-of-State Governing Maximum Sag & Minimum Clearance",
      formula: "T2²·[T2 - (T1 - w1²L²K/(24T1²) - K·α·ΔT)] = w2²L²K / 24,  sag = (T/w)·[cosh(wL/(2T)) - 1]",
      substitution: `Max Sag=${results.maxSag_m.toFixed(3)} m @ ${results.maxSag_temp_C}°C; Min Clearance=${results.minClearance_m.toFixed(3)} m @ ${results.minClearance_temp_C}°C vs ${inputs.minGroundClearance_m.toFixed(2)} m req (Catenary vs Parabolic Δ = ${results.catenary_vs_parabolic_pct.toFixed(3)}%)`,
      resultLabel: "Max Design Sag / Min Ground Clearance",
      resultValue: `${results.maxSag_m.toFixed(3)} m / ${results.minClearance_m.toFixed(3)} m`,
      unit: "-",
      status: results.clearance_check ? "PASS" : "FAIL",
      refId: SAG_TENSION_REGISTRY.designWindPressure,
      verification: "UNVERIFIED_CANDIDATE",
    },
    {
      stepNumber: "ST-4",
      title: "Initial vs Final Maximum Conductor Tensions & Broken-Wire Load",
      formula: "T_max ≤ UTS / SF (Initial & Final tracks evaluated),  F_bw = F_st · LF_bw",
      substitution: `Initial T_max=${results.initial_maxTension_kg.toFixed(2)} kgf @ ${results.initial_maxTension_temp_C}°C (${results.initial_uts_check ? "PASS" : "FAIL"}); Final T_max=${results.maxTension_kg.toFixed(2)} kgf @ ${results.maxTension_temp_C}°C (${results.uts_check ? "PASS" : "FAIL"})${results.brokenWire ? `; Broken Wire (${results.brokenWire.towerType} ${results.brokenWire.loadFactorApplied_pct}%): ${results.brokenWire.longitudinalLoad_kg.toFixed(1)} kgf` : ""}`,
      resultLabel: "Max Tension & UTS Verification",
      resultValue: `${Math.max(results.initial_maxTension_kg, results.maxTension_kg).toFixed(2)} kgf (${results.uts_check ? "PASS" : "FAIL"})`,
      unit: "-",
      status: results.uts_check ? "PASS" : "FAIL",
      refId: SAG_TENSION_REGISTRY.insulatorWindForce,
      verification: "NOT_YET_ASSESSED",
    },
  ];

  const matrixRows: SagTensionMatrixRowFormatted[] = results.sagTable.map((r, idx) => ({
    key: `${r.temperature_C}-${r.condition}-${idx}`,
    tempC: `${r.temperature_C}`,
    condition: r.condition,
    tInitKg: r.initial_tension_kg.toFixed(1),
    sagInitM: r.initial_sag_m.toFixed(3),
    clInitM: r.initial_clearance_m.toFixed(2),
    tFinalKg: r.final_tension_kg.toFixed(1),
    pctUts: `${r.tension_pctUTS.toFixed(1)}%`,
    sagFinalM: r.final_sag_m.toFixed(3),
    clFinalM: r.final_clearance_m.toFixed(2),
    blowoutM: r.blowout_m.toFixed(2),
    status: r.final_clearance_ok ? "OK" : "FAIL",
  }));

  const failureReasons: string[] = [];
  if (!results.clearance_check) {
    failureReasons.push(
      `Minimum ground clearance (${results.minClearance_m.toFixed(3)} m at ${results.minClearance_temp_C}°C) violates required minimum (${inputs.minGroundClearance_m.toFixed(2)} m). Increase tower attachment height or everyday tension.`
    );
  }
  if (!results.uts_check) {
    failureReasons.push(
      `Peak conductor tension (${Math.max(results.initial_maxTension_kg, results.maxTension_kg).toFixed(1)} kgf) exceeds UTS / SF safety limit.`
    );
  }

  const warningsData: ReportWarningsData = {
    fatalErrors: [],
    warnings: results.warnings,
    reasons: failureReasons,
    mitigations: [],
  };

  const verificationRows: ReportVerificationRow[] = [
    { key: "std", name: "Meteorological Wind Standard Basis", symbol: "Std", computedValue: tr?.standard ?? "IS802", unit: "-", applicable: true, refId: SAG_TENSION_REGISTRY.standardFlag, verification: "UNVERIFIED_CANDIDATE" },
    { key: "vb", name: "Basic Wind Speed", symbol: "V_b", computedValue: tr ? tr.vBasic.toFixed(1) : "N/A", unit: "m/s", applicable: Boolean(tr), refId: SAG_TENSION_REGISTRY.basicWindSpeed, verification: "NOT_YET_ASSESSED" },
    { key: "pd", name: "Design Wind Pressure", symbol: "P_d", computedValue: (tr?.pDesign ?? inputs.windPressure_Pa).toFixed(1), unit: "Pa", applicable: true, refId: SAG_TENSION_REGISTRY.windPressureTable, verification: "UNVERIFIED_CANDIDATE" },
    { key: "ww", name: "Conductor Wind Force per Meter", symbol: "w_wind", computedValue: results.windForce_N_m.toFixed(3), unit: "N/m", applicable: true, refId: SAG_TENSION_REGISTRY.conductorWindLoad, verification: "NOT_YET_ASSESSED" },
    { key: "fins", name: "Insulator String Wind Force", symbol: "F_w,ins", computedValue: tr ? tr.fWindIns.toFixed(2) : "N/A", unit: "N", applicable: Boolean(tr), refId: SAG_TENSION_REGISTRY.insulatorWindForce, verification: "NOT_YET_ASSESSED" },
  ];

  return {
    meta,
    inputGroups,
    steps,
    matrixRows,
    warningsData,
    verificationRows,
  };
}
