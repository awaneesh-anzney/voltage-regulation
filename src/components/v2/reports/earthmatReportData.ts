import type { EarthmatResult } from "@/lib/earthmatEngine";
import type { EarthmatFaultLinkStatus } from "@/lib/earthmatFaultLink";
import { EARTHMAT_REGISTRY } from "@/lib/registries/earthmatRegistry";
import type {
  ReportDocumentMeta,
  ReportInputGroup,
  ReportMitigationOption,
  ReportStepCalculation,
  ReportVerificationRow,
  ReportWarningsData,
} from "./reportTypes";

export interface EarthmatComplianceRow {
  criterion: string;
  bodyWeightLabel: string;
  calculatedLabel: string;
  limitLabel: string;
  marginLabel: string;
  status: "PASS" | "FAIL" | "CAUTION" | "INVALID";
}

export interface EarthmatRodMatrixRow {
  label: string;
  ltM: string;
  rgOhm: string;
  gprV: string;
  kii: string;
  km: string;
  lmM: string;
  emV: string;
  lsM: string;
  esV: string;
  status50Kg: "PASS" | "MODIFY";
  status70Kg: "PASS" | "MODIFY";
}

export interface EarthmatReportData {
  meta: ReportDocumentMeta;
  inputGroups: ReportInputGroup[];
  steps: ReportStepCalculation[];
  complianceRows: EarthmatComplianceRow[];
  rodRows: EarthmatRodMatrixRow[];
  warningsData: ReportWarningsData;
  verificationRows: ReportVerificationRow[];
}

