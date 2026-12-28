import type {
  Ieee998TargetResult,
  LightningUnifiedResult,
} from "@/lib/lightningProtectionEngine";
import { LIGHTNING_PROTECTION_REGISTRY } from "@/lib/registries/lightningProtectionRegistry";
import type { VerificationTag } from "@/lib/types/verification";
import type {
  ReportDocumentMeta,
  ReportInputGroup,
  ReportStepCalculation,
  ReportVerificationRow,
  ReportWarningsData,
} from "./reportTypes";

export interface LightningTargetMatrixRow {
  id: string;
  name: string;
  bundleDesc: string;
  heightM: string;
  r0M: string;
  rcM: string;
  zsOhm: string;
  isKa: string;
  strikeDistM: string;
  maxSpacingM: string;
  actualSpacingM: string;
  marginM: string;
  outerReachM: string;
  fourMastCenter: string;
  status: "PROTECTED" | "UNPROTECTED";
}

export interface LightningBuildingSummaryRow {
  parameter: string;
  symbol: string;
  value: string;
  unit: string;
  status: string;
}

export interface LightningReportData {
  meta: ReportDocumentMeta;
  inputGroups: ReportInputGroup[];
  steps: ReportStepCalculation[];
  targetRows: LightningTargetMatrixRow[];
  buildingSummaryRows: LightningBuildingSummaryRow[];
  warningsData: ReportWarningsData;
  verificationRows: ReportVerificationRow[];
}

