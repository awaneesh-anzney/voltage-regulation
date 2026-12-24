import {
  REACTOR_PLATE_MATERIALS,
  TERMINAL_TEMP_LIMITS_C,
  type ReactorClearanceResult,
} from "@/lib/reactorClearanceEngine";
import { REACTOR_CLEARANCES_REGISTRY } from "@/lib/registries/reactorClearancesRegistry";
import type {
  ReportDocumentMeta,
  ReportInputGroup,
  ReportStepCalculation,
  ReportVerificationRow,
  ReportWarningsData,
} from "./reportTypes";

export interface ReactorComplianceMatrixRow {
  category: string;
  criterion: string;
  requiredOrLimit: string;
  providedOrComputed: string;
  status: "PASS" | "FAIL" | "WARNING" | "CAUTION";
}

export interface ReactorReportData {
  meta: ReportDocumentMeta;
  inputGroups: ReportInputGroup[];
  steps: ReportStepCalculation[];
  clearanceAuditRows: ReactorComplianceMatrixRow[];
  groundingAuditRows: ReactorComplianceMatrixRow[];
  warningsData: ReportWarningsData;
  verificationRows: ReportVerificationRow[];
}

export function buildReactorReportData(
  results: ReactorClearanceResult,
  metaOverrides?: Partial<ReportDocumentMeta>
): ReactorReportData {
  const {
    inputs,
    reactance_ohm,
    reactivePower_Mvar_singlePhase,
    strayField,
    eddyLoss,
    loopCurrent,
    clearances,
    connection,
    grounding,
    traceRows,
    worstCaseVerification,
  } = results;

  const isRepro = inputs.calculationMode === "reproduction";
  const plateSpec = REACTOR_PLATE_MATERIALS[inputs.plateMaterial];
  const terminalSpec = TERMINAL_TEMP_LIMITS_C[inputs.terminalPlating];

  const overallVerdictTone: ReportDocumentMeta["overallVerdictTone"] =
    results.overallStatus === "FAIL" ? "fail" : "pass";

  const overallVerdictLabel =
    results.overallStatus === "FAIL"
      ? "NON-COMPLIANT — REDESIGN REQUIRED"
      : results.overallStatus === "WARNING"
      ? "COMPLIANT (WITH WARNINGS)"
      : "COMPLIANT (ALL CHECKS PASS)";

  const modeLabel = isRepro
    ? "PDF / Benchmark Reproduction Mode"
    : "Rigorous Physics Mode";

  const meta: ReportDocumentMeta = {
    title: "Air-Core Reactor Clearances, Eddy Losses & Grounding Report",
    subtitle: `${inputs.nominalVoltageKv} kV · ${inputs.frequency_Hz} Hz · ${inputs.ratedCurrent_A} A · OD ${inputs.outerDiameter_m} m / ID ${inputs.innerDiameter_m} m / L_w ${inputs.windingLength_m} m`,
    projectName:
      metaOverrides?.projectName ||
      `${inputs.nominalVoltageKv} kV Air-Core Reactor Installation Study`,
    docNumber:
      metaOverrides?.docNumber ||
      `GI-RC-${Math.round(inputs.nominalVoltageKv)}KV-001`,
    revision: metaOverrides?.revision || "0",
    dateStr: metaOverrides?.dateStr || new Date().toLocaleDateString("en-GB"),
    preparedBy: metaOverrides?.preparedBy || "GridIntel Engineer",
    checkedBy: metaOverrides?.checkedBy || "Lead Electrical Engineer",
    approvedBy: metaOverrides?.approvedBy || "Pending Review",
    solverModeLabel: modeLabel,
    standardBasisLabel:
      "Trench Technical Paper / IEEE C57.16 / IEC 60076-6 / CEA Schedule-2",
    worstCaseVerification,
    overallVerdictLabel,
    overallVerdictTone,
  };

  const fmtToken = (raw: string) =>
    raw
      .split("_")
      .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
      .join(" ");

  const inputGroups: ReportInputGroup[] = [
    {
      groupTitle: "1.1 Air-Core Reactor Electrical & Physical Geometry",
      rows: [
        {
          parameter: "Reactor Application & Nominal Voltage",
          symbol: "Type / V_n",
          value: `${fmtToken(inputs.reactorType)} / ${inputs.nominalVoltageKv}`,
          unit: "kV",
        },
        {
          parameter: "System Frequency, Rated Current & Inductance",
          symbol: "f / I_rated / L",
          value: `${inputs.frequency_Hz} Hz / ${inputs.ratedCurrent_A} A / ${inputs.inductance_mH} mH`,
          unit: "-",
        },
        {
          parameter: "Winding Outer / Inner Diameter & Axial Length",
          symbol: "OD / ID / L_w",
          value: `${inputs.outerDiameter_m} / ${inputs.innerDiameter_m} / ${inputs.windingLength_m}`,
          unit: "m",
        },
        {
          parameter: "Effective Winding Turns & Query Point (d_surf, θ)",
          symbol: "n / d_surf / θ",
          value: `${inputs.turns_n} turns / ${inputs.fieldCheckSurfaceDistance_m} m / ${inputs.fieldAngleTheta_deg}°`,
          unit: "-",
        },
        {
          parameter: "Site Clearances (Non-Loop / Loop / Below / Above)",
          symbol: "Site Clear.",
          value: `${inputs.actualRadialNonLoop_m} / ${inputs.actualRadialLoop_m} / ${inputs.actualVerticalBelow_m} / ${inputs.actualVerticalAbove_m}`,
          unit: "m",
          notes: inputs.isFenced
            ? "Fenced installation"
            : `Unfenced base insulator elevation: ${inputs.baseInsulatorBottomHeight_m} m`,
        },
      ],
    },
    {
      groupTitle: "1.2 Metallic Eddy Heating, Loop Geometry & Connection Inputs",
      rows: [
        {
          parameter: "Metallic Plate Material & Dimensions",
          symbol: "Mat / d × h",
          value: `${plateSpec.label} (${inputs.plateThickness_mm} mm × ${inputs.plateHeight_mm} mm)`,
          unit: "-",
        },
        {
          parameter: "Reference Peak Magnetic Field for Plate Check",
          symbol: "B_peak,eddy",
          value: `${inputs.eddyFieldPeak_mT}`,
          unit: "mT",
        },
        {
          parameter: "Parallel Lead Loop (B_rms, Length, Spacing, OD, R_dc)",
          symbol: "Loop Inputs",
          value: `${inputs.loopRadialField_mT_rms} mT / ${inputs.loopLength_m} m / ${inputs.loopCableSpacing_m} m / ${inputs.loopCableOD_mm} mm / ${inputs.loopCableDcRes_mOhm_km} mΩ/km`,
          unit: "-",
        },
        {
          parameter: "Terminal Plating, Ambient & Connector Geometry",
          symbol: "Term / Flag / Off.",
          value: `${terminalSpec.label} @ ${inputs.ambientTemp_C}°C · Flag ${inputs.connectorFlagThickness_mm} mm · Offset ${inputs.jointOffsetFromWinding_mm} mm`,
          unit: "-",
        },
        {
          parameter: "Lead Routing & Provided Conductor Area",
          symbol: "Route / Prov.",
          value: `${fmtToken(inputs.leadRouting)} (${inputs.connectionMedium === "cable" ? `${inputs.providedCableTotal_MCM} MCM` : `${inputs.providedBusbarArea_mm2} mm²`})`,
          unit: "-",
        },
        {
          parameter: "Support Stand, Rebar Grid & Fence Mitigation",
          symbol: "Grounding Scheme",
          value: `${fmtToken(inputs.supportGrounding)} / ${fmtToken(inputs.rebarMitigation)} / ${fmtToken(inputs.fenceMitigation)} (${inputs.fenceGroundInterval_m} m)`,
          unit: "-",
        },
      ],
    },
  ];

  const steps: ReportStepCalculation[] = [
    {
      stepNumber: "RC-1",
      title: "Reactor Electrical Reactance (X_L), Single-Phase Rating (Q_1φ) & Coil Build (D_mean, T)",
      formula:
        "X_L = 2·π·f·L,  Q_1φ = I²·X_L × 10^-6,  D_mean = (OD + ID)/2,  T = (OD - ID)/2",
      substitution: `f=${inputs.frequency_Hz} Hz, L=${inputs.inductance_mH} mH, I=${inputs.ratedCurrent_A} A ⇒ X_L=${reactance_ohm.toFixed(3)} Ω, Q_1φ=${reactivePower_Mvar_singlePhase.toFixed(2)} Mvar; OD=${inputs.outerDiameter_m} m, ID=${inputs.innerDiameter_m} m ⇒ D_mean=${strayField.meanDiameter_m.toFixed(3)} m, T=${strayField.radialBuild_T_m.toFixed(3)} m`,
      resultLabel: "Reactance X_L / Single-Phase Mvar",
      resultValue: `${reactance_ohm.toFixed(3)} Ω / ${reactivePower_Mvar_singlePhase.toFixed(2)} Mvar`,
      unit: "-",
      status: "INFO",
      refId: REACTOR_CLEARANCES_REGISTRY.reactorVentilationClearance,
      verification: "VERIFIED",
    },
    {
      stepNumber: "RC-2",
      title: "Stray Magnetic Flux Density (|B|_rms, |B|_peak) & Far-Field Dipole Validity Check",
      formula:
        "|B| = (μ_0·n·I·D_mean²) / (8·r³) · √(sin²θ + cos²θ/4)   [Valid for L_w < 3·D_mean & r > 3·D_mean]",
      substitution: `n=${inputs.turns_n}, I=${inputs.ratedCurrent_A} A, D_mean=${strayField.meanDiameter_m.toFixed(3)} m, r=${strayField.r_center_m.toFixed(3)} m, f(θ)=${strayField.f_theta.toFixed(4)} ⇒ L_w/D=${strayField.LwOverD.toFixed(2)}, r/D=${strayField.rOverD.toFixed(2)} [${strayField.dipoleValidityStatus}]; |B|_rms=${strayField.B_rms_mT.toFixed(3)} mT, B_MC1=${strayField.B_at_MC1_mT.toFixed(2)} mT, B_MC2=${strayField.B_at_MC2_mT.toFixed(2)} mT`,
      resultLabel: "Stray Flux |B|_rms / |B|_peak",
      resultValue: `${strayField.B_rms_mT.toFixed(3)} / ${strayField.B_peak_mT.toFixed(3)}`,
      unit: "mT",
      status: strayField.isFarFieldValid ? "INFO" : "CAUTION",
      refId: strayField.isFarFieldValid
        ? REACTOR_CLEARANCES_REGISTRY.reactorFarFieldDipole
        : REACTOR_CLEARANCES_REGISTRY.reactorNearFieldGuard,
      verification: strayField.isFarFieldValid ? "VERIFIED" : "APPROXIMATE",
    },
    {
      stepNumber: "RC-3",
      title: "Skin Penetration Depth (δ) & Specific Non-Magnetic Plate Eddy Loss (p)",
      formula:
        "δ = √[2 / (ω·κ·μ_0·μ_r)],  γ = d / δ,  p = (B_peak²·γ³·h) / (6·μ_0²·κ·δ)",
      substitution: `κ=${eddyLoss.conductivity_MS_m} MS/m, μ_r=${eddyLoss.muRelative}, f=${inputs.frequency_Hz} Hz ⇒ δ=${eddyLoss.skinDepth_mm.toFixed(2)} mm; d=${inputs.plateThickness_mm} mm, h=${inputs.plateHeight_mm} mm ⇒ γ=${eddyLoss.gamma.toFixed(3)}, B_peak=${inputs.eddyFieldPeak_mT} mT ⇒ p=${eddyLoss.specificEddyLoss_W_m.toFixed(2)} W/m`,
      resultLabel: "Skin Depth δ / Specific Eddy Loss p",
      resultValue: `${eddyLoss.skinDepth_mm.toFixed(2)} mm / ${eddyLoss.specificEddyLoss_W_m.toFixed(1)} W/m`,
      unit: "-",
      status: eddyLoss.isThinPlateValid ? "INFO" : "CAUTION",
      refId: REACTOR_CLEARANCES_REGISTRY.reactorEddyLossThinPlate,
      verification: eddyLoss.isThinPlateValid ? "VERIFIED" : "APPROXIMATE",
    },
    {
      stepNumber: "RC-4",
      title: "Closed-Loop Induced EMF, Loop Impedance, Circulating Current & 2f Vibration",
      formula:
        "EMF = ω·B_rms·A_loop,  L_loop = (μ_0/π)·ln(s/r_c)·l,  Z_loop = √(R² + X²),  I_loop = EMF / Z_loop,  f_mech = 2·f",
      substitution: `A_loop=${loopCurrent.loopArea_m2.toFixed(4)} m², B_rms=${inputs.loopRadialField_mT_rms} mT ⇒ EMF=${loopCurrent.inducedEmf_V_rms.toFixed(3)} V_rms; R_loop=${loopCurrent.R_loop_ohm.toFixed(6)} Ω, L_loop=${loopCurrent.L_loop_uH.toFixed(3)} µH, X_loop=${loopCurrent.X_loop_ohm.toFixed(6)} Ω, Z_loop=${loopCurrent.Z_loop_ohm.toFixed(6)} Ω ⇒ I_analytical=${loopCurrent.analyticalLoopCurrent_A_rms.toFixed(1)} A_rms; Selected (${inputs.leadRouting}): ${loopCurrent.effectiveCurrentForSelectedRouting_A_rms.toFixed(1)} A_rms${loopCurrent.mockupTangentialBenchmark_A_rms !== null ? ` [Benchmark Tangential: ${loopCurrent.mockupTangentialBenchmark_A_rms} A / Radial: ${loopCurrent.mockupRadialBenchmark_A_rms} A]` : ""}`,
      resultLabel: "Effective Loop Current / 2f Vibration",
      resultValue: `${loopCurrent.effectiveCurrentForSelectedRouting_A_rms.toFixed(1)} A_rms / ${loopCurrent.mechanicalVibrationFreq_Hz} Hz`,
      unit: "-",
      status:
        inputs.leadRouting === "tangential_loop"
          ? "FAIL"
          : inputs.leadRouting === "opposite_sides"
          ? "CAUTION"
          : "PASS",
      refId: REACTOR_CLEARANCES_REGISTRY.reactorLoopInductanceModel,
      verification: "ANALYTICAL_DERIVATION",
    },
    {
      stepNumber: "RC-5",
      title: "Magnetic Clearances (MC1, MC2), Ventilation (1.5T) vs CEA Electrical Clearances",
      formula:
        "MC1 = 0.5·OD,  MC2 = 1.0·OD,  Vent = 1.5·T,  Gov_loop = max(CEA_PG, MC2),  Gov_below = max(1.5·T, MC2)",
      substitution: `OD=${inputs.outerDiameter_m} m, T=${strayField.radialBuild_T_m.toFixed(3)} m ⇒ MC1=${clearances.MC1_m.toFixed(2)} m, MC2=${clearances.MC2_m.toFixed(2)} m, 1.5T=${clearances.ventilation_1_5T_m.toFixed(2)} m; CEA ${clearances.ceaSpec.systemVoltageKv} kV P-G=${clearances.electricalPg_m.toFixed(2)} m (P-P=${clearances.electricalPp_m.toFixed(2)} m) ⇒ Gov Non-Loop=${clearances.governingRadialNonLoop_m.toFixed(2)} m, Gov Loop=${clearances.governingRadialLoop_m.toFixed(2)} m [${clearances.governingDriver}], Gov Below=${clearances.governingVerticalBelow_m.toFixed(2)} m`,
      resultLabel: "Governing Radial Loop Envelope",
      resultValue: `${clearances.governingRadialLoop_m.toFixed(2)} m (${clearances.governingDriver})`,
      unit: "-",
      status:
        !clearances.radialLoopOk || !clearances.personnelElevationOk
          ? "FAIL"
          : !clearances.radialNonLoopOk ||
            !clearances.verticalBelowOk ||
            !clearances.verticalAboveOk
          ? "CAUTION"
          : "PASS",
      refId: REACTOR_CLEARANCES_REGISTRY.reactorMagneticMc1Mc2,
      verification: "VERIFIED",
    },
    {
      stepNumber: "RC-6",
      title: "Terminal Thermal Rating, Flag Geometry & Heat-Sink Ampacity Sizing",
      formula:
        "ΔT_allow = T_max - T_amb,  Cable_req = 2·I_rated [MCM],  Bus_req = I_rated / 0.775 [mm²] (500 A/in²)",
      substitution: `${terminalSpec.label} (T_max=${connection.terminalMaxTemp_C}°C, Ref ΔT=${connection.terminalMaxRise_C} K, Allowable @ ${inputs.ambientTemp_C}°C = ${connection.effectiveAllowableRise_C.toFixed(0)} K); Flag=${inputs.connectorFlagThickness_mm} mm (optimal ~${connection.estimatedFlagOptimalThickness_mm} mm), Offset=${inputs.jointOffsetFromWinding_mm} mm; Cable req=${connection.requiredCable_MCM.toFixed(0)} MCM (${connection.requiredCable_mm2.toFixed(0)} mm² vs ${inputs.providedCableTotal_MCM} MCM) | Bus req=${connection.requiredBusbar_mm2.toFixed(0)} mm² (${connection.requiredBusbar_in2.toFixed(2)} in² vs ${inputs.providedBusbarArea_mm2} mm²)`,
      resultLabel: "Heat-Sink Ampacity & Flag Audit",
      resultValue: `${connection.isAmpacityHeatSinkOk ? "AMPACITY PASS" : "AMPACITY FAIL"} · Flag ${connection.isFlagThicknessOk ? "OK" : "THICK"} · Offset ${connection.isJointOffsetOk ? "OK" : "SHORT"}`,
      unit: "-",
      status:
        connection.isAmpacityHeatSinkOk &&
        connection.isFlagThicknessOk &&
        connection.isJointOffsetOk &&
        connection.isOrientationOk &&
        connection.isLeadRoutingOk
          ? "PASS"
          : "CAUTION",
      refId: REACTOR_CLEARANCES_REGISTRY.reactorHeatSinkAmpacity,
      verification: "VERIFIED",
    },
    {
      stepNumber: "RC-7",
      title: "Support Stand Grounding, Foundation Rebar Mitigation & Fence Sectionalizing",
      formula:
        "Support: Single-Point Star / Open Daisy-Chain; Rebar: ≥ MC2 or Non-Conductive Break; Fence: Sectionalized 5–15 m",
      substitution: `Support=${inputs.supportGrounding} (${grounding.isSupportGroundingOk ? "OK" : "FAIL"}), Rebar=${inputs.rebarMitigation} (${grounding.isRebarMitigationOk ? "OK" : "FAIL"}), Fence=${inputs.fenceMitigation} @ ${inputs.fenceGroundInterval_m} m (${grounding.isFenceMitigationOk ? "OK" : "CHECK"})`,
      resultLabel: "Grounding & Structural Checklist",
      resultValue: grounding.overallChecklistPass ? "COMPLIANT" : "ACTION REQUIRED",
      unit: "-",
      status:
        !grounding.isSupportGroundingOk || !grounding.isRebarMitigationOk
          ? "FAIL"
          : !grounding.isFenceMitigationOk
          ? "CAUTION"
          : "PASS",
      refId: REACTOR_CLEARANCES_REGISTRY.reactorSupportGrounding,
      verification: "VERIFIED",
    },
  ];

  const clearanceAuditRows: ReactorComplianceMatrixRow[] = [
    {
      category: "Magnetic (Open Metal)",
      criterion: "Radial Clearance to Open Non-Loop Metal (max CEA P-G, MC1)",
      requiredOrLimit: `${clearances.governingRadialNonLoop_m.toFixed(2)} m (MC1=${clearances.MC1_m.toFixed(2)} m)`,
      providedOrComputed: `${inputs.actualRadialNonLoop_m.toFixed(2)} m`,
      status: clearances.radialNonLoopOk ? "PASS" : "WARNING",
    },
    {
      category: "Magnetic (Closed Loop)",
      criterion: "Radial Clearance to Closed Conductive Loops (max CEA P-G, MC2)",
      requiredOrLimit: `${clearances.governingRadialLoop_m.toFixed(2)} m (MC2=${clearances.MC2_m.toFixed(2)} m)`,
      providedOrComputed: `${inputs.actualRadialLoop_m.toFixed(2)} m`,
      status: clearances.radialLoopOk ? "PASS" : "FAIL",
    },
    {
      category: "Vertical Below Coil",
      criterion: "Max of Ventilation 1.5T and Magnetic Loop MC2",
      requiredOrLimit: `${clearances.governingVerticalBelow_m.toFixed(2)} m (1.5T=${clearances.ventilation_1_5T_m.toFixed(2)} m)`,
      providedOrComputed: `${inputs.actualVerticalBelow_m.toFixed(2)} m`,
      status: clearances.verticalBelowOk ? "PASS" : "WARNING",
    },
    {
      category: "Vertical Above Coil",
      criterion: "Overhead Structural Clearance >= MC2",
      requiredOrLimit: `${clearances.MC2_m.toFixed(2)} m`,
      providedOrComputed: `${inputs.actualVerticalAbove_m.toFixed(2)} m`,
      status: clearances.verticalAboveOk ? "PASS" : "WARNING",
    },
    {
      category: "Personnel Safety",
      criterion: inputs.isFenced
        ? "Fenced Compound Perimeter Access Control"
        : "Unfenced Live Base Insulator Elevation",
      requiredOrLimit: inputs.isFenced
        ? "Fenced (Exempt from 2.60 m)"
        : `>= ${clearances.unfencedMinBaseHeight_m.toFixed(2)} m`,
      providedOrComputed: `${inputs.baseInsulatorBottomHeight_m.toFixed(2)} m`,
      status: clearances.personnelElevationOk ? "PASS" : "FAIL",
    },
  ];

  const groundingAuditRows: ReactorComplianceMatrixRow[] = [
    {
      category: "Heat-Sink Ampacity",
      criterion:
        inputs.connectionMedium === "cable"
          ? "Cable Cross-Section >= 2 × I_rated [MCM]"
          : "Bus-Bar Cross-Section (J <= 0.775 A/mm²)",
      requiredOrLimit:
        inputs.connectionMedium === "cable"
          ? `${connection.requiredCable_MCM.toFixed(0)} MCM (${connection.requiredCable_mm2.toFixed(0)} mm²)`
          : `${connection.requiredBusbar_mm2.toFixed(0)} mm² (${connection.requiredBusbar_in2.toFixed(2)} in²)`,
      providedOrComputed:
        inputs.connectionMedium === "cable"
          ? `${inputs.providedCableTotal_MCM} MCM`
          : `${inputs.providedBusbarArea_mm2} mm²`,
      status: connection.isAmpacityHeatSinkOk ? "PASS" : "WARNING",
    },
    {
      category: "Connector Flag",
      criterion: "Vertical In-Plane Orientation & Thickness <= 12.7 mm",
      requiredOrLimit: "Vertical / <= 12.7 mm",
      providedOrComputed: `${inputs.connectorVerticalInPlane ? "Vertical" : "Out-of-plane"} / ${inputs.connectorFlagThickness_mm} mm`,
      status:
        connection.isOrientationOk && connection.isFlagThicknessOk
          ? "PASS"
          : "WARNING",
    },
    {
      category: "Joint & Lead Routing",
      criterion: "Offset >= 200 mm & Radial Axially-Stacked Leads",
      requiredOrLimit: ">= 200 mm / Radial Axial Stack",
      providedOrComputed: `${inputs.jointOffsetFromWinding_mm} mm / ${inputs.leadRouting}`,
      status:
        inputs.leadRouting === "tangential_loop"
          ? "FAIL"
          : connection.isJointOffsetOk && connection.isLeadRoutingOk
          ? "PASS"
          : "WARNING",
    },
    {
      category: "Support Stand Grounding",
      criterion: "Single-Point Star or Open Daisy-Chain (No Closed Ring)",
      requiredOrLimit: "Open / Star Topology",
      providedOrComputed: inputs.supportGrounding,
      status: grounding.isSupportGroundingOk ? "PASS" : "FAIL",
    },
    {
      category: "Foundation Rebar & Fence",
      criterion: "Broken Rebar Loops & Sectionalized Fence (5–15 m)",
      requiredOrLimit: "No Unmitigated Loop / 5–15 m",
      providedOrComputed: `${inputs.rebarMitigation} / ${inputs.fenceMitigation} (${inputs.fenceGroundInterval_m} m)`,
      status: !grounding.isRebarMitigationOk
        ? "FAIL"
        : !grounding.isFenceMitigationOk
        ? "WARNING"
        : "PASS",
    },
  ];

  const failureReasons: string[] = [];
  if (!clearances.radialLoopOk) {
    failureReasons.push(
      `Closed-loop radial clearance (${inputs.actualRadialLoop_m.toFixed(2)} m) is below governing requirement (${clearances.governingRadialLoop_m.toFixed(2)} m).`
    );
  }
  if (!clearances.personnelElevationOk) {
    failureReasons.push(
      `Unfenced reactor base insulator height (${inputs.baseInsulatorBottomHeight_m.toFixed(2)} m) is below ${clearances.unfencedMinBaseHeight_m.toFixed(2)} m minimum.`
    );
  }
  if (inputs.leadRouting === "tangential_loop") {
    failureReasons.push(
      `Tangential closed-loop lead routing induces ${loopCurrent.effectiveCurrentForSelectedRouting_A_rms.toFixed(0)} A_rms circulating current; re-route leads radially.`
    );
  }
  if (!grounding.isSupportGroundingOk) {
    failureReasons.push(
      "Support stand closed-ring grounding creates heavy induced loop currents; convert to single-point star or open daisy-chain."
    );
  }
  if (!grounding.isRebarMitigationOk) {
    failureReasons.push(
      "Foundation rebar forms an unmitigated closed metallic loop inside reactor field; enforce MC2 separation or electrically isolate bar intersections."
    );
  }

  const warningsData: ReportWarningsData = {
    fatalErrors: [],
    warnings: results.warnings,
    reasons: failureReasons,
    mitigations: [],
  };

  const verificationRows: ReportVerificationRow[] = traceRows.map((row) => ({
    key: row.key,
    name: row.name,
    symbol: row.symbol,
    computedValue: row.value !== null ? row.value.toFixed(4) : "N/A",
    unit: row.unit,
    applicable: row.applicable,
    refId: row.clauseRef,
    verification: row.verification,
  }));

  return {
    meta,
    inputGroups,
    steps,
    clearanceAuditRows,
    groundingAuditRows,
    warningsData,
    verificationRows,
  };
}
