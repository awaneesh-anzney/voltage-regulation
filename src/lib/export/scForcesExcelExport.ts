import { CLAUSE_REGISTRY, getClauseVerificationTag } from "@/lib/clauseRegistry";
import { deriveWorstCaseVerification } from "@/lib/types/verification";
import type { SCInputs, SCResults } from "@/lib/scForcesEngine";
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

export type SCForcesExcelExportOptions = StandardExcelExportOptions;

export async function buildSCForcesExcelWorkbook(
  inputs: SCInputs,
  results: SCResults,
  options: SCForcesExcelExportOptions = {}
): Promise<ExcelJS.Workbook> {
  const wb = await createExcelWorkbook();

  const { ws, builder } = createStandardMainSheet(
    wb,
    "GRIDINTEL — SHORT-CIRCUIT FORCES (IEC 60865-1) WORKBOOK",
    `Electrodynamic Span Swing, Tensile/Drop Forces, Clearances & Bundle Pinch · Conductor: ${inputs.conductorName}`,
    {
      ...options,
      docNumber: options.docNumber || `GI-SC-${Math.round(inputs.vsys / 1000)}KV-001`,
    }
  );

  // --- Inputs ---
  builder.addSection("1. System, Conductor, Spacer, Dropper & Material Inputs (Blue = Editable)");
  const rIk3 = builder.addInput({ code: "SC-IN1", label: "3-Phase Symmetrical Short-Circuit Current", symbol: "I_k3", value: inputs.ik3, unit: "A", numFmt: "0" });
  const rXr = builder.addInput({ code: "SC-IN2", label: "System X/R Ratio", symbol: "X/R", value: inputs.xr, unit: "-", numFmt: "0.00" });
  const rTk1 = builder.addInput({ code: "SC-IN3", label: "Short-Circuit Fault Duration", symbol: "T_k1", value: inputs.tk1, unit: "s", numFmt: "0.000" });
  const rFreq = builder.addInput({ code: "SC-IN4", label: "System Power Frequency", symbol: "f", value: inputs.freq || 50, unit: "Hz", numFmt: "0" });
  const rLspan = builder.addInput({ code: "SC-IN5", label: "Support Center-to-Center Span Length", symbol: "l", value: inputs.lspan, unit: "m", numFmt: "0.00" });
  const rLi = builder.addInput({ code: "SC-IN6", label: "Insulator String Length (per end)", symbol: "l_i", value: inputs.li, unit: "m", numFmt: "0.00" });
  const rDg = builder.addInput({ code: "SC-IN7", label: "Girder / Clamp Gap Allowance", symbol: "D_g", value: inputs.dg, unit: "m", numFmt: "0.00" });
  const rAph = builder.addInput({ code: "SC-IN8", label: "Center-to-Center Phase Spacing", symbol: "a_ph", value: inputs.aph, unit: "m", numFmt: "0.00" });
  const rClph = builder.addInput({ code: "SC-IN9", label: "Nominal Phase-to-Phase Air Clearance", symbol: "Cl_ph", value: inputs.clph, unit: "m", numFmt: "0.00" });
  const rFstKg = builder.addInput({ code: "SC-IN10", label: "Everyday Static Conductor Tension per Phase", symbol: "F_st,kg", value: inputs.fst_kg, unit: "kgf", numFmt: "0.0" });
  const rNc = builder.addInput({ code: "SC-IN11", label: "Sub-conductors per Phase Bundle", symbol: "n_c", value: inputs.nc, unit: "Nos", numFmt: "0" });
  const rAsSp = builder.addInput({ code: "SC-IN12", label: "Sub-conductor Spacing", symbol: "a_s", value: inputs.as, unit: "m", numFmt: "0.000" });
  const rAreaMm2 = builder.addInput({ code: "SC-IN13", label: "Sub-conductor Cross-Section Area", symbol: "A_s", value: inputs.As, unit: "mm²", numFmt: "0.00" });
  const rDsMm = builder.addInput({ code: "SC-IN14", label: "Sub-conductor Outer Diameter", symbol: "d_s", value: inputs.ds, unit: "mm", numFmt: "0.00" });
  const rMc = builder.addInput({ code: "SC-IN15", label: "Sub-conductor Unit Mass", symbol: "m_c", value: inputs.mc, unit: "kg/m", numFmt: "0.000" });
  const rLs = builder.addInput({ code: "SC-IN16", label: "Bundle Spacer Sub-span Spacing", symbol: "l_s", value: inputs.ls, unit: "m", numFmt: "0.00" });
  const rMs = builder.addInput({ code: "SC-IN17", label: "Mass of Each Bundle Spacer", symbol: "m_s", value: inputs.ms, unit: "kg", numFmt: "0.00" });
  const rMd = builder.addInput({ code: "SC-IN18", label: "Additional Dropper Mass per Phase", symbol: "m_d", value: inputs.md, unit: "kg", numFmt: "0.00" });
  const rHdrop = builder.addInput({ code: "SC-IN19", label: "Dropper Vertical Height Difference", symbol: "h_drop", value: inputs.h_drop, unit: "m", numFmt: "0.00" });
  const rWdrop = builder.addInput({ code: "SC-IN20", label: "Dropper Horizontal Offset Width", symbol: "w_drop", value: inputs.w_drop, unit: "m", numFmt: "0.00" });
  const rE = builder.addInput({ code: "SC-IN21", label: "Conductor Young's Modulus", symbol: "E", value: inputs.E, unit: "N/mm²", numFmt: "0.0" });
  const rSigmaFin = builder.addInput({ code: "SC-IN22", label: "Lower Stress Threshold for Effective Modulus", symbol: "σ_fin", value: inputs.sigma_fin, unit: "N/m²", numFmt: "0.00E+00" });
  const rS = builder.addInput({ code: "SC-IN23", label: "Support Structure Stiffness Constant", symbol: "S", value: inputs.S, unit: "N/mm", numFmt: "0.0" });
  const rCth = builder.addInput({ code: "SC-IN24", label: "Thermal Expansion Factor", symbol: "c_th", value: inputs.cth, unit: "m⁴/A²s", numFmt: "0.00E+00" });

  // --- Live Formulas ---
  builder.addSection("2. Electrodynamic Forces, Span Dynamics & Clearances (Live Formulas)");
  const rLc = builder.addFormula({ code: "SC-1", label: "Effective Conductor Span Length", symbol: "l_c", formula: `D${rLspan}-2*D${rLi}-D${rDg}`, engineValue: results.lc, unit: "m", numFmt: "0.000" });
  const rAminReq = builder.addFormula({ code: "SC-2", label: "Required Minimum Swing Air Clearance", symbol: "a_min,req", formula: `0.5*D${rClph}`, engineValue: results.amin_req, unit: "m", numFmt: "0.000" });
  const rNs = builder.addFormula({ code: "SC-3", label: "Number of Spacers in Span", symbol: "n_s", formula: `INT(D${rLc}/D${rLs})`, engineValue: results.ns, unit: "Nos", numFmt: "0" });
  builder.addFormula({ code: "SC-4", label: "Effective Dropper Cord Length", symbol: "l_v", formula: `(SQRT(POWER(D${rHdrop},2)+POWER(D${rWdrop},2))+(D${rHdrop}+D${rWdrop}))/2`, engineValue: results.lv, unit: "m", numFmt: "0.000" });
  const rMpc = builder.addFormula({ code: "SC-5", label: "Equivalent Conductor Mass per Unit Length", symbol: "m'_c", formula: `D${rMc}+(D${rNs}*D${rMs})/(D${rNc}*D${rLc})+D${rMd}/(D${rNc}*D${rLc})`, engineValue: results.mpc, unit: "kg/m", numFmt: "0.0000" });
  const rFst = builder.addFormula({ code: "SC-6", label: "Static Conductor Tensile Force", symbol: "F_st", formula: `D${rFstKg}*9.807`, engineValue: results.Fst, unit: "N", numFmt: "0.00" });
  builder.addFormula({ code: "SC-7", label: "Peak Short-Circuit Factor κ", symbol: "κ", formula: `1.02+0.98*EXP(-3/D${rXr})`, engineValue: results.k, unit: "-", numFmt: "0.0000" });
  const rFprime = builder.addFormula({ code: "SC-8", label: "Electromagnetic Force per Unit Length", symbol: "F'", formula: `(4*PI()*1E-7/(2*PI()))*0.75*(POWER(D${rIk3},2)/D${rAph})*(D${rLc}/D${rLspan})`, engineValue: results.Fprime, unit: "N/m", numFmt: "0.000" });
  const rR = builder.addFormula({ code: "SC-9", label: "Dimensionless Load Parameter", symbol: "r", formula: `D${rFprime}/(D${rNc}*D${rMpc}*9.807)`, engineValue: results.r, unit: "-", numFmt: "0.0000" });
  const rDelta1 = builder.addFormula({ code: "SC-10", label: "Resultant Force Direction Angle", symbol: "δ_1", formula: `DEGREES(ATAN(D${rR}))`, engineValue: results.delta1_deg, unit: "deg", numFmt: "0.000" });
  const rFes = builder.addFormula({ code: "SC-11", label: "Equivalent Static Conductor Sag", symbol: "f_es", formula: `(D${rNc}*D${rMpc}*9.807*POWER(D${rLspan},2))/(8*D${rFst})`, engineValue: results.fes, unit: "m", numFmt: "0.000" });
  const rT = builder.addFormula({ code: "SC-12", label: "Conductor Oscillation Period", symbol: "T", formula: `2*PI()*SQRT((0.8*D${rFes})/9.807)`, engineValue: results.T, unit: "s", numFmt: "0.0000" });
  const rTres = builder.addFormula({ code: "SC-13", label: "Resultant Oscillation Period During SC", symbol: "T_res", formula: `D${rT}/(POWER(1+D${rR}*D${rR},0.25)*(1-(POWER(PI(),2)/64)*POWER(D${rDelta1}/90,2)))`, engineValue: results.Tres, unit: "s", numFmt: "0.0000" });
  const rTk1Eff = builder.addFormula({ code: "SC-14", label: "Effective Short-Circuit Duration", symbol: "T_k1,eff", formula: `MIN(D${rTk1},0.4*D${rT})`, engineValue: results.Tk1_eff, unit: "s", numFmt: "0.0000" });
  const rRatio = builder.addFormula({ code: "SC-15", label: "Duration Ratio T_k1,eff / T_res", symbol: "ratio", formula: `D${rTk1Eff}/D${rTres}`, engineValue: results.ratio, unit: "-", numFmt: "0.0000" });
  const rEeff = builder.addFormula({ code: "SC-16", label: "Effective Conductor Elastic Modulus", symbol: "E_eff", formula: `IF((D${rFst}/(D${rNc}*(D${rAreaMm2}*1E-6)))<D${rSigmaFin},(D${rE}*1E6)*(0.3+0.7*SIN(RADIANS(((D${rFst}/(D${rNc}*(D${rAreaMm2}*1E-6)))*90)/D${rSigmaFin}))),D${rE}*1E6)`, engineValue: results.Eeff, unit: "Pa", numFmt: "0.00E+00" });
  const rN = builder.addFormula({ code: "SC-17", label: "Span-Support Stiffness Norm", symbol: "N", formula: `1/((D${rS}*1000)*D${rLspan})+1/(D${rNc}*D${rEeff}*(D${rAreaMm2}*1E-6))`, engineValue: results.N, unit: "1/N", numFmt: "0.0000E+00" });
  const rZeta = builder.addFormula({ code: "SC-18", label: "Span Elasticity / Stress Factor", symbol: "ζ", formula: `POWER(D${rNc}*D${rMpc}*9.807*D${rLspan},2)/(24*D${rN}*POWER(D${rFst},3))`, engineValue: results.zeta, unit: "-", numFmt: "0.00000" });
  const rDeltaEnd = builder.addFormula({ code: "SC-19", label: "Swing Angle at End of Fault", symbol: "δ_end", formula: `IF(D${rRatio}<=0.5,D${rDelta1}*(1-COS(RADIANS(360*D${rRatio}))),2*D${rDelta1})`, engineValue: results.deltaend_deg, unit: "deg", numFmt: "0.000" });
  const rChi = builder.addFormula({ code: "SC-20", label: "Energy Balance Swing Parameter χ", symbol: "χ", formula: `IF(D${rDeltaEnd}<=90,1-D${rR}*SIN(RADIANS(D${rDeltaEnd})),1-D${rR})`, engineValue: results.chi, unit: "-", numFmt: "0.0000" });
  const rDeltam = builder.addFormula({ code: "SC-21", label: "Maximum Swing-Out Angle", symbol: "δ_m", formula: `IF(AND(D${rChi}>=0.766,D${rChi}<=1),1.25*DEGREES(ACOS(D${rChi})),IF(AND(D${rChi}>=-0.985,D${rChi}<0.766),10+DEGREES(ACOS(D${rChi})),180))`, engineValue: results.deltam_deg, unit: "deg", numFmt: "0.000" });
  const rPhi = builder.addFormula({ code: "SC-22", label: "Load Factor φ (No Dropper Limit)", symbol: "φ", formula: `ABS(IF(D${rTk1Eff}>=D${rTres}/4,3*(SQRT(1+D${rR}*D${rR})-1),3*(D${rR}*SIN(RADIANS(D${rDeltaEnd}))+COS(RADIANS(D${rDeltaEnd}))-1)))`, engineValue: results.phi, unit: "-", numFmt: "0.0000" });
  const rPsi = builder.addInput({ code: "SC-23", label: "Iterative Dynamic Factor ψ (Cubic Root)", symbol: "ψ", value: results.psi, unit: "-", numFmt: "0.00000", notes: "Solved iteratively via cubic polynomial" });
  builder.addFormula({ code: "SC-23a", label: "Cubic Equation Residual for ψ", symbol: "Res_ψ", formula: `D${rPhi}*D${rPhi}*POWER(D${rPsi},3)+D${rPhi}*(2+D${rZeta})*POWER(D${rPsi},2)+(1+2*D${rZeta})*D${rPsi}-D${rZeta}*(2+D${rPhi})`, engineValue: 0, unit: "-", numFmt: "0.000000" });
  const rFtd1 = builder.addFormula({ code: "SC-24", label: "Tensile Force During SC (Without Dropper)", symbol: "F_td1", formula: `D${rFst}*(1+D${rPhi}*D${rPsi})`, engineValue: results.Ftd1, unit: "N", numFmt: "0.0" });
  const rEpsEla = builder.addFormula({ code: "SC-25", label: "Elastic Conductor Elongation", symbol: "ε_ela", formula: `D${rN}*(D${rFtd1}-D${rFst})`, engineValue: results.epsilonela, unit: "-", numFmt: "0.0000E+00" });
  const rEpsTh = builder.addFormula({ code: "SC-26", label: "Thermal Conductor Elongation", symbol: "ε_th", formula: `D${rCth}*POWER(D${rIk3}/(D${rNc}*(D${rAreaMm2}*1E-6)),2)*IF(D${rTk1Eff}>=D${rTres}/4,D${rTres}/4,D${rTk1Eff})`, engineValue: results.epsilonth, unit: "-", numFmt: "0.0000E+00" });
  const rCD = builder.addFormula({ code: "SC-27", label: "Dynamic Sag Expansion Factor C_D", symbol: "C_D", formula: `SQRT(1+(3/8)*POWER(D${rLspan}/D${rFes},2)*(D${rEpsEla}+D${rEpsTh}))`, engineValue: results.CD, unit: "-", numFmt: "0.0000" });
  const rCF = builder.addFormula({ code: "SC-28", label: "Dynamic Sag Shape Factor C_F", symbol: "C_F", formula: `IF(D${rR}<=0.8,1.05,IF(D${rR}<1.8,0.97+0.1*D${rR},1.15))`, engineValue: results.CF, unit: "-", numFmt: "0.0000" });
  const rFed = builder.addFormula({ code: "SC-29", label: "Dynamic Sag During Short Circuit", symbol: "f_ed", formula: `D${rCF}*D${rCD}*D${rFes}`, engineValue: results.fed, unit: "m", numFmt: "0.000" });

  const rDeltaEff = builder.addInput({ code: "SC-30", label: "Dropper-Limited Effective Swing Angle", symbol: "δ_eff", value: results.delta_eff_deg, unit: "deg", numFmt: "0.000" });
  const rPhi1 = builder.addFormula({ code: "SC-31", label: "Modified Load Parameter φ₁", symbol: "φ₁", formula: `IF(D${rDeltaEff}>=D${rDeltam},D${rPhi},IF(D${rDeltaEnd}>=D${rDeltaEff},ABS(3*(D${rR}*SIN(RADIANS(D${rDeltaEff}))+COS(RADIANS(D${rDeltaEff}))-1)),ABS(3*(D${rR}*SIN(RADIANS(D${rDeltaEnd}))+COS(RADIANS(D${rDeltaEnd}))-1))))`, engineValue: results.phi1, unit: "-", numFmt: "0.0000" });
  const rPsi1 = builder.addInput({ code: "SC-32", label: "Iterative Modified Dynamic Factor ψ₁", symbol: "ψ₁", value: results.psi1, unit: "-", numFmt: "0.00000" });
  const rFtd2 = builder.addFormula({ code: "SC-33", label: "Tensile Force With Dropper Effect", symbol: "F_td2", formula: `D${rFst}*(1+D${rPhi1}*D${rPsi1})`, engineValue: results.Ftd2, unit: "N", numFmt: "0.0" });
  const rFtd = builder.addFormula({ code: "SC-34", label: "Governing Design Tensile Force", symbol: "F_td", formula: `MAX(D${rFtd1},D${rFtd2})`, engineValue: results.Ftd, unit: "N", numFmt: "0.0" });

  const rFfd =
    (inputs.ffdMethod ?? "OCR_Recon") === "OCR_Recon"
      ? builder.addFormula({
          code: "SC-35",
          label: "Drop Force After Fault (Approximate Method)",
          symbol: "F_fd",
          formula: `IF(AND(D${rR}>0.6,D${rDeltam}>70),1.2*D${rFst}*SQRT(1+8*D${rZeta}*(D${rDeltam}/180)),0)`,
          engineValue: results.Ffd,
          unit: "N",
          numFmt: "0.0",
        })
      : builder.addStaticValue({
          code: "SC-35",
          label: `Drop Force After Fault (${inputs.ffdMethod})`,
          symbol: "F_fd",
          value: results.Ffd,
          unit: "N",
          numFmt: "0.0",
        });

  const rBh = builder.addFormula({
    code: "SC-36",
    label: "Maximum Horizontal Conductor Displacement",
    symbol: "b_h",
    formula: `D${rFed}*SIN(RADIANS(MIN(D${rDeltaEff},D${rDeltam})))`,
    engineValue: results.bh,
    unit: "m",
    numFmt: "0.000",
  });
  const rAmin = builder.addFormula({ code: "SC-37", label: "Minimum Phase-to-Phase Air Clearance During SC", symbol: "a_min", formula: `D${rAph}-2*D${rBh}-D${rAsSp}`, engineValue: results.amin, unit: "m", numFmt: "0.000" });
  builder.addFormula({
    code: "SC-38",
    label: "Minimum Air Clearance Check (a_min >= a_min,req)",
    symbol: "CL_OK",
    formula: `IF(D${rAmin}>=D${rAminReq},"PASS","FAIL")`,
    engineValue: results.clCheck ? "PASS" : "FAIL",
    unit: "-",
    isNumericDiff: false,
    statusTone: results.clCheck ? "PASS" : "FAIL",
  });

  const rFpi =
    inputs.nc === 1 || results.clasheff
      ? builder.addFormula({
          code: "SC-39",
          label: "Bundle Pinch Force F_pi",
          symbol: "F_pi",
          formula: inputs.nc === 1 ? "0" : `1.1*D${rFtd}`,
          engineValue: results.Fpi,
          unit: "N",
          numFmt: "0.0",
        })
      : builder.addInput({
          code: "SC-39",
          label: "Bundle Pinch Force F_pi (Iterative Root Method)",
          symbol: "F_pi",
          value: results.Fpi,
          unit: "N",
          numFmt: "0.0",
        });

  const rFmax = builder.addFormula({ code: "SC-40", label: "Maximum Governing Short-Circuit Design Force", symbol: "F_max", formula: `MAX(D${rFtd},D${rFfd},D${rFpi})`, engineValue: results.Fmax, unit: "N", numFmt: "0.0" });
  builder.addFormula({ code: "SC-41", label: "Maximum Governing Force in kgf", symbol: "F_max,kg", formula: `D${rFmax}/9.807`, engineValue: results.Fmax / 9.807, unit: "kgf", numFmt: "0.0" });

  void rFreq;
  void rDsMm;

  await protectWorksheet(ws);

  // --- Sheet 2: Bundle Pinch & Solver Diagnostics ---
  const diagWs = wb.addWorksheet("Diagnostics & Bundle");
  diagWs.columns = [{ width: 32 }, { width: 16 }, { width: 20 }, { width: 18 }, { width: 28 }];
  styleTitleBanner(diagWs, "E", "GRIDINTEL — SC FORCES SOLVER DIAGNOSTICS & BUNDLE SUMMARY", "Numerical Root Convergence & Force Envelope Breakdown");
  styleTableHeaderRow(diagWs, 4, ["Quantity", "Symbol", "Value", "Unit / Status", "Notes"], 3);
  const diagRows: Array<[string, string, string | number, string, string]> = [
    ["Static Tension (F_st)", "F_st", Number((results.Fst / 1000).toFixed(3)), "kN", `${inputs.fst_kg} kgf`],
    ["Max Tensile Force (F_td)", "F_td", Number((results.Ftd / 1000).toFixed(3)), "kN", `${(results.Ftd / 9.807).toFixed(1)} kgf`],
    ["Drop Force (F_fd)", "F_fd", Number((results.Ffd / 1000).toFixed(3)), "kN", `Method: ${results.ffdMethodSelected ?? "OCR_Recon"}`],
    ["Bundle Pinch Force (F_pi)", "F_pi", Number((results.Fpi / 1000).toFixed(3)), "kN", results.clasheff ? "Sub-conductors clash effectively" : "Partial pinch branch"],
    ["Maximum Design Force (F_max)", "F_max", Number((results.Fmax / 1000).toFixed(3)), "kN", results.ffdGoverns ? "Drop force governs" : "Tensile/Pinch governs"],
    ["Sub-conductor Clashing Index j", "j", results.j ?? "-", "-", results.subCondClash ? "CLASH" : "CLEAR"],
    ["Peak Factor v2", "v_2", results.v2 ?? "-", "-", results.solverDiagnostics?.v2?.converged === false ? "Check convergence" : "Converged"],
    ["Pinch Shape Factor η", "η", results.eta ?? "-", "-", results.solverDiagnostics?.eta?.converged === false ? "Check convergence" : "Converged"],
  ];
  diagRows.forEach((vals, idx) => {
    const row = diagWs.getRow(5 + idx);
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.font = { name: EXCEL_FONT_FAMILY, size: 9.5 };
      cell.border = EXCEL_THIN_BORDER;
    });
  });
  await protectWorksheet(diagWs);

  const traceEntries: NotesTraceEntry[] = [
    { key: "k", name: "Peak SC factor", symbol: "κ", value: results.k, unit: "-", verification: getClauseVerificationTag(CLAUSE_REGISTRY.k), refId: CLAUSE_REGISTRY.k },
    { key: "Fprime", name: "EM force per unit length", symbol: "F'", value: results.Fprime, unit: "N/m", verification: getClauseVerificationTag(CLAUSE_REGISTRY.Fprime), refId: CLAUSE_REGISTRY.Fprime },
    { key: "deltam", name: "Max swing-out angle", symbol: "δ_m", value: results.deltam_deg, unit: "deg", verification: getClauseVerificationTag(CLAUSE_REGISTRY.deltam), refId: CLAUSE_REGISTRY.deltam },
    { key: "Ftd", name: "Design tensile force", symbol: "F_td", value: results.Ftd, unit: "N", verification: getClauseVerificationTag(CLAUSE_REGISTRY.Ftd), refId: CLAUSE_REGISTRY.Ftd },
    { key: "Ffd", name: "Drop force after SC", symbol: "F_fd", value: results.Ffd, unit: "N", verification: getClauseVerificationTag(CLAUSE_REGISTRY.Ffd), refId: CLAUSE_REGISTRY.Ffd },
    { key: "Fpi", name: "Bundle pinch force", symbol: "F_pi", value: results.Fpi, unit: "N", verification: getClauseVerificationTag(CLAUSE_REGISTRY.Fpi), refId: CLAUSE_REGISTRY.Fpi },
    { key: "amin", name: "Minimum air clearance", symbol: "a_min", value: results.amin, unit: "m", verification: getClauseVerificationTag(CLAUSE_REGISTRY.clearance), refId: CLAUSE_REGISTRY.clearance },
  ];

  const worstTag = deriveWorstCaseVerification(traceEntries.map((t) => t.verification));

  await addStandardNotesSheet(wb, {
    moduleTitle: "Short-Circuit Forces",
    solverModeLabel: `Method: ${results.ffdMethodSelected ?? "OCR_Recon"}`,
    worstCaseVerification: worstTag,
    overallStatusLabel: results.clCheck ? "CLEARANCE PASS" : "CLEARANCE FAIL — REDESIGN REQUIRED",
    warnings: results.warnings,
    traceEntries,
  });

  return wb;
}

export async function generateSCForcesExcelBuffer(
  inputs: SCInputs,
  results: SCResults,
  options: SCForcesExcelExportOptions = {}
): Promise<Uint8Array> {
  const wb = await buildSCForcesExcelWorkbook(inputs, results, options);
  return generateWorkbookUint8Array(wb);
}

export async function downloadSCForcesExcel(
  inputs: SCInputs,
  results: SCResults,
  options: SCForcesExcelExportOptions = {}
): Promise<void> {
  const bytes = await generateSCForcesExcelBuffer(inputs, results, options);
  triggerExcelDownload(
    bytes,
    options.projectName || `sc_forces_${Math.round(inputs.vsys / 1000)}kv`,
    options.exportDateStr
  );
}