export function buildLightningReportData(
  results: LightningUnifiedResult,
  metaOverrides?: Partial<ReportDocumentMeta>
): LightningReportData {
  const { ieee998, iec62305, traceRows, overallWorstCaseVerification } = results;
  const isRepro =
    ieee998.inputs.calculationMode === "reproduction" ||
    iec62305.inputs.calculationMode === "reproduction";

  const buildingRiskSafe =
    !iec62305.isProtectionStrictlyRequired ||
    iec62305.R1_withAppliedLps <= iec62305.inputs.tolerableRisk_RT;
  const overallPass = ieee998.allTargetsProtected && buildingRiskSafe;

  const overallVerdictTone: ReportDocumentMeta["overallVerdictTone"] = overallPass
    ? "pass"
    : "fail";

  const overallVerdictLabel = !ieee998.allTargetsProtected
    ? "UNPROTECTED TARGET(S) — REDESIGN SHIELDING"
    : !buildingRiskSafe
    ? "BUILDING RISK EXCEEDS R_T — UPGRADE LPS"
    : iec62305.isProtectionStrictlyRequired
    ? "SWITCHYARD PROTECTED · LPS MANDATORY"
    : "SWITCHYARD PROTECTED · BUILDING COMPLIANT";

  const modeLabel = isRepro
    ? "PDF / EPC Reproduction Mode"
    : "Rigorous Physics Mode";

  const meta: ReportDocumentMeta = {
    title: "Direct Stroke Lightning Protection (DSLP) & Risk Report",
    subtitle: `${ieee998.inputs.nominalVoltageKv} kV Switchyard (BIL: ${ieee998.inputs.bil_kV} kV, H_eff: ${ieee998.effectiveShieldHeight_m.toFixed(2)} m) · ${iec62305.inputs.buildingName}`,
    projectName:
      metaOverrides?.projectName ||
      `${ieee998.inputs.nominalVoltageKv} kV Switchyard & Control Building DSLP Study`,
    docNumber:
      metaOverrides?.docNumber ||
      `GI-LP-${Math.round(ieee998.inputs.nominalVoltageKv)}KV-001`,
    revision: metaOverrides?.revision || "0",
    dateStr: metaOverrides?.dateStr || new Date().toLocaleDateString("en-GB"),
    preparedBy: metaOverrides?.preparedBy || "GridIntel Engineer",
    checkedBy: metaOverrides?.checkedBy || "Lead Electrical Engineer",
    approvedBy: metaOverrides?.approvedBy || "Pending Review",
    solverModeLabel: modeLabel,
    standardBasisLabel: "IEEE Std 998-1996 / IEC 62305-2 / IEC 62305-3",
    worstCaseVerification: overallWorstCaseVerification,
    overallVerdictLabel,
    overallVerdictTone,
  };

  const inputGroups: ReportInputGroup[] = [
    {
      groupTitle: "1.1 IEEE Std 998 Outdoor Switchyard Shielding Inputs",
      rows: [
        {
          parameter: "System Nominal Voltage & Rated BIL",
          symbol: "V_n / V_c (BIL)",
          value: `${ieee998.inputs.nominalVoltageKv} / ${ieee998.inputs.bil_kV}`,
          unit: "kV",
        },
        {
          parameter: "Limiting Corona Field Gradient",
          symbol: "E_0",
          value: `${ieee998.inputs.limitingCoronaGradient_kV_m}`,
          unit: "kV/m",
        },
        {
          parameter: "Shielding System & Protection Factor",
          symbol: "System / k",
          value: `${ieee998.inputs.shieldingType === "lightning_masts" ? "Lightning Masts" : "Overhead Shield Wires"} (k = ${ieee998.kFactorUsed.toFixed(2)})`,
          unit: "-",
        },
        {
          parameter: "Shield Height at Support, Sag & Effective Height",
          symbol: "H / H_sag / H_eff",
          value: `${ieee998.inputs.shieldHeight_m.toFixed(2)} / ${ieee998.inputs.shieldMidSpanSag_m.toFixed(2)} / ${ieee998.effectiveShieldHeight_m.toFixed(2)}`,
          unit: "m",
        },
        {
          parameter: "Evaluated Switchyard Target Zones",
          symbol: "N_targets",
          value: `${ieee998.targetResults.length}`,
          unit: "Nos",
        },
      ],
    },
    {
      groupTitle: "1.2 IEC 62305 Control Building & Risk Assessment Inputs",
      rows: [
        {
          parameter: "Control Building Dimensions",
          symbol: "L × W × H",
          value: `${iec62305.inputs.length_m} × ${iec62305.inputs.width_m} × ${iec62305.inputs.height_m}`,
          unit: "m",
          notes: iec62305.inputs.buildingName,
        },
        {
          parameter: "Annual Thunderstorm Days",
          symbol: "T_D",
          value: `${iec62305.inputs.thunderstormDays_Td}`,
          unit: "days/yr",
        },
        {
          parameter: "Location & Surface Floor Contact Factors",
          symbol: "C_D / r_t",
          value: `${iec62305.CD} / ${iec62305.rt}`,
          unit: "-",
        },
        {
          parameter: "Fire Provision, Fire Risk, Hazard & Structure Loss",
          symbol: "r_p / r_f / h_z / L_F",
          value: `${iec62305.rp} / ${iec62305.rf} / ${iec62305.hz} / ${iec62305.LF}`,
          unit: "-",
        },
        {
          parameter: "Tolerable Life Risk & LPS Classes",
          symbol: "R_T / LPS",
          value: `${iec62305.inputs.tolerableRisk_RT.toExponential(1)} (Sel: ${iec62305.inputs.selectedLpsClass}, Applied: Class ${iec62305.appliedLpsClass})`,
          unit: "/yr",
        },
        {
          parameter: "Occupancy Factor & Optional Near-Structure Risk",
          symbol: "f_occ / R_M",
          value: `${iec62305.occupancyFactor.toFixed(3)} / ${iec62305.inputs.includeNearStructureRm ? "Enabled" : "Excluded"}`,
          unit: "-",
        },
      ],
    },
  ];

  const targetSteps: ReportStepCalculation[] = [];

  ieee998.targetResults.forEach((t: Ieee998TargetResult, index: number) => {
    const idxLabel = `RS-${index + 1}`;
    const isMultiBundle = t.target.nSubConductors > 2;
    const isTwinOrMulti = t.target.nSubConductors > 1;

    targetSteps.push({
      stepNumber: `${idxLabel}A`,
      title: `Bundle Equivalent & Corona Radii (${t.target.name})`,
      formula:
        "n=1: R_0=r;  n=2: R_0=√(r·l);  n≥3: R_0=(n·r·R_b^(n-1))^(1/n);  R_c·ln(2h/R_c)=V_c/E_0;  R'_c = R_0+R_c (bundle) | R_c (single)",
      substitution: `n=${t.target.nSubConductors}, d=${t.target.diameter_m} m (r=${t.r_metallic_m.toFixed(5)} m)${isTwinOrMulti ? `, l=${t.target.subConductorSpacing_m} m` : ""}, h=${t.target.heightAboveFgl_m} m, V_c=${ieee998.inputs.bil_kV} kV, E_0=${ieee998.inputs.limitingCoronaGradient_kV_m} kV/m ⇒ R_0=${t.R0_bundle_m.toFixed(6)} m, R_c=${t.Rc_corona_m.toFixed(6)} m, R'_c=${t.R_prime_c_m.toFixed(6)} m`,
      resultLabel: "Corona Radius R_c / Effective R'_c",
      resultValue: `${t.Rc_corona_m.toFixed(5)} / ${t.R_prime_c_m.toFixed(5)}`,
      unit: "m",
      status: t.Rc_converged ? "INFO" : "CAUTION",
      refId: isMultiBundle
        ? LIGHTNING_PROTECTION_REGISTRY.ieee998MultiBundleEqRadius
        : LIGHTNING_PROTECTION_REGISTRY.ieee998CoronaRadius,
      verification: isMultiBundle ? "ANALYTICAL_DERIVATION" : "VERIFIED",
      notes: !t.Rc_converged ? t.notes.join("; ") : undefined,
    });

    const isMast = ieee998.inputs.shieldingType === "lightning_masts";
    targetSteps.push({
      stepNumber: `${idxLabel}B`,
      title: `Surge Impedance, Allowable Stroke Current & Rolling Sphere Radius (${t.target.name})`,
      formula:
        "Z_s = 60·√[ln(2h/R'_c)·ln(2h/R_0)],  I_s = 2.2·BIL / Z_s,  S = 8·k·I_s^0.65",
      substitution: `h=${t.target.heightAboveFgl_m} m, R'_c=${t.R_prime_c_m.toFixed(5)} m, R_0=${t.R0_bundle_m.toFixed(5)} m ⇒ Z_s=${t.Zs_ohm.toFixed(4)} Ω; BIL=${ieee998.inputs.bil_kV} kV ⇒ I_s=${t.Is_kA.toFixed(4)} kA; k=${ieee998.kFactorUsed.toFixed(2)} ⇒ S=${t.S_strikeDistance_m.toFixed(4)} m`,
      resultLabel: "I_s / Strike Distance S",
      resultValue: `${t.Is_kA.toFixed(3)} kA / ${t.S_strikeDistance_m.toFixed(2)} m`,
      unit: "-",
      status: "INFO",
      refId: isMast
        ? LIGHTNING_PROTECTION_REGISTRY.ieee998MastProtectionFactor
        : LIGHTNING_PROTECTION_REGISTRY.ieee998StrikeDistanceRsm,
      verification: isMast ? "ANALYTICAL_DERIVATION" : "VERIFIED",
    });

    const hasFourMast = t.fourMastMaxProtectedHeight_m !== null;
    targetSteps.push({
      stepNumber: `${idxLabel}C`,
      title: `Rolling Sphere Shielding Spacing & Outer Zone Check (${t.target.name})`,
      formula:
        "D = H_eff - h,  E = S - D,  L = √(S² - E²),  X_max = 2·L,  Margin = X_max - X_actual",
      substitution: `H_eff=${t.effectiveShieldHeight_m.toFixed(2)} m, h=${t.target.heightAboveFgl_m.toFixed(2)} m ⇒ D=${t.D_verticalClearance_m.toFixed(3)} m, E=${t.E_sphereOffset_m.toFixed(4)} m, L=${t.L_halfSpan_m.toFixed(4)} m ⇒ X_max=${t.X_maxAllowableSpacing_m.toFixed(2)} m vs X_actual=${t.target.actualShieldSpacing_m.toFixed(2)} m (Margin: ${t.innerMargin_m.toFixed(2)} m); Outer reach at h = ${t.outerReachAtObjectHeight_m.toFixed(2)} m${hasFourMast ? `; 4-Mast bay max center height = ${t.fourMastMaxProtectedHeight_m!.toFixed(2)} m` : ""}`,
      resultLabel: "X_max vs Actual X · Target Status",
      resultValue: `${t.X_maxAllowableSpacing_m.toFixed(2)} vs ${t.target.actualShieldSpacing_m.toFixed(2)} m (${t.status})`,
      unit: "m",
      status: t.status === "PROTECTED" ? "PASS" : "FAIL",
      refId: hasFourMast
        ? LIGHTNING_PROTECTION_REGISTRY.ieee998MultiMastDiagonal
        : LIGHTNING_PROTECTION_REGISTRY.ieee998TwoShieldWiresGeo,
      verification: hasFourMast ? "ANALYTICAL_DERIVATION" : "VERIFIED",
    });
  });

  const lfReproApprox: VerificationTag =
    iec62305.worstCaseVerification === "APPROXIMATE" ? "APPROXIMATE" : "VERIFIED";

  const iecSteps: ReportStepCalculation[] = [
    {
      stepNumber: "IEC-1",
      title: "Ground Flash Density (N_G), Collection Area (A_D) & Dangerous Events (N_D)",
      formula:
        "N_G = 0.1·T_D,  A_D = (L·W) + 6·H·(L+W) + 9·π·H²,  N_D = N_G·A_D·C_D·10^-6",
      substitution: `T_D=${iec62305.inputs.thunderstormDays_Td} ⇒ N_G=${iec62305.NG_perKm2Yr.toFixed(2)} /km²/yr; L=${iec62305.inputs.length_m} m, W=${iec62305.inputs.width_m} m, H=${iec62305.inputs.height_m} m ⇒ A_D=${iec62305.AD_m2.toFixed(2)} m² (≈ ${iec62305.AD_rounded_m2} m²); C_D=${iec62305.CD} ⇒ N_D=${iec62305.ND_perYr.toFixed(6)} /yr${iec62305.inputs.includeNearStructureRm ? `; A_M=${iec62305.AM_m2.toFixed(0)} m², N_M=${iec62305.NM_perYr.toFixed(4)} /yr` : ""}`,
      resultLabel: "Collection Area A_D / Dangerous Events N_D",
      resultValue: `${iec62305.AD_m2.toFixed(2)} m² / ${iec62305.ND_perYr.toFixed(6)} /yr`,
      unit: "-",
      status: "INFO",
      refId: LIGHTNING_PROTECTION_REGISTRY.iec62305DangerousEventsNd,
      verification: "VERIFIED",
    },
    {
      stepNumber: "IEC-2",
      title: "Damage Probabilities (P_A, P_B) & Consequent Loss Factors (L_A, L_B)",
      formula:
        "L_A = r_t·L_T·(n_z/n_t)·(t_z/8760),  L_B = r_p·r_f·h_z·L_F·(n_z/n_t)·(t_z/8760)",
      substitution: `P_A=${iec62305.PA}, P_B=${iec62305.PB} (unprotected); r_t=${iec62305.rt}, L_T=${iec62305.LT}, f_occ=${iec62305.occupancyFactor.toFixed(4)} ⇒ L_A=${iec62305.LA.toExponential(4)}; r_p=${iec62305.rp}, r_f=${iec62305.rf}, h_z=${iec62305.hz}, L_F=${iec62305.LF} ⇒ L_B=${iec62305.LB.toExponential(4)}`,
      resultLabel: "Consequent Losses (L_A / L_B)",
      resultValue: `${iec62305.LA.toExponential(4)} / ${iec62305.LB.toExponential(4)}`,
      unit: "-",
      status: "INFO",
      refId:
        lfReproApprox === "APPROXIMATE"
          ? LIGHTNING_PROTECTION_REGISTRY.iec62305LfTableC8Mismatch
          : LIGHTNING_PROTECTION_REGISTRY.iec62305LossPhysicalLb,
      verification: lfReproApprox,
    },
    {
      stepNumber: "IEC-3",
      title: "Human Life Risk Evaluation (R_A, R_B, R_M & Total R_1 vs Tolerable R_T)",
      formula:
        "R_A = N_D·P_A·L_A,  R_B = N_D·P_B·L_B,  R_1 = R_A + R_B + R_M ≤ R_T",
      substitution: `R_A=${iec62305.RA.toExponential(4)}, R_B=${iec62305.RB.toExponential(4)}, R_M=${iec62305.RM.toExponential(4)} ⇒ R_1(unprotected)=${iec62305.R1_unprotected.toExponential(4)} vs R_T=${iec62305.inputs.tolerableRisk_RT.toExponential(1)}; R_1(Class ${iec62305.appliedLpsClass}, P_B=${iec62305.PB_applied})=${iec62305.R1_withAppliedLps.toExponential(4)}`,
      resultLabel: "Unprotected R_1 vs R_T",
      resultValue: `${iec62305.R1_unprotected.toExponential(4)} vs ${iec62305.inputs.tolerableRisk_RT.toExponential(1)}`,
      unit: "/yr",
      status: !iec62305.isProtectionStrictlyRequired
        ? "PASS"
        : iec62305.R1_withAppliedLps <= iec62305.inputs.tolerableRisk_RT
        ? "CAUTION"
        : "FAIL",
      refId: LIGHTNING_PROTECTION_REGISTRY.iec62305RiskComponentRx,
      verification: lfReproApprox,
      notes: iec62305.isProtectionStrictlyRequired
        ? `Strict LPS protection required (R_1 > R_T); applied Class ${iec62305.appliedLpsClass} lowers R_1 to ${iec62305.R1_withAppliedLps.toExponential(4)} /yr.`
        : `Unprotected risk R_1 ≤ R_T (${iec62305.inputs.tolerableRisk_RT.toExponential(1)} /yr): LPS not strictly mandated; precautionary Class ${iec62305.appliedLpsClass} specified.`,
    },
    {
      stepNumber: "IEC-4",
      title: "LPS Class Sizing, Roof Mesh & Minimum Down Conductors (N_dc)",
      formula: "Perimeter P = 2·(L + W),  N_dc = ceil(P / Spacing_class)",
      substitution: `Applied LPS Class ${iec62305.appliedLpsClass} (R_sphere=${iec62305.rollingSphereRadius_m ?? "—"} m, Mesh=${iec62305.recommendedMeshSize_m ?? "—"} m, Down-conductor spacing=${iec62305.downConductorSpacing_m ?? "—"} m), P=${iec62305.perimeter_m.toFixed(1)} m ⇒ N_dc=${iec62305.minDownConductors} Nos.`,
      resultLabel: "Applied LPS Class & Down Conductors",
      resultValue: `Class ${iec62305.appliedLpsClass} · ${iec62305.minDownConductors} Nos.`,
      unit: "-",
      status: "INFO",
      refId: LIGHTNING_PROTECTION_REGISTRY.iec62305DownConductors,
      verification: "VERIFIED",
    },
  ];

  const targetRows: LightningTargetMatrixRow[] = ieee998.targetResults.map((t) => ({
    id: t.target.id,
    name: t.target.name,
    bundleDesc:
      t.target.nSubConductors === 1
        ? `Single (${(t.target.diameter_m * 1000).toFixed(1)} mm)`
        : `${t.target.nSubConductors}-bundle (${(t.target.diameter_m * 1000).toFixed(1)} mm)`,
    heightM: t.target.heightAboveFgl_m.toFixed(2),
    r0M: t.R0_bundle_m.toFixed(5),
    rcM: t.Rc_corona_m.toFixed(5),
    zsOhm: t.Zs_ohm.toFixed(2),
    isKa: t.Is_kA.toFixed(3),
    strikeDistM: t.S_strikeDistance_m.toFixed(2),
    maxSpacingM: t.X_maxAllowableSpacing_m.toFixed(2),
    actualSpacingM: t.target.actualShieldSpacing_m.toFixed(2),
    marginM: `${t.innerMargin_m >= 0 ? "+" : ""}${t.innerMargin_m.toFixed(2)}`,
    outerReachM: t.outerReachAtObjectHeight_m.toFixed(2),
    fourMastCenter:
      t.fourMastMaxProtectedHeight_m !== null
        ? `${t.fourMastMaxProtectedHeight_m.toFixed(2)} m (${t.isFourMastCenterSafe ? "SAFE" : "FAIL"})`
        : "N/A",
    status: t.status,
  }));

  const buildingSummaryRows: LightningBuildingSummaryRow[] = [
    {
      parameter: "Ground Flash Density & Collection Area",
      symbol: "N_G / A_D",
      value: `${iec62305.NG_perKm2Yr.toFixed(2)} /km²/yr · ${iec62305.AD_m2.toFixed(2)}`,
      unit: "m²",
      status: "COMPUTED",
    },
    {
      parameter: "Annual Dangerous Flashes",
      symbol: "N_D",
      value: iec62305.ND_perYr.toFixed(6),
      unit: "/yr",
      status: "COMPUTED",
    },
    {
      parameter: "Risk Components (Shock / Physical / Near-Structure)",
      symbol: "R_A / R_B / R_M",
      value: `${iec62305.RA.toExponential(4)} / ${iec62305.RB.toExponential(4)} / ${iec62305.RM.toExponential(2)}`,
      unit: "/yr",
      status: "COMPUTED",
    },
    {
      parameter: "Unprotected Human Life Risk vs Tolerable Risk",
      symbol: "R_1 vs R_T",
      value: `${iec62305.R1_unprotected.toExponential(4)} vs ${iec62305.inputs.tolerableRisk_RT.toExponential(1)}`,
      unit: "/yr",
      status: iec62305.isProtectionStrictlyRequired ? "LPS REQUIRED" : "BELOW R_T",
    },
    {
      parameter: `Mitigated Risk (LPS Class ${iec62305.appliedLpsClass}, P_B=${iec62305.PB_applied})`,
      symbol: "R_1(applied)",
      value: iec62305.R1_withAppliedLps.toExponential(4),
      unit: "/yr",
      status:
        iec62305.R1_withAppliedLps <= iec62305.inputs.tolerableRisk_RT ? "PASS" : "FAIL",
    },
    {
      parameter: "LPS Air-Termination Mesh & Rolling Sphere Radius",
      symbol: "Mesh / R_s",
      value: `${iec62305.recommendedMeshSize_m ?? "—"} m / ${iec62305.rollingSphereRadius_m ?? "—"} m`,
      unit: "m",
      status: `CLASS ${iec62305.appliedLpsClass}`,
    },
    {
      parameter: "Minimum Perimeter Down Conductors",
      symbol: "N_dc (P / s)",
      value: `${iec62305.minDownConductors} (${iec62305.perimeter_m.toFixed(1)} m / ${iec62305.downConductorSpacing_m ?? "—"} m)`,
      unit: "Nos.",
      status: "SPECIFIED",
    },
  ];

  const failureReasons: string[] = [];
  for (const t of ieee998.targetResults) {
    if (t.status === "UNPROTECTED") {
      failureReasons.push(
        `${t.target.name} is UNPROTECTED: shield separation X=${t.target.actualShieldSpacing_m.toFixed(2)} m vs X_max=${t.X_maxAllowableSpacing_m.toFixed(2)} m (vertical clearance D=${t.D_verticalClearance_m.toFixed(2)} m).`
      );
    }
  }
  if (!buildingRiskSafe) {
    failureReasons.push(
      `Control building mitigated risk R_1 (${iec62305.R1_withAppliedLps.toExponential(4)} /yr) still exceeds tolerable risk R_T (${iec62305.inputs.tolerableRisk_RT.toExponential(1)} /yr).`
    );
  }

  const targetNotes = ieee998.targetResults.flatMap((t) =>
    t.notes.map((n) => `${t.target.name}: ${n}`)
  );

  const warningsData: ReportWarningsData = {
    fatalErrors: [],
    warnings: [...ieee998.warnings, ...targetNotes, ...iec62305.warnings],
    reasons: failureReasons,
    mitigations: [],
  };

  const verificationRows: ReportVerificationRow[] = traceRows.map((row) => ({
    key: row.key,
    name: row.name,
    symbol: row.symbol,
    computedValue:
      row.value !== null
        ? Math.abs(row.value) < 0.001 && row.value !== 0
          ? row.value.toExponential(4)
          : row.value.toFixed(4)
        : "N/A",
    unit: row.unit,
    applicable: row.applicable,
    refId: row.clauseRef,
    verification: row.verification,
  }));

  return {
    meta,
    inputGroups,
    steps: [...targetSteps, ...iecSteps],
    targetRows,
    buildingSummaryRows,
    warningsData,
    verificationRows,
  };
}