export function buildEarthmatReportData(
  results: EarthmatResult,
  metaOverrides?: Partial<ReportDocumentMeta> & { faultLinkStatus?: EarthmatFaultLinkStatus }
): EarthmatReportData {
  const {
    inputs,
    material,
    step1Fault,
    step2,
    step3,
    step4,
    step5,
    step6,
    step7,
    step8,
    rodComparison,
    verdict,
    recommendations,
    traceRows,
    worstCaseVerification,
  } = results;

  const activeWeight = verdict.bodyWeight;
  const activeTouchLimit = activeWeight === 50 ? step3.Etouch50 : step3.Etouch70;
  const activeStepLimit = activeWeight === 50 ? step3.Estep50 : step3.Estep70;
  const activeTouchSafe = activeWeight === 50 ? verdict.touchSafe50 : verdict.touchSafe70;
  const activeStepSafe = activeWeight === 50 ? verdict.stepSafe50 : verdict.stepSafe70;

  const verdictTone: ReportDocumentMeta["overallVerdictTone"] = verdict.hasFatalErrors
    ? "invalid"
    : verdict.overallSafe
    ? "pass"
    : "fail";

  const faultLink = metaOverrides?.faultLinkStatus;
  const faultLinkLabel = faultLink?.isLinked
    ? faultLink.isStale
      ? "STALE — Upstream Fault Analysis changed since last sync (3I_0 & SLG X/R linked; S_f manual)"
      : `LINKED from Fault Analysis (${faultLink.latestValues?.voltageKv ?? inputs.Vs} kV · 3I_0 & SLG X/R only; S_f strictly manual)`
    : undefined;

  const meta: ReportDocumentMeta = {
    title: "Substation Earthmat & Grounding Calculation Report",
    subtitle: `${inputs.Vs} kV Switchyard (${inputs.L} m × ${inputs.B} m, Active Body Weight: ${activeWeight} kg)`,
    projectName: metaOverrides?.projectName || `${inputs.Vs} kV Substation Earthing Study`,
    docNumber: metaOverrides?.docNumber || `GI-EM-${Math.round(inputs.Vs)}KV-001`,
    revision: metaOverrides?.revision || "0",
    dateStr: metaOverrides?.dateStr || new Date().toLocaleDateString("en-GB"),
    preparedBy: metaOverrides?.preparedBy || "GridIntel Engineer",
    checkedBy: metaOverrides?.checkedBy || "Lead Electrical Engineer",
    approvedBy: metaOverrides?.approvedBy || "Pending Review",
    solverModeLabel: inputs.reproductionMode
      ? "Workbook Reproduction Mode"
      : inputs.standardMode === "ieee80_2000"
      ? "Rigorous Physics Mode"
      : "Legacy Compatibility Mode",
    standardBasisLabel: "IEEE Std 80 Principles / CBIP Grounding Design Basis",
    worstCaseVerification,
    overallVerdictLabel: `${activeWeight} kg CRITERIA: ${verdict.summaryStatus}`,
    overallVerdictTone: verdictTone,
    faultLinkLabel,
  };

  const shapeDimensions =
    inputs.conductorShape === "flat"
      ? `${inputs.conductorWidth ?? 16} × ${inputs.conductorThickness ?? 4} mm Flat Strip`
      : `${inputs.conductorDiameter ?? 10} mm Round Conductor`;

  const hvTransferV =
    inputs.faultSource?.hvSideVoltage_V ?? inputs.faultSource?.txSecondaryVoltage_V;
  const lvTransferV =
    inputs.faultSource?.lvSideVoltage_V ?? inputs.faultSource?.txPrimaryVoltage_V;

  const inputGroups: ReportInputGroup[] = [
    {
      groupTitle: "1.1 System & Fault Parameters",
      rows: [
        { parameter: "Nominal System Voltage", symbol: "V_s", value: `${inputs.Vs}`, unit: "kV" },
        { parameter: "System Symmetrical Fault Current", symbol: "I_sc", value: `${inputs.Isc}`, unit: "kA" },
        {
          parameter: "Effective Thermal Sizing Current",
          symbol: "I_F",
          value: step2.sizingCurrent_kA.toFixed(3),
          unit: "kA",
          notes:
            step1Fault?.applicable && inputs.faultSource?.applyCalculatedToGrid
              ? "Derived from active sequence fault"
              : undefined,
        },
        {
          parameter: "Base Grid Symmetrical Current",
          symbol: "3I_0",
          value: (step6.baseCurrentUsed_A / 1000).toFixed(3),
          unit: "kA",
          notes: faultLink?.isLinked
            ? faultLink.isStale
              ? "Linked from Fault Analysis (STALE — re-sync needed)"
              : "Linked from Fault Analysis (3I_0 & SLG X/R only)"
            : undefined,
        },
        {
          parameter: "Thermal Sizing / Shock / Fault Durations",
          symbol: "t_c / t_s / t_f",
          value: `${inputs.tc} / ${inputs.ts} / ${inputs.tf}`,
          unit: "s",
        },
        {
          parameter: "System Frequency & Effective X/R",
          symbol: "f / (X/R)",
          value: `${inputs.frequency ?? 50} Hz / ${step6.effectiveXR_used.toFixed(2)}`,
          unit: "-",
          notes: faultLink?.isLinked ? "SLG loop X/R linked from Fault Analysis" : undefined,
        },
        {
          parameter: "Split Factor & Growth Factor",
          symbol: "S_f / C_p",
          value: `${inputs.Sf.toFixed(2)} / ${step6.Cp_used.toFixed(2)}`,
          unit: "-",
        },
        {
          parameter: "Design Body Weight Criterion",
          symbol: "W_body",
          value: `${activeWeight}`,
          unit: "kg",
        },
      ],
    },
    {
      groupTitle: "1.2 Switchyard Grid & Soil Basis",
      rows: [
        {
          parameter: "Switchyard Span (Length × Breadth)",
          symbol: "L_x × L_y",
          value: `${inputs.L} × ${inputs.B}`,
          unit: "m",
        },
        {
          parameter: "Enclosed Grid Area",
          symbol: "A",
          value: step4.A_area.toFixed(1),
          unit: "m²",
          notes: step4.isIrregularArea ? "Irregular / L-shaped cutout override" : "Rectangular L_x × L_y",
        },
        {
          parameter: "Conductor Mesh Spacing & Burial Depth",
          symbol: "D / h",
          value: `${inputs.D} / ${inputs.h}`,
          unit: "m",
        },
        {
          parameter: "Max Diagonal Distance",
          symbol: "D_m",
          value: step4.Dm.toFixed(2),
          unit: "m",
        },
        {
          parameter: "Soil Resistivity (Native Soil)",
          symbol: "ρ",
          value: `${inputs.rho}`,
          unit: "Ω·m",
        },
        {
          parameter: "Surface Layer Material Selection",
          symbol: "Surface",
          value: inputs.surfaceMaterialKey ?? "CUSTOM",
          unit: "-",
        },
        {
          parameter: "Effective Surface Resistivity & Thickness",
          symbol: "ρ_s / H_s",
          value: `${step3.effectiveRhoS_ohm_m} / ${inputs.Hs}`,
          unit: "Ω·m / m",
        },
      ],
    },
    {
      groupTitle: "1.3 Conductor Material, Joint & Earth Rods",
      rows: [
        {
          parameter: "Conductor Material & Reference DB",
          symbol: "Material",
          value: `${material.name} (${step2.materialTableUsed})`,
          unit: "-",
        },
        {
          parameter: "Selected Size & Equivalent Diameter",
          symbol: "A_sel / d",
          value: `${shapeDimensions} (d = ${(step8.d_m * 1000).toFixed(2)} mm)`,
          unit: "-",
        },
        {
          parameter: "Joint Limit Selection & Effective Tm",
          symbol: "T_m",
          value: `${step2.effectiveTm_C} (${step2.jointTypeUsed})`,
          unit: "°C",
          notes: step2.isJointLimitUnverified ? "Recalled joint cap (UNVERIFIED_CANDIDATE)" : undefined,
        },
        { parameter: "Design Ambient Temperature", symbol: "T_a", value: `${inputs.Ta}`, unit: "°C" },
        {
          parameter: "Corrosion Allowance & Effective Area",
          symbol: "Corr / A_eff",
          value: `${inputs.corrosionAllowancePct ?? 0}% → ${step2.effectiveArea_mm2.toFixed(1)}`,
          unit: "mm²",
        },
        {
          parameter: "Ground Rod Count & Individual Length",
          symbol: "N_eb × L_eb",
          value: `${inputs.Neb} × ${inputs.Leb}`,
          unit: "Nos × m",
        },
      ],
    },
  ];

  if (step1Fault?.applicable && inputs.faultSource) {
    const fs = inputs.faultSource;
    inputGroups.push({
      groupTitle: "1.4 Sequence Network & HV-to-LV Transfer Inputs",
      rows: [
        { parameter: "Sequence Fault Mode", symbol: "Mode", value: fs.faultMode, unit: "-" },
        {
          parameter: "Line-to-Line Source Voltage & Fault Rf",
          symbol: "V_LL / R_f",
          value: `${fs.lineToLineVoltage_V.toFixed(0)} V / ${fs.Rf_ohm} Ω`,
          unit: "-",
        },
        {
          parameter: "Sequence Resistances (R1 / R2 / R0)",
          symbol: "R_1/2/0",
          value: `${fs.R1_ohm} / ${fs.R2_ohm} / ${fs.R0_ohm}`,
          unit: "Ω",
        },
        {
          parameter: "Sequence Reactances (X1 / X2 / X0)",
          symbol: "X_1/2/0",
          value: `${fs.X1_ohm} / ${fs.X2_ohm} / ${fs.X0_ohm}`,
          unit: "Ω",
        },
        {
          parameter: "Transformer HV→LV Winding Voltages",
          symbol: "V_HV / V_LV",
          value: fs.enableLvSideTransfer ? `${hvTransferV ?? "-"} / ${lvTransferV ?? "-"}` : "Disabled",
          unit: "V",
        },
        {
          parameter: "Transformer Impedance (RT / XT)",
          symbol: "R_T / X_T",
          value: fs.enableLvSideTransfer ? `${fs.RT_ohm ?? 0.034} / ${fs.XT_ohm ?? 1.014}` : "-",
          unit: "Ω",
        },
      ],
    });
  }

  const steps: ReportStepCalculation[] = [];

  if (step1Fault?.applicable && inputs.faultSource) {
    const fs = inputs.faultSource;
    steps.push({
      stepNumber: "Step 1A",
      title: "Single-Line-to-Ground (SLG) Sequence Fault Current",
      formula: "I_0 = (V_LL / √3) / √[(3·R_f + R_1 + R_2 + R_0)² + (X_1 + X_2 + X_0)²],  3I_0 = 3 · I_0",
      substitution: `I_0 = ${step1Fault.phaseToNeutral_V.toFixed(1)} / √[(3·${fs.Rf_ohm} + ${fs.R1_ohm} + ${fs.R2_ohm} + ${fs.R0_ohm})² + (${fs.X1_ohm} + ${fs.X2_ohm} + ${fs.X0_ohm})²] = ${step1Fault.I0_lg_A.toFixed(2)} A`,
      resultLabel: "SLG Fault Current (3I_0,L-G)",
      resultValue: step1Fault.If_lg_A.toFixed(2),
      unit: "A",
      status: "INFO",
      refId: EARTHMAT_REGISTRY.earthmatFaultCurrentLg,
      verification: "VERIFIED",
      notes: `SLG Loop X/R Ratio = ${step1Fault.XR_lg.toFixed(2)}`,
    });

    steps.push({
      stepNumber: "Step 1B",
      title: "Double-Line-to-Ground (DLG) Zero-Sequence Current",
      formula: "I_0(DLG) = |E · Z_2 / [Z_1·(Z_2 + Z_0) + Z_2·Z_0]|,  3I_0(DLG) = 3 · I_0",
      substitution: `I_0 = ${step1Fault.I0_llg_A.toFixed(2)} A ⇒ 3I_0 = 3 × ${step1Fault.I0_llg_A.toFixed(2)} A`,
      resultLabel: "DLG Fault Current (3I_0,L-L-G)",
      resultValue: step1Fault.If_llg_A.toFixed(2),
      unit: "A",
      status: "INFO",
      refId: EARTHMAT_REGISTRY.earthmatFaultCurrentLlg,
      verification: "ANALYTICAL_DERIVATION",
      notes: `DLG Zero-Sequence X/R Ratio = ${step1Fault.XR_llg.toFixed(2)}`,
    });

    if (step1Fault.lvTransferApplicable && step1Fault.I0_lv_A !== null && step1Fault.If_lv_A !== null) {
      steps.push({
        stepNumber: "Step 1C",
        title: "Delta-Wye Transformer HV-to-LV Impedance Transfer",
        formula: "Z_11 = Z_T + Z_HV · (V_LV / V_HV)²,  I_0,LV = (V_LV / √3) / |2·Z_11 + Z_T|",
        substitution: `Turns ratio² = ${step1Fault.lvRatioSquared?.toFixed(6)}, R_11 = ${step1Fault.R11_ohm?.toFixed(4)} Ω, X_11 = ${step1Fault.X11_ohm?.toFixed(4)} Ω ⇒ I_0,LV = ${step1Fault.I0_lv_A.toFixed(2)} A`,
        resultLabel: "LV Transferred SLG Current (3I_0,LV)",
        resultValue: step1Fault.If_lv_A.toFixed(2),
        unit: "A",
        status: "INFO",
        refId: EARTHMAT_REGISTRY.earthmatHvLvImpedanceTransfer,
        verification: "VERIFIED",
        notes: `LV Side X/R Ratio = ${step1Fault.XR_lv?.toFixed(2) ?? "-"}`,
      });
    }
  }

  steps.push(
    {
      stepNumber: "Step 2A",
      title: "Material Zero-Resistance Reference Constant (K0)",
      formula: "K_0 = (1 / α_r) - 20",
      substitution: `K_0 = (1 / ${material.alpha_r}) - 20`,
      resultLabel: "Thermal Constant (K_0)",
      resultValue: step2.K0.toFixed(2),
      unit: "°C",
      status: "INFO",
      refId: EARTHMAT_REGISTRY.earthmatConductorSizingSi,
      verification: "VERIFIED",
    },
    {
      stepNumber: "Step 2B",
      title: "Conductor Adiabatic Thermal Sizing",
      formula: "A_kcmil = I_F · 197.4 / √[(TCAP / (t_c·α_r·ρ_r)) · ln((K_0 + T_m)/(K_0 + T_a))],  A_mm² = A_kcmil · factor",
      substitution: `${step2.sizingCurrent_kA.toFixed(3)} · 197.4 / √[(${step2.TCAP} / (${inputs.tc}·${material.alpha_r}·${material.rho_r})) · ln((${step2.K0.toFixed(2)} + ${step2.effectiveTm_C})/(${step2.K0.toFixed(2)} + ${inputs.Ta}))] = ${step2.Akcmil.toFixed(2)} kcmil × ${step2.kcmilToMm2Factor_used}`,
      resultLabel: "Required Minimum Area (A_req)",
      resultValue: step2.A_req_mm2.toFixed(2),
      unit: "mm²",
      status: step2.isConductorSafe ? "PASS" : "FAIL",
      refId: step2.isJointLimitUnverified
        ? "IEEE80_JOINT_LIMIT_RECALLED_UNVERIFIED"
        : EARTHMAT_REGISTRY.earthmatConductorSizingKcmil,
      verification: step2.isJointLimitUnverified ? "UNVERIFIED_CANDIDATE" : "VERIFIED",
      notes: `Selected gross ${step2.A_selected_mm2.toFixed(1)} mm² - corrosion ${step2.corrosionAreaLoss_mm2.toFixed(1)} mm² = ${step2.effectiveArea_mm2.toFixed(1)} mm² effective (d_min = ${step2.d_calc_mm.toFixed(2)} mm vs d_sel = ${step2.d_selected_mm.toFixed(2)} mm; SI direct = ${step2.A_req_mm2_si.toFixed(2)} mm²).`,
    }
  );

  if (step2.valueEngineering) {
    const ve = step2.valueEngineering;
    steps.push({
      stepNumber: "Step 2C",
      title: "Value Engineering Metric Conductor Verification",
      formula: "A_VE = I_F / √[(TCAP·10⁻⁴ / (t_c·α_r·ρ_r)) · ln((K_0 + T_m)/(K_0 + T_a))]",
      substitution: `T_m = ${ve.Tm_C}°C, T_a = ${ve.Ta_C}°C ⇒ d_calc = ${ve.d_calc_mm.toFixed(2)} mm vs d_sel = ${ve.d_selected_mm.toFixed(1)} mm`,
      resultLabel: "VE Required Area (A_VE)",
      resultValue: ve.A_req_mm2.toFixed(2),
      unit: "mm²",
      status: ve.isSafe ? "PASS" : "FAIL",
      refId: EARTHMAT_REGISTRY.earthmatConductorSizingSi,
      verification: "VERIFIED",
    });
  }

  steps.push(
    {
      stepNumber: "Step 3A",
      title: "Surface Layer Reflection & Derating Factors (K, Cs)",
      formula: "K = (ρ - ρ_s) / (ρ + ρ_s),  C_s = 1 - [0.09 · (1 - ρ / ρ_s)] / (2·H_s + 0.09)",
      substitution: `K = (${inputs.rho} - ${step3.effectiveRhoS_ohm_m}) / (${inputs.rho} + ${step3.effectiveRhoS_ohm_m}) = ${step3.reflectionK.toFixed(3)},  C_s = 1 - [0.09·(1 - ${inputs.rho}/${step3.effectiveRhoS_ohm_m})] / (2·${inputs.Hs} + 0.09)`,
      resultLabel: "Surface Derating Factor (C_s)",
      resultValue: step3.Cs.toFixed(4),
      unit: "-",
      status: "INFO",
      refId: EARTHMAT_REGISTRY.earthmatReflectionCs,
      verification: "VERIFIED",
    },
    {
      stepNumber: "Step 3B",
      title: `Tolerable Touch & Step Potentials (50 kg & 70 kg; Active: ${activeWeight} kg)`,
      formula: "E_touch = (1000 + 1.5·C_s·ρ_s) · k / √t_s,  E_step = (1000 + 6.0·C_s·ρ_s) · k / √t_s",
      substitution: `(1000 + 1.5×${step3.Cs.toFixed(4)}×${step3.effectiveRhoS_ohm_m}) × ${activeWeight === 50 ? "0.116" : "0.157"} / √${inputs.ts} = ${activeTouchLimit.toFixed(2)} V (Touch) · ${activeStepLimit.toFixed(2)} V (Step)`,
      resultLabel: `Active Limits (${activeWeight} kg E_touch / E_step)`,
      resultValue: `${activeTouchLimit.toFixed(1)} / ${activeStepLimit.toFixed(1)}`,
      unit: "V",
      status: "INFO",
      refId: EARTHMAT_REGISTRY.earthmatTolerableStepTouch,
      verification: "VERIFIED",
      notes: `Both weight criteria: 50 kg (${step3.Etouch50.toFixed(1)} / ${step3.Estep50.toFixed(1)} V) · 70 kg (${step3.Etouch70.toFixed(1)} / ${step3.Estep70.toFixed(1)} V)`,
    },
    {
      stepNumber: "Step 4",
      title: "Switchyard Grid & Buried Conductor Lengths",
      formula: "L_c = n_A·L_y + n_B·L_x (or override),  L_R = N_eb·L_eb,  L_T = L_c + L_R",
      substitution: `n_A = ${step4.nA}, n_B = ${step4.nB} ⇒ L_c = ${step4.Lc.toFixed(1)} m, L_R = ${step4.LR.toFixed(1)} m, L_p = ${step4.Lp.toFixed(1)} m`,
      resultLabel: "Total Buried Conductor + Rod Length (L_T)",
      resultValue: step4.LT.toFixed(1),
      unit: "m",
      status: "INFO",
      refId: EARTHMAT_REGISTRY.earthmatSverakRg,
      verification: "VERIFIED",
    },
    {
      stepNumber: "Step 5",
      title: "Substation Earth Grid Resistance (Sverak Method)",
      formula: "R_g = ρ · [1/L_T + (1 + 1/(1 + h·√(20/A))) / √(20·A)]",
      substitution: `R_g = ${inputs.rho} · [${step5.term1_invLT.toFixed(6)} + ${step5.term2_inner.toFixed(4)} / ${step5.term2_denom.toFixed(2)}] = ${step5.Rg_theoretical.toFixed(4)} Ω`,
      resultLabel: "Grid Resistance (R_g)",
      resultValue: step5.Rg.toFixed(4),
      unit: "Ω",
      status: step5.isBelowTarget ? "PASS" : "CAUTION",
      refId:
        inputs.reproductionMode && inputs.overrideRg !== undefined
          ? EARTHMAT_REGISTRY.earthmatExcelReproQuirks
          : EARTHMAT_REGISTRY.earthmatSverakRg,
      verification:
        inputs.reproductionMode && inputs.overrideRg !== undefined ? "APPROXIMATE" : "VERIFIED",
      notes:
        Math.abs(step5.Rg - step5.Rg_theoretical) > 1e-4
          ? `Reproduction override active (sheet printed ${step5.Rg.toFixed(4)} Ω vs Sverak ${step5.Rg_theoretical.toFixed(4)} Ω).`
          : undefined,
    },
    {
      stepNumber: "Step 6",
      title: "DC Offset Decrement Factor (Df) & Maximum Grid Current (IG)",
      formula: "τ = (X/R)/(2πf),  D_f = √[1 + (τ/t_f)·(1 - e^(-2·t_f/τ))],  I_G = C_p·D_f·S_f·3I_0",
      substitution: `τ = ${step6.effectiveXR_used.toFixed(2)} / (2π·${inputs.frequency ?? 50}) = ${step6.tau_s.toFixed(4)} s, D_f = ${step6.Df.toFixed(4)} ⇒ I_G = ${step6.Cp_used.toFixed(2)} × ${step6.Df.toFixed(4)} × ${step6.Ig.toFixed(1)} A`,
      resultLabel: "Maximum Grid Current (I_G)",
      resultValue: step6.IG.toFixed(1),
      unit: "A",
      status: "INFO",
      refId:
        step6.dfFormulaUsed === "LEGACY_1TF"
          ? EARTHMAT_REGISTRY.earthmatDecrementLegacy
          : EARTHMAT_REGISTRY.earthmatMaxGridCurrent,
      verification: step6.dfFormulaUsed === "LEGACY_1TF" ? "APPROXIMATE" : "VERIFIED",
      notes: `Decrement mode: ${step6.dfFormulaUsed}`,
    },
    {
      stepNumber: "Step 7",
      title: "Ground Potential Rise (GPR) Screening",
      formula: "GPR = I_G · R_g  (Compare against E_touch for transferred potential screening)",
      substitution: `GPR = ${step6.IG.toFixed(1)} A × ${step5.Rg.toFixed(4)} Ω`,
      resultLabel: "Ground Potential Rise (GPR)",
      resultValue: step7.GPR.toFixed(2),
      unit: "V",
      status: (activeWeight === 50 ? step7.isGprBelowEtouch50 : step7.isGprBelowEtouch70)
        ? "PASS"
        : "CAUTION",
      refId: EARTHMAT_REGISTRY.earthmatMaxGridCurrent,
      verification: "VERIFIED",
      notes:
        (activeWeight === 50 ? step7.isGprBelowEtouch50 : step7.isGprBelowEtouch70)
          ? `GPR < E_touch${activeWeight} (${activeTouchLimit.toFixed(1)} V): grid inherently safe without further transfer mitigation.`
          : `GPR >= E_touch${activeWeight} (${activeTouchLimit.toFixed(1)} V): mesh/step voltage analysis required & check transferred potentials.`,
    },
    {
      stepNumber: "Step 8A",
      title: "Geometric & Spacing Factors (na, nb, nc, nd, n, Ki, Kh, Kii, Km, Ks)",
      formula: "n = n_a·n_b·n_c·n_d,  K_i = 0.644 + 0.148·n,  K_h = √(1 + h),  K_m & K_s from D, h, d, n",
      substitution: `n_a=${step8.na.toFixed(2)}, n_b=${step8.nb.toFixed(2)}, n_c=${step8.nc.toFixed(3)}, n_d=${step8.nd.toFixed(3)} ⇒ n=${step8.n.toFixed(2)}, K_i=${step8.Ki.toFixed(3)}, K_h=${step8.Kh.toFixed(3)}, K_ii=${step8.Kii.toFixed(3)}`,
      resultLabel: "Mesh / Step Factors (K_m / K_s)",
      resultValue: `${step8.Km.toFixed(4)} / ${step8.Ks.toFixed(4)}`,
      unit: "-",
      status: verdict.hasFatalErrors ? "FAIL" : "INFO",
      refId: EARTHMAT_REGISTRY.earthmatGeometricFactors,
      verification:
        inputs.reproductionMode && (inputs.overrideKm !== undefined || inputs.overrideKmWithRods !== undefined)
          ? "APPROXIMATE"
          : "VERIFIED",
    },
    {
      stepNumber: "Step 8B",
      title: "Attainable Mesh Voltage (Em)",
      formula: "E_m = (ρ · K_m · K_i · I_G) / L_M",
      substitution: `E_m = (${inputs.rho} × ${step8.Km.toFixed(4)} × ${step8.Ki.toFixed(3)} × ${step6.IG.toFixed(1)}) / ${step8.Lm.toFixed(2)}`,
      resultLabel: "Attainable Mesh Potential (E_m)",
      resultValue: step8.Em.toFixed(2),
      unit: "V",
      status: verdict.hasFatalErrors ? "FAIL" : activeTouchSafe ? "PASS" : "FAIL",
      refId: EARTHMAT_REGISTRY.earthmatGeometricFactors,
      verification: "VERIFIED",
    },
    {
      stepNumber: "Step 8C",
      title: "Attainable Step Voltage (Es)",
      formula: "E_s = (ρ · K_s · K_i · I_G) / L_S",
      substitution: `E_s = (${inputs.rho} × ${step8.Ks.toFixed(4)} × ${step8.Ki.toFixed(3)} × ${step6.IG.toFixed(1)}) / ${step8.Ls.toFixed(2)}`,
      resultLabel: "Attainable Step Potential (E_s)",
      resultValue: step8.Es.toFixed(2),
      unit: "V",
      status: verdict.hasFatalErrors ? "FAIL" : activeStepSafe ? "PASS" : "FAIL",
      refId: EARTHMAT_REGISTRY.earthmatStepVoltageEs,
      verification: "VERIFIED",
    }
  );

  const complianceRows: EarthmatComplianceRow[] = [
    {
      criterion: "Conductor Thermal Sizing (Effective Area)",
      bodyWeightLabel: "All",
      calculatedLabel: `${step2.effectiveArea_mm2.toFixed(1)} mm²`,
      limitLabel: `>= ${step2.A_req_mm2.toFixed(1)} mm²`,
      marginLabel: `${(step2.effectiveArea_mm2 - step2.A_req_mm2) >= 0 ? "+" : ""}${(step2.effectiveArea_mm2 - step2.A_req_mm2).toFixed(1)} mm²`,
      status: step2.isConductorSafe ? "PASS" : "FAIL",
    },
    {
      criterion: "Mesh / Touch Voltage Check",
      bodyWeightLabel: "50 kg",
      calculatedLabel: `${step8.Em.toFixed(2)} V`,
      limitLabel: `<= ${step3.Etouch50.toFixed(2)} V`,
      marginLabel: `${verdict.touchMargin50 >= 0 ? "+" : ""}${verdict.touchMargin50.toFixed(1)} V`,
      status: verdict.hasFatalErrors ? "INVALID" : verdict.touchSafe50 ? "PASS" : "FAIL",
    },
    {
      criterion: "Step Voltage Check",
      bodyWeightLabel: "50 kg",
      calculatedLabel: `${step8.Es.toFixed(2)} V`,
      limitLabel: `<= ${step3.Estep50.toFixed(2)} V`,
      marginLabel: `${verdict.stepMargin50 >= 0 ? "+" : ""}${verdict.stepMargin50.toFixed(1)} V`,
      status: verdict.hasFatalErrors ? "INVALID" : verdict.stepSafe50 ? "PASS" : "FAIL",
    },
    {
      criterion: "Mesh / Touch Voltage Check",
      bodyWeightLabel: "70 kg",
      calculatedLabel: `${step8.Em.toFixed(2)} V`,
      limitLabel: `<= ${step3.Etouch70.toFixed(2)} V`,
      marginLabel: `${verdict.touchMargin70 >= 0 ? "+" : ""}${verdict.touchMargin70.toFixed(1)} V`,
      status: verdict.hasFatalErrors ? "INVALID" : verdict.touchSafe70 ? "PASS" : "FAIL",
    },
    {
      criterion: "Step Voltage Check",
      bodyWeightLabel: "70 kg",
      calculatedLabel: `${step8.Es.toFixed(2)} V`,
      limitLabel: `<= ${step3.Estep70.toFixed(2)} V`,
      marginLabel: `${verdict.stepMargin70 >= 0 ? "+" : ""}${verdict.stepMargin70.toFixed(1)} V`,
      status: verdict.hasFatalErrors ? "INVALID" : verdict.stepSafe70 ? "PASS" : "FAIL",
    },
    {
      criterion: "Grid Resistance Target Guideline",
      bodyWeightLabel: "Substation",
      calculatedLabel: `${step5.Rg.toFixed(4)} Ω`,
      limitLabel: "<= 1.0000 Ω",
      marginLabel: `${(1 - step5.Rg) >= 0 ? "+" : ""}${(1 - step5.Rg).toFixed(3)} Ω`,
      status: step5.isBelowTarget ? "PASS" : "CAUTION",
    },
  ];

  const rodRows: EarthmatRodMatrixRow[] = [rodComparison.withoutRods, rodComparison.withRods].map((r) => ({
    label: r.label,
    ltM: r.LT_m.toFixed(0),
    rgOhm: r.Rg_ohm.toFixed(4),
    gprV: r.GPR_V.toFixed(0),
    kii: r.Kii.toFixed(3),
    km: r.Km.toFixed(4),
    lmM: r.Lm_m.toFixed(1),
    emV: r.Em_V.toFixed(2),
    lsM: r.Ls_m.toFixed(1),
    esV: r.Es_V.toFixed(2),
    status50Kg: r.touchSafe50 && r.stepSafe50 ? "PASS" : "MODIFY",
    status70Kg: r.touchSafe70 && r.stepSafe70 ? "PASS" : "MODIFY",
  }));

  const mitigations: ReportMitigationOption[] = (recommendations ?? []).map((rec) => ({
    typeLabel: rec.type.replace(/_/g, " "),
    description: rec.description,
    summaryMetrics:
      rec.type === "INCREASE_CONDUCTOR" && rec.result.effectiveArea_mm2 !== undefined
        ? `Eff Area = ${rec.result.effectiveArea_mm2.toFixed(1)} mm², Rg = ${rec.result.Rg.toFixed(3)} Ω`
        : `Rg = ${rec.result.Rg.toFixed(3)} Ω, Em = ${rec.result.Em.toFixed(1)} V, Es = ${rec.result.Es.toFixed(1)} V`,
    isSafeForWeight: rec.result.isSafeForWeight,
  }));

  const warningsData: ReportWarningsData = {
    fatalErrors: verdict.fatalErrors,
    warnings: [
      ...(faultLink?.isStale && faultLink.staleMessage ? [faultLink.staleMessage] : []),
      ...(faultLink?.voltageMismatchNote ? [faultLink.voltageMismatchNote] : []),
      ...verdict.warnings,
    ],
    reasons: verdict.reasons,
    mitigations,
  };

  const verificationRows: ReportVerificationRow[] = traceRows.map((row) => ({
    key: row.key,
    name: row.name,
    symbol: row.symbol,
    computedValue: row.value !== null ? String(row.value) : "N/A",
    unit: row.unit,
    applicable: row.applicable,
    refId: row.clauseRef,
    verification: row.verification,
  }));

  return {
    meta,
    inputGroups,
    steps,
    complianceRows,
    rodRows,
    warningsData,
    verificationRows,
  };
}
