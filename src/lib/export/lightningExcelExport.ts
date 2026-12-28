import {
  IEC62305_LPS_CLASS_SPECS,
  type LightningUnifiedResult,
} from "@/lib/lightningProtectionEngine";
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

export type LightningExcelExportOptions = StandardExcelExportOptions;

export async function buildLightningExcelWorkbook(
  results: LightningUnifiedResult,
  options: LightningExcelExportOptions = {}
): Promise<ExcelJS.Workbook> {
  const wb = await createExcelWorkbook();
  const { ieee998, iec62305 } = results;
  const primary = ieee998.targetResults[0];
  const isRepro =
    ieee998.inputs.calculationMode === "reproduction" ||
    iec62305.inputs.calculationMode === "reproduction";
  const modeLabel = isRepro ? "PDF / EPC Reproduction Mode" : "Rigorous Physics Mode";

  const { ws, builder } = createStandardMainSheet(
    wb,
    "GRIDINTEL — DIRECT STROKE LIGHTNING PROTECTION (DSLP) & RISK WORKBOOK",
    `IEEE Std 998 Rolling Sphere Method & IEC 62305-2/3 Building Risk · Mode: ${modeLabel}`,
    {
      ...options,
      docNumber: options.docNumber || `GI-LP-${Math.round(ieee998.inputs.nominalVoltageKv)}KV-001`,
    }
  );

  // --- PART 1: IEEE Std 998 Outdoor Switchyard (Primary Target) ---
  builder.addSection(
    `1. IEEE Std 998 Switchyard Shielding Inputs (${primary?.target.name ?? "Primary Target"})`
  );
  const rVn = builder.addInput({ code: "LP-IN1", label: "Nominal Switchyard Voltage", symbol: "V_n", value: ieee998.inputs.nominalVoltageKv, unit: "kV", numFmt: "0.0" });
  const rBil = builder.addInput({ code: "LP-IN2", label: "Rated Lightning Impulse Withstand (BIL)", symbol: "BIL", value: ieee998.inputs.bil_kV, unit: "kV", numFmt: "0.0" });
  const rE0 = builder.addInput({ code: "LP-IN3", label: "Limiting Corona Field Gradient", symbol: "E_0", value: ieee998.inputs.limitingCoronaGradient_kV_m, unit: "kV/m", numFmt: "0.0" });
  const rK = builder.addInput({ code: "LP-IN4", label: `Shielding System Factor (${ieee998.inputs.shieldingType === "lightning_masts" ? "Masts" : "Shield Wires"})`, symbol: "k", value: ieee998.kFactorUsed, unit: "-", numFmt: "0.00" });
  const rHsh = builder.addInput({ code: "LP-IN5", label: "Shield Wire / Mast Support Height", symbol: "H", value: ieee998.inputs.shieldHeight_m, unit: "m", numFmt: "0.00" });
  const rSag = builder.addInput({ code: "LP-IN6", label: "Shield Wire Mid-Span Sag", symbol: "H_sag", value: isRepro ? 0 : ieee998.inputs.shieldMidSpanSag_m, unit: "m", numFmt: "0.00" });

  let rXactual = 0;
  let rNsub = 0;
  let rDiam = 0;
  let rSubSp = 0;
  let rHobj = 0;

  if (primary) {
    rNsub = builder.addInput({ code: "LP-IN7", label: "Number of Sub-conductors in Bundle", symbol: "n_sub", value: primary.target.nSubConductors, unit: "Nos", numFmt: "0" });
    rDiam = builder.addInput({ code: "LP-IN8", label: "Conductor / Sub-conductor Diameter", symbol: "d_m", value: primary.target.diameter_m, unit: "m", numFmt: "0.00000" });
    rSubSp = builder.addInput({ code: "LP-IN9", label: "Bundle Sub-conductor Spacing", symbol: "l_sub", value: primary.target.subConductorSpacing_m, unit: "m", numFmt: "0.000" });
    rHobj = builder.addInput({ code: "LP-IN10", label: "Target Object Height Above FGL", symbol: "h", value: primary.target.heightAboveFgl_m, unit: "m", numFmt: "0.000" });
    rXactual = builder.addInput({ code: "LP-IN11", label: "Actual Shield Separation Distance", symbol: "X_actual", value: primary.target.actualShieldSpacing_m, unit: "m", numFmt: "0.00" });
    const rOuterOff = builder.addInput({ code: "LP-IN12", label: "Optional Outer Horizontal Offset", symbol: "X_out", value: primary.target.outerHorizontalOffset_m ?? 0, unit: "m", numFmt: "0.00" });
    void rOuterOff;
  }

  builder.addSection("2. IEEE Std 998 Rolling Sphere Calculations (Live Excel Formulas)");
  const rHeff = builder.addFormula({
    code: "RS-1",
    label: "Effective Shield Height Above FGL",
    symbol: "H_eff",
    formula: `MAX(0.5,D${rHsh}-D${rSag})`,
    engineValue: ieee998.effectiveShieldHeight_m,
    unit: "m",
    numFmt: "0.000",
  });

  if (primary) {
    const rMet = builder.addFormula({
      code: "RS-2",
      label: "Metallic Sub-conductor Radius",
      symbol: "r_m",
      formula: `MAX(0.0001,D${rDiam}/2)`,
      engineValue: primary.r_metallic_m,
      unit: "m",
      numFmt: "0.00000",
    });
    const rR0 = builder.addFormula({
      code: "RS-3",
      label: "Equivalent Bundle Geometric Radius",
      symbol: "R_0",
      formula: `IF(D${rNsub}=1,D${rMet},IF(D${rNsub}=2,SQRT(D${rMet}*MAX(0.0001,D${rSubSp})),POWER(D${rNsub}*D${rMet}*POWER(MAX(0.0001,D${rSubSp})/(2*SIN(PI()/D${rNsub})),D${rNsub}-1),1/D${rNsub})))`,
      engineValue: primary.R0_bundle_m,
      unit: "m",
      numFmt: "0.000000",
    });
    const rRc = builder.addInput({
      code: "RS-4",
      label: "Implicit Corona Radius Root (Solved iteratively for Rc*LN(2h/Rc)=BIL/E0)",
      symbol: "R_c",
      value: primary.Rc_corona_m,
      unit: "m",
      numFmt: "0.000000",
      notes: "Adjust Rc to maintain residual = 0 when changing h/BIL/E0",
    });
    builder.addFormula({
      code: "RS-4a",
      label: "Implicit Corona Equation Residual Check Rc*LN(2h/Rc) - BIL/E0",
      symbol: "Res_C1",
      formula: `D${rRc}*LN((2*MAX(0.5,D${rHobj}))/D${rRc})-(D${rBil}/MAX(100,D${rE0}))`,
      engineValue:
        primary.Rc_corona_m * Math.log((2 * primary.target.heightAboveFgl_m) / primary.Rc_corona_m) -
        ieee998.inputs.bil_kV / ieee998.inputs.limitingCoronaGradient_kV_m,
      unit: "m",
      numFmt: "0.000000",
    });
    const rRprimeC = builder.addFormula({
      code: "RS-5",
      label: "Effective Corona Radius R'_c",
      symbol: "R'_c",
      formula: `IF(D${rNsub}>1,D${rR0}+D${rRc},D${rRc})`,
      engineValue: primary.R_prime_c_m,
      unit: "m",
      numFmt: "0.000000",
    });
    const rZs = builder.addFormula({
      code: "RS-6",
      label: "Surge Impedance Under Corona",
      symbol: "Z_s",
      formula: `60*SQRT(LN(MAX(1.01,(2*MAX(0.5,D${rHobj}))/MAX(0.0001,D${rRprimeC})))*LN(MAX(1.01,(2*MAX(0.5,D${rHobj}))/MAX(0.0001,D${rR0}))))`,
      engineValue: primary.Zs_ohm,
      unit: "Ω",
      numFmt: "0.0000",
    });
    const rIs = builder.addFormula({
      code: "RS-7",
      label: "Allowable Critical Return Stroke Current",
      symbol: "I_s",
      formula: `(2.2*D${rBil})/MAX(1,D${rZs})`,
      engineValue: primary.Is_kA,
      unit: "kA",
      numFmt: "0.0000",
    });
    const rS = builder.addFormula({
      code: "RS-8",
      label: "Rolling Sphere Strike Distance",
      symbol: "S",
      formula: `8*D${rK}*POWER(MAX(0.01,D${rIs}),0.65)`,
      engineValue: primary.S_strikeDistance_m,
      unit: "m",
      numFmt: "0.0000",
    });
    const rD = builder.addFormula({
      code: "RS-9",
      label: "Vertical Clearance (H_eff - h)",
      symbol: "D",
      formula: `D${rHeff}-MAX(0.5,D${rHobj})`,
      engineValue: primary.D_verticalClearance_m,
      unit: "m",
      numFmt: "0.0000",
    });
    const rE = builder.addFormula({
      code: "RS-10",
      label: "Sphere Center Vertical Offset (S - D)",
      symbol: "E",
      formula: `D${rS}-D${rD}`,
      engineValue: primary.E_sphereOffset_m,
      unit: "m",
      numFmt: "0.0000",
    });
    const rL = builder.addFormula({
      code: "RS-11",
      label: "Half Allowable Shield Span",
      symbol: "L_half",
      formula: `IF(D${rD}<0,0,IF(D${rD}>=D${rS},D${rS},SQRT(MAX(0,D${rS}*D${rS}-D${rE}*D${rE}))))`,
      engineValue: primary.L_halfSpan_m,
      unit: "m",
      numFmt: "0.0000",
    });
    const rXmax = builder.addFormula({
      code: "RS-12",
      label: "Maximum Allowable Shield Wire Separation",
      symbol: "X_max",
      formula: `2*D${rL}`,
      engineValue: primary.X_maxAllowableSpacing_m,
      unit: "m",
      numFmt: "0.0000",
    });
    const rMargin = builder.addFormula({
      code: "RS-13",
      label: "Inner Shielding Spacing Margin",
      symbol: "Margin_X",
      formula: `D${rXmax}-D${rXactual}`,
      engineValue: primary.innerMargin_m,
      unit: "m",
      numFmt: "0.0000",
    });
    builder.addFormula({
      code: "RS-14",
      label: "Primary Target Protection Verdict",
      symbol: "Status",
      formula: `IF(AND(D${rD}>=0,D${rMargin}>=0),"PROTECTED","UNPROTECTED")`,
      engineValue: primary.status,
      unit: "-",
      isNumericDiff: false,
      statusTone: primary.status === "PROTECTED" ? "PASS" : "FAIL",
    });
  }
  void rVn;

  // --- PART 3: IEC 62305 Control Building ---
  builder.addSection("3. IEC 62305 Control Building Risk Assessment Inputs (Blue = Editable)");
  const rLen = builder.addInput({ code: "IEC-IN1", label: "Control Building Length", symbol: "L", value: iec62305.inputs.length_m, unit: "m", numFmt: "0.00" });
  const rWid = builder.addInput({ code: "IEC-IN2", label: "Control Building Width", symbol: "W", value: iec62305.inputs.width_m, unit: "m", numFmt: "0.00" });
  const rHgt = builder.addInput({ code: "IEC-IN3", label: "Control Building Height", symbol: "H_b", value: iec62305.inputs.height_m, unit: "m", numFmt: "0.00" });
  const rTd = builder.addInput({ code: "IEC-IN4", label: "Annual Thunderstorm Days", symbol: "T_D", value: iec62305.inputs.thunderstormDays_Td, unit: "days/yr", numFmt: "0.0" });
  const rCD = builder.addInput({ code: "IEC-IN5", label: "Structure Location Factor", symbol: "C_D", value: iec62305.CD, unit: "-", numFmt: "0.00" });
  const rPA = builder.addInput({ code: "IEC-IN6", label: "Unprotected Shock Injury Probability", symbol: "P_A", value: iec62305.PA, unit: "-", numFmt: "0.00" });
  const rPB = builder.addInput({ code: "IEC-IN7", label: "Unprotected Physical Damage Probability", symbol: "P_B", value: iec62305.PB, unit: "-", numFmt: "0.00" });
  const rPBapp = builder.addInput({ code: "IEC-IN8", label: `Applied LPS Class ${iec62305.appliedLpsClass} Reduction Factor`, symbol: "P_B,app", value: iec62305.PB_applied, unit: "-", numFmt: "0.000" });
  const rRt = builder.addInput({ code: "IEC-IN9", label: "Surface Floor Contact Resistance Factor", symbol: "r_t", value: iec62305.rt, unit: "-", numFmt: "0.00E+00" });
  const rLT = builder.addInput({ code: "IEC-IN10", label: "Mean Relative Shock Victims Factor", symbol: "L_T", value: iec62305.LT, unit: "-", numFmt: "0.000" });
  const rRp = builder.addInput({ code: "IEC-IN11", label: "Fire Protection Provision Factor", symbol: "r_p", value: iec62305.rp, unit: "-", numFmt: "0.00" });
  const rRf = builder.addInput({ code: "IEC-IN12", label: "Building Fire Risk Factor", symbol: "r_f", value: iec62305.rf, unit: "-", numFmt: "0.0000" });
  const rHz = builder.addInput({ code: "IEC-IN13", label: "Special Hazard / Panic Level Factor", symbol: "h_z", value: iec62305.hz, unit: "-", numFmt: "0.0" });
  const rLF = builder.addInput({ code: "IEC-IN14", label: "Structure Physical Damage Loss Factor", symbol: "L_F", value: iec62305.LF, unit: "-", numFmt: "0.000" });
  const rOcc = builder.addInput({ code: "IEC-IN15", label: "Occupancy Time & Zone Ratio Factor", symbol: "f_occ", value: iec62305.occupancyFactor, unit: "-", numFmt: "0.0000" });
  const rRM = builder.addInput({ code: "IEC-IN16", label: "Near-Structure LEMP Risk Component (0 if excluded)", symbol: "R_M", value: iec62305.RM, unit: "/yr", numFmt: "0.0000E+00" });
  const rRT = builder.addInput({ code: "IEC-IN17", label: "Tolerable Risk of Human Life Loss", symbol: "R_T", value: iec62305.inputs.tolerableRisk_RT, unit: "/yr", numFmt: "0.0E+00" });
  const rDcSp = builder.addInput({ code: "IEC-IN18", label: `Down-Conductor Spacing (LPS Class ${iec62305.appliedLpsClass})`, symbol: "s_dc", value: iec62305.downConductorSpacing_m ?? 0, unit: "m", numFmt: "0.0" });

  builder.addSection("4. IEC 62305-2 / 62305-3 Live Building Risk & LPS Sizing Calculations");
  const rNG = builder.addFormula({ code: "IEC-1", label: "Lightning Ground Flash Density", symbol: "N_G", formula: `0.1*MAX(0,D${rTd})`, engineValue: iec62305.NG_perKm2Yr, unit: "/km²/yr", numFmt: "0.000" });
  const rAD = builder.addFormula({ code: "IEC-2", label: "Structure Equivalent Collection Area", symbol: "A_D", formula: `D${rLen}*D${rWid}+6*D${rHgt}*(D${rLen}+D${rWid})+9*PI()*D${rHgt}*D${rHgt}`, engineValue: iec62305.AD_m2, unit: "m²", numFmt: "0.00" });
  const rND = builder.addFormula({ code: "IEC-3", label: "Annual Number of Dangerous Flashes", symbol: "N_D", formula: `D${rNG}*D${rAD}*D${rCD}*1E-6`, engineValue: iec62305.ND_perYr, unit: "/yr", numFmt: "0.000000" });
  const rLA = builder.addFormula({ code: "IEC-4", label: "Consequent Loss due to Electric Shock", symbol: "L_A", formula: `D${rRt}*D${rLT}*D${rOcc}`, engineValue: iec62305.LA, unit: "-", numFmt: "0.0000E+00" });
  const rLB = builder.addFormula({ code: "IEC-5", label: "Consequent Loss due to Physical Damage", symbol: "L_B", formula: `D${rRp}*D${rRf}*D${rHz}*D${rLF}*D${rOcc}`, engineValue: iec62305.LB, unit: "-", numFmt: "0.0000E+00" });
  const rRA = builder.addFormula({ code: "IEC-6", label: "Shock Risk Component R_A", symbol: "R_A", formula: `D${rND}*D${rPA}*D${rLA}`, engineValue: iec62305.RA, unit: "/yr", numFmt: "0.0000E+00" });
  const rRB = builder.addFormula({ code: "IEC-7", label: "Physical Damage Risk Component R_B", symbol: "R_B", formula: `D${rND}*D${rPB}*D${rLB}`, engineValue: iec62305.RB, unit: "/yr", numFmt: "0.0000E+00" });
  const rR1un = builder.addFormula({ code: "IEC-8", label: "Total Unprotected Human Life Risk", symbol: "R_1,unprot", formula: `D${rRA}+D${rRB}+D${rRM}`, engineValue: iec62305.R1_unprotected, unit: "/yr", numFmt: "0.0000E+00" });
  const rR1app = builder.addFormula({
    code: "IEC-9",
    label: `Mitigated Risk with Applied LPS Class ${iec62305.appliedLpsClass}`,
    symbol: "R_1,app",
    formula: `D${rND}*D${rPBapp}*(D${rLA}+D${rLB})+D${rRM}`,
    engineValue: iec62305.R1_withAppliedLps,
    unit: "/yr",
    numFmt: "0.0000E+00",
    statusTone: iec62305.R1_withAppliedLps <= iec62305.inputs.tolerableRisk_RT ? "PASS" : "FAIL",
  });
  builder.addFormula({
    code: "IEC-10",
    label: "Building Risk Comparison Against Tolerable Limit",
    symbol: "R1 <= RT",
    formula: `IF(D${rR1un}<=D${rRT},"NOT MANDATORY",IF(D${rR1app}<=D${rRT},"PASS WITH LPS","UPGRADE LPS"))`,
    engineValue: !iec62305.isProtectionStrictlyRequired
      ? "NOT MANDATORY"
      : iec62305.R1_withAppliedLps <= iec62305.inputs.tolerableRisk_RT
      ? "PASS WITH LPS"
      : "UPGRADE LPS",
    unit: "-",
    isNumericDiff: false,
    statusTone:
      !iec62305.isProtectionStrictlyRequired ||
      iec62305.R1_withAppliedLps <= iec62305.inputs.tolerableRisk_RT
        ? "PASS"
        : "FAIL",
  });
  const rPerim = builder.addFormula({ code: "IEC-11", label: "Building Perimeter", symbol: "P", formula: `2*(D${rLen}+D${rWid})`, engineValue: iec62305.perimeter_m, unit: "m", numFmt: "0.00" });
  builder.addFormula({
    code: "IEC-12",
    label: "Minimum Required Down Conductors",
    symbol: "N_dc",
    formula: `IF(D${rDcSp}>0,CEILING(D${rPerim}/D${rDcSp},1),0)`,
    engineValue: iec62305.minDownConductors,
    unit: "Nos",
    numFmt: "0",
  });

  await protectWorksheet(ws);

  // --- Sheet 2: Switchyard Targets & LPS Specs ---
  const refWs = wb.addWorksheet("Targets & LPS Reference");
  refWs.columns = [
    { width: 32 },
    { width: 10 },
    { width: 10 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 14 },
  ];
  styleTitleBanner(
    refWs,
    "J",
    "GRIDINTEL — SWITCHYARD ROLLING SPHERE TARGETS & LPS CLASS SPECS",
    "Complete Per-Target EGM Results and IEC 62305 LPS Protection Classes"
  );
  styleTableHeaderRow(
    refWs,
    4,
    ["Target Bus / Equipment", "n_sub", "h (m)", "R_0 (m)", "R_c (m)", "Z_s (Ω)", "I_s (kA)", "S (m)", "X_max (m)", "Status"],
    2
  );
  let rIdx = 5;
  for (const t of ieee998.targetResults) {
    const row = refWs.getRow(rIdx++);
    const vals: Array<string | number> = [
      t.target.name,
      t.target.nSubConductors,
      t.target.heightAboveFgl_m,
      t.R0_bundle_m,
      t.Rc_corona_m,
      t.Zs_ohm,
      t.Is_kA,
      t.S_strikeDistance_m,
      t.X_maxAllowableSpacing_m,
      t.status,
    ];
    vals.forEach((v, idx) => {
      const c = row.getCell(idx + 1);
      c.value = v;
      c.font = { name: EXCEL_FONT_FAMILY, size: 9.5, bold: idx >= 7 };
      c.border = EXCEL_THIN_BORDER;
      if (typeof v === "number") {
        c.alignment = { horizontal: "right" };
      }
    });
  }

  rIdx += 2;
  styleTableHeaderRow(refWs, rIdx++, ["LPS Class", "Label", "P_B Factor", "Rolling Sphere (m)", "Mesh Size (m)", "Down Cond. Spacing (m)"], 3);
  for (const [k, spec] of Object.entries(IEC62305_LPS_CLASS_SPECS)) {
    const row = refWs.getRow(rIdx++);
    const vals: Array<string | number> = [
      k,
      spec.label,
      spec.PB,
      spec.rollingSphereRadius_m ?? "-",
      spec.meshSize_m ?? "-",
      spec.downConductorSpacing_m ?? "-",
    ];
    vals.forEach((v, idx) => {
      const c = row.getCell(idx + 1);
      c.value = v;
      c.font = { name: EXCEL_FONT_FAMILY, size: 9.5 };
      c.border = EXCEL_THIN_BORDER;
    });
  }
  await protectWorksheet(refWs);

  const traceEntries: NotesTraceEntry[] = results.traceRows.map((t) => ({
    key: t.key,
    name: t.name,
    symbol: t.symbol,
    value: t.value,
    unit: t.unit,
    verification: t.verification,
    refId: t.clauseRef,
  }));

  await addStandardNotesSheet(wb, {
    moduleTitle: "DSLP Lightning Protection & Control Building Risk",
    solverModeLabel: modeLabel,
    worstCaseVerification: results.overallWorstCaseVerification,
    overallStatusLabel:
      ieee998.allTargetsProtected &&
      (!iec62305.isProtectionStrictlyRequired ||
        iec62305.R1_withAppliedLps <= iec62305.inputs.tolerableRisk_RT)
        ? "SWITCHYARD PROTECTED · BUILDING COMPLIANT"
        : "ACTION / REDESIGN REQUIRED",
    warnings: [
      ...ieee998.warnings,
      ...ieee998.targetResults.flatMap((t) => t.notes),
      ...iec62305.warnings,
    ],
    traceEntries,
  });

  return wb;
}

export async function generateLightningExcelBuffer(
  results: LightningUnifiedResult,
  options: LightningExcelExportOptions = {}
): Promise<Uint8Array> {
  const wb = await buildLightningExcelWorkbook(results, options);
  return generateWorkbookUint8Array(wb);
}

export async function downloadLightningExcel(
  results: LightningUnifiedResult,
  options: LightningExcelExportOptions = {}
): Promise<void> {
  const bytes = await generateLightningExcelBuffer(results, options);
  triggerExcelDownload(
    bytes,
    options.projectName || `dslp_lightning_${Math.round(results.ieee998.inputs.nominalVoltageKv)}kv`,
    options.exportDateStr
  );
}
