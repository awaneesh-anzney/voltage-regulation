import {
  CLAUSE_REGISTRY,
  getClauseVerificationTag,
} from "@/lib/clauseRegistry";
import { deriveWorstCaseVerification } from "@/lib/types/verification";
import type { SCInputs, SCResults } from "@/lib/scForcesEngine";
import type {
  ReportDocumentMeta,
  ReportInputGroup,
  ReportStepCalculation,
  ReportVerificationRow,
  ReportWarningsData,
} from "./reportTypes";

export interface SCForcesSummaryRow {
  criterion: string;
  symbol: string;
  computedLabel: string;
  thresholdLabel: string;
  status: "PASS" | "FAIL" | "CLASH" | "CLEAR" | "INFO";
}

export interface SCForcesReportData {
  meta: ReportDocumentMeta;
  inputGroups: ReportInputGroup[];
  steps: ReportStepCalculation[];
  summaryRows: SCForcesSummaryRow[];
  warningsData: ReportWarningsData;
  verificationRows: ReportVerificationRow[];
}

export function buildSCForcesReportData(
  inputs: SCInputs,
  results: SCResults,
  metaOverrides?: Partial<ReportDocumentMeta>
): SCForcesReportData {
  const verificationRows: ReportVerificationRow[] = [
    { key: "k", name: "Peak Short-Circuit Factor", symbol: "κ", computedValue: results.k.toFixed(4), unit: "-", applicable: true, refId: CLAUSE_REGISTRY.k, verification: getClauseVerificationTag(CLAUSE_REGISTRY.k) },
    { key: "Fprime", name: "Electromagnetic Force per Unit Length", symbol: "F'", computedValue: results.Fprime.toFixed(3), unit: "N/m", applicable: true, refId: CLAUSE_REGISTRY.Fprime, verification: getClauseVerificationTag(CLAUSE_REGISTRY.Fprime) },
    { key: "r", name: "Dimensionless Load Parameter", symbol: "r", computedValue: results.r.toFixed(4), unit: "-", applicable: true, refId: CLAUSE_REGISTRY.r, verification: getClauseVerificationTag(CLAUSE_REGISTRY.r) },
    { key: "deltam", name: "Maximum Swing-Out Angle", symbol: "δ_m", computedValue: results.deltam_deg.toFixed(3), unit: "deg", applicable: true, refId: CLAUSE_REGISTRY.deltam, verification: getClauseVerificationTag(CLAUSE_REGISTRY.deltam) },
    { key: "Ftd", name: "Design Tensile Force During SC", symbol: "F_td", computedValue: results.Ftd.toFixed(1), unit: "N", applicable: true, refId: CLAUSE_REGISTRY.Ftd, verification: getClauseVerificationTag(CLAUSE_REGISTRY.Ftd) },
    { key: "Ffd", name: "Drop Force After SC", symbol: "F_fd", computedValue: results.Ffd.toFixed(1), unit: "N", applicable: Boolean(results.ffdTriggered), refId: CLAUSE_REGISTRY.Ffd, verification: getClauseVerificationTag(CLAUSE_REGISTRY.Ffd) },
    { key: "v2", name: "Bundle Pinch Peak Factor", symbol: "v_2", computedValue: results.v2 !== null ? results.v2.toFixed(4) : "N/A", unit: "-", applicable: inputs.nc > 1 && !results.clasheff, refId: CLAUSE_REGISTRY.v2, verification: getClauseVerificationTag(CLAUSE_REGISTRY.v2) },
    { key: "v3", name: "Bundle Phase Geometry Factor", symbol: "v_3", computedValue: results.v3 !== null ? results.v3.toFixed(4) : "N/A", unit: "-", applicable: inputs.nc > 1 && !results.clasheff, refId: CLAUSE_REGISTRY.v3, verification: getClauseVerificationTag(CLAUSE_REGISTRY.v3) },
    { key: "eta", name: "Sub-conductor Elastoplastic Pinch Factor", symbol: "η", computedValue: results.eta !== null ? results.eta.toFixed(4) : "N/A", unit: "-", applicable: results.eta !== null, refId: CLAUSE_REGISTRY.eta, verification: getClauseVerificationTag(CLAUSE_REGISTRY.eta) },
    { key: "Fpi", name: "Bundle Pinch Tensile Force", symbol: "F_pi", computedValue: results.Fpi.toFixed(1), unit: "N", applicable: inputs.nc > 1, refId: CLAUSE_REGISTRY.Fpi, verification: getClauseVerificationTag(CLAUSE_REGISTRY.Fpi) },
    { key: "amin", name: "Minimum Air Clearance During Swing", symbol: "a_min", computedValue: results.amin.toFixed(3), unit: "m", applicable: true, refId: CLAUSE_REGISTRY.clearance, verification: getClauseVerificationTag(CLAUSE_REGISTRY.clearance) },
  ];

  const worstCaseVerification = deriveWorstCaseVerification(
    verificationRows.filter((r) => r.applicable).map((r) => r.verification)
  );

  const meta: ReportDocumentMeta = {
    title: "Short-Circuit Electrodynamic Forces Calculation Report",
    subtitle: `${inputs.vsys} V · I_k3 = ${inputs.ik3} A · ${inputs.nc}×${inputs.conductorName} · Span ${inputs.lspan} m`,
    projectName: metaOverrides?.projectName || `${inputs.vsys} V Busbar & Span SC Forces Study`,
    docNumber: metaOverrides?.docNumber || `GI-SC-${Math.round(inputs.vsys / 1000)}KV-001`,
    revision: metaOverrides?.revision || "0",
    dateStr: metaOverrides?.dateStr || new Date().toLocaleDateString("en-GB"),
    preparedBy: metaOverrides?.preparedBy || "GridIntel Engineer",
    checkedBy: metaOverrides?.checkedBy || "Lead Electrical Engineer",
    approvedBy: metaOverrides?.approvedBy || "Pending Review",
    solverModeLabel: `Drop Force Method: ${results.ffdMethodSelected ?? inputs.ffdMethod ?? "OCR_Recon"}`,
    standardBasisLabel: "IEC 60865-1 / IEC 61936-1 Flexible Conductor Dynamics",
    worstCaseVerification,
    overallVerdictLabel: results.clCheck
      ? "CLEARANCE ADEQUATE (PASS)"
      : "AIR CLEARANCE VIOLATION (FAIL)",
    overallVerdictTone: results.clCheck ? "pass" : "fail",
  };

  const inputGroups: ReportInputGroup[] = [
    {
      groupTitle: "1.1 System Fault & Span Geometry Parameters",
      rows: [
        { parameter: "3-Phase SC Current, X/R & Fault Duration", symbol: "I_k3 / X/R / T_k1", value: `${inputs.ik3} A / ${inputs.xr} / ${inputs.tk1} s`, unit: "-" },
        { parameter: "System Voltage & Power Frequency", symbol: "V_sys / f", value: `${inputs.vsys} V / ${inputs.freq || 50} Hz`, unit: "-" },
        { parameter: "Span Length, Insulator String & Girder Gap", symbol: "l / l_i / D_g", value: `${inputs.lspan} / ${inputs.li} / ${inputs.dg}`, unit: "m" },
        { parameter: "Phase Spacing & Nominal Clearances", symbol: "a_ph / Cl_ph / H", value: `${inputs.aph} / ${inputs.clph} / ${inputs.H}`, unit: "m" },
        { parameter: "Everyday Static Conductor Tension per Phase", symbol: "F_st,kg", value: `${inputs.fst_kg}`, unit: "kgf" },
      ],
    },
    {
      groupTitle: "1.2 Conductor, Spacer, Dropper & Mechanical Constants",
      rows: [
        { parameter: "Conductor Designation & Bundle Geometry", symbol: "Cond / n_c / a_s", value: `${inputs.conductorName} / ${inputs.nc} / ${inputs.as} m`, unit: "-" },
        { parameter: "Sub-conductor Area, Diameter & Unit Mass", symbol: "A_s / d_s / m_c", value: `${inputs.As} mm² / ${inputs.ds} mm / ${inputs.mc} kg/m`, unit: "-" },
        { parameter: "Bundle Spacer Sub-span & Mass", symbol: "l_s / m_s", value: `${inputs.ls} m / ${inputs.ms} kg`, unit: "-" },
        { parameter: "Dropper Mass, Height, Width & Orientation", symbol: "m_d / h / w", value: `${inputs.md} kg / ${inputs.h_drop} m / ${inputs.w_drop} m (${inputs.dropperPlane})`, unit: "-" },
        { parameter: "Modulus E, Threshold σ_fin, Stiffness S & Thermal c_th", symbol: "E / S / c_th", value: `${inputs.E} N/mm² / ${inputs.S} N/mm / ${inputs.cth.toExponential(2)}`, unit: "-" },
      ],
    },
  ];

  const steps: ReportStepCalculation[] = [
    {
      stepNumber: "SC-1",
      title: "Effective Span Geometry, Equivalent Mass & Static Tension",
      formula: "l_c = l - 2·l_i - D_g,  n_s = floor(l_c/l_s),  m'_c = m_c + (n_s·m_s + m_d)/(n_c·l_c),  F_st = F_st,kg·g",
      substitution: `l_c=${results.lc.toFixed(3)} m, n_s=${results.ns}, l_v=${results.lv.toFixed(3)} m, m'_c=${results.mpc.toFixed(3)} kg/m, F_st=${results.Fst.toFixed(1)} N`,
      resultLabel: "Effective Span l_c / Static Tension F_st",
      resultValue: `${results.lc.toFixed(3)} m / ${results.Fst.toFixed(1)} N`,
      unit: "-",
      status: "INFO",
      refId: CLAUSE_REGISTRY.Fst,
      verification: getClauseVerificationTag(CLAUSE_REGISTRY.Fst),
    },
    {
      stepNumber: "SC-2",
      title: "Peak Factor (κ), Electromagnetic Force (F') & Load Parameter (r)",
      formula: "κ = 1.02 + 0.98·exp(-3/(X/R)),  F' = (μ_0/2π)·0.75·(I_k3²/a_ph)·(l_c/l),  r = F'/(n_c·m'_c·g)",
      substitution: `X/R=${inputs.xr} ⇒ κ=${results.k.toFixed(4)}; I_k3=${inputs.ik3} A, a_ph=${inputs.aph} m ⇒ F'=${results.Fprime.toFixed(3)} N/m, r=${results.r.toFixed(4)}, δ_1=${results.delta1_deg.toFixed(3)}°`,
      resultLabel: "EM Force F' / Load Ratio r",
      resultValue: `${results.Fprime.toFixed(3)} N/m / r=${results.r.toFixed(4)}`,
      unit: "-",
      status: "INFO",
      refId: CLAUSE_REGISTRY.Fprime,
      verification: getClauseVerificationTag(CLAUSE_REGISTRY.Fprime),
    },
    {
      stepNumber: "SC-3",
      title: "Static Sag (f_es), Oscillation Periods (T, T_res) & Stiffness Factors (E_eff, N, ζ)",
      formula: "f_es = (n_c·m'_c·g·l²)/(8·F_st),  T = 2π·√(0.8·f_es/g),  N = 1/(S·l) + 1/(n_c·E_eff·A_s)",
      substitution: `f_es=${results.fes.toFixed(3)} m, T=${results.T.toFixed(4)} s, T_res=${results.Tres.toFixed(4)} s, T_k1,eff=${results.Tk1_eff.toFixed(4)} s (ratio=${results.ratio.toFixed(4)}), N=${results.N.toExponential(3)} 1/N, ζ=${results.zeta.toFixed(5)}`,
      resultLabel: "Static Sag f_es / Resultant Period T_res",
      resultValue: `${results.fes.toFixed(3)} m / ${results.Tres.toFixed(4)} s`,
      unit: "-",
      status: "INFO",
      refId: CLAUSE_REGISTRY.r,
      verification: getClauseVerificationTag(CLAUSE_REGISTRY.r),
    },
    {
      stepNumber: "SC-4",
      title: "Swing-Out Angles (δ_end, χ, δ_m) & Non-Dropper Tensile Force (F_td1)",
      formula: "δ_end(ratio),  χ = 1 - r·sin(δ_end),  δ_m(χ),  F_td1 = F_st·(1 + φ·ψ)",
      substitution: `δ_end=${results.deltaend_deg.toFixed(3)}°, χ=${results.chi.toFixed(4)}, δ_m=${results.deltam_deg.toFixed(3)}°, φ=${results.phi.toFixed(4)}, ψ=${results.psi.toFixed(4)} ⇒ F_td1=${results.Ftd1.toFixed(1)} N`,
      resultLabel: "Max Swing δ_m / Tensile F_td1",
      resultValue: `${results.deltam_deg.toFixed(2)}° / ${results.Ftd1.toFixed(1)} N`,
      unit: "-",
      status: "INFO",
      refId: CLAUSE_REGISTRY.deltam,
      verification: getClauseVerificationTag(CLAUSE_REGISTRY.deltam),
    },
    {
      stepNumber: "SC-5",
      title: "Dynamic Sag (f_ed), Dropper Effect (δ_eff, F_td2) & Governing Tensile / Drop Forces",
      formula: "f_ed = C_F·C_D·f_es,  F_td2 = F_st·(1 + φ_1·ψ_1),  F_td = max(F_td1, F_td2),  F_fd(r > 0.6 & δ_m > 70°)",
      substitution: `ε_ela=${results.epsilonela.toExponential(3)}, ε_th=${results.epsilonth.toExponential(3)}, C_D=${results.CD.toFixed(4)}, C_F=${results.CF.toFixed(4)}, f_ed=${results.fed.toFixed(3)} m; δ_eff=${results.delta_eff_deg.toFixed(2)}°, F_td2=${results.Ftd2.toFixed(1)} N ⇒ F_td=${results.Ftd.toFixed(1)} N, F_fd=${results.Ffd.toFixed(1)} N`,
      resultLabel: "Design Tensile F_td / Drop F_fd",
      resultValue: `${results.Ftd.toFixed(1)} N / ${results.Ffd.toFixed(1)} N`,
      unit: "-",
      status: "INFO",
      refId: CLAUSE_REGISTRY.Ftd,
      verification: getClauseVerificationTag(CLAUSE_REGISTRY.Ftd),
    },
    {
      stepNumber: "SC-6",
      title: "Bundle Pinch Force (F_pi), Governing Force (F_max) & Minimum Air Clearance (a_min)",
      formula: "b_h = f_ed·sin(δ_gov),  a_min = a_ph - 2·b_h - a_s ≥ 0.5·Cl_ph,  F_max = max(F_td, F_fd, F_pi)",
      substitution: `b_h=${results.bh.toFixed(3)} m ⇒ a_min=${results.amin.toFixed(3)} m vs required ${results.amin_req.toFixed(3)} m; F_pi=${results.Fpi.toFixed(1)} N (Clash: ${inputs.nc > 1 ? (results.clasheff || results.subCondClash ? "YES" : "NO") : "Single cond."}) ⇒ F_max=${results.Fmax.toFixed(1)} N`,
      resultLabel: "Min Air Clearance a_min & Max Force F_max",
      resultValue: `${results.amin.toFixed(3)} m (${results.clCheck ? "PASS" : "FAIL"}) · ${results.Fmax.toFixed(1)} N`,
      unit: "-",
      status: results.clCheck ? "PASS" : "FAIL",
      refId: CLAUSE_REGISTRY.clearance,
      verification: getClauseVerificationTag(CLAUSE_REGISTRY.clearance),
    },
  ];

  const summaryRows: SCForcesSummaryRow[] = [
    { criterion: "Static Conductor Tension per Phase", symbol: "F_st", computedLabel: `${results.Fst.toFixed(1)} N`, thresholdLabel: `${inputs.fst_kg} kgf input`, status: "INFO" },
    { criterion: "Design Tensile Force During Short Circuit", symbol: "F_td", computedLabel: `${results.Ftd.toFixed(1)} N`, thresholdLabel: "Swinging span envelope", status: "INFO" },
    { criterion: "Drop Force After Short Circuit", symbol: "F_fd", computedLabel: `${results.Ffd.toFixed(1)} N`, thresholdLabel: results.ffdTriggered ? `${results.ffdMethodSelected ?? "OCR_Recon"} active` : "Not triggered (r<=0.6 or δ_m<=70°)", status: "INFO" },
    { criterion: "Bundle Pinch Force", symbol: "F_pi", computedLabel: `${results.Fpi.toFixed(1)} N`, thresholdLabel: inputs.nc > 1 ? (results.clasheff ? "Full clash" : `j = ${results.j?.toFixed(3) ?? "N/A"}`) : "Single conductor", status: results.Fpi > 0 ? "CLASH" : "CLEAR" },
    { criterion: "Governing Maximum Structural Force", symbol: "F_max", computedLabel: `${results.Fmax.toFixed(1)} N`, thresholdLabel: results.ffdGoverns ? "F_fd governs" : "F_td / F_pi governs", status: "INFO" },
    { criterion: "Horizontal Swing Displacement", symbol: "b_h", computedLabel: `${results.bh.toFixed(3)} m`, thresholdLabel: `Dynamic sag f_ed = ${results.fed.toFixed(3)} m`, status: "INFO" },
    { criterion: "Minimum Phase-to-Phase Air Clearance", symbol: "a_min", computedLabel: `${results.amin.toFixed(3)} m`, thresholdLabel: `>= ${results.amin_req.toFixed(3)} m`, status: results.clCheck ? "PASS" : "FAIL" },
  ];

  const failureReasons: string[] = [];
  if (!results.clCheck) {
    failureReasons.push(
      `Minimum swing air clearance a_min (${results.amin.toFixed(3)} m) is below required 50% nominal clearance (${results.amin_req.toFixed(3)} m). Increase phase spacing a_ph or static tension.`
    );
  }

  const warningsData: ReportWarningsData = {
    fatalErrors: [],
    warnings: results.warnings,
    reasons: failureReasons,
    mitigations: [],
  };

  return {
    meta,
    inputGroups,
    steps,
    summaryRows,
    warningsData,
    verificationRows,
  };
}
