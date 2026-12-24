import {
  REACTOR_PLATE_MATERIALS,
  TERMINAL_TEMP_LIMITS_C,
  type ReactorClearanceResult,
} from "@/lib/reactorClearanceEngine";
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
  type StandardExcelExportOptions,
} from "./excelWorkbookUtils";
import type * as ExcelJS from "exceljs";

export type ReactorExcelExportOptions = StandardExcelExportOptions;

export async function buildReactorExcelWorkbook(
  results: ReactorClearanceResult,
  options: ReactorExcelExportOptions = {}
): Promise<ExcelJS.Workbook> {
  const wb = await createExcelWorkbook();
  const { inputs, strayField, eddyLoss, loopCurrent, clearances, connection } = results;
  const modeLabel =
    inputs.calculationMode === "reproduction"
      ? "PDF / Benchmark Reproduction Mode"
      : "Rigorous Physics Mode";

  const { ws, builder } = createStandardMainSheet(
    wb,
    "GRIDINTEL — AIR-CORE REACTOR CLEARANCES, EDDY LOSSES & GROUNDING WORKBOOK",
    `Trench Technical Paper / IEEE C57.16 / IEC 60076-6 / CEA Schedule-2 · Mode: ${modeLabel}`,
    {
      ...options,
      docNumber: options.docNumber || `GI-RC-${Math.round(inputs.nominalVoltageKv)}KV-001`,
    }
  );

  // --- Inputs ---
  builder.addSection("1. Reactor Electrical, Coil & Site Clearance Inputs (Blue = Editable)");
  const rVn = builder.addInput({ code: "RC-IN1", label: "Nominal System Voltage", symbol: "V_n", value: inputs.nominalVoltageKv, unit: "kV", numFmt: "0.0" });
  const rFreq = builder.addInput({ code: "RC-IN2", label: "System Frequency", symbol: "f", value: inputs.frequency_Hz, unit: "Hz", numFmt: "0" });
  const rIr = builder.addInput({ code: "RC-IN3", label: "Rated RMS Operating Current", symbol: "I_rated", value: inputs.ratedCurrent_A, unit: "A", numFmt: "0.0" });
  const rLmH = builder.addInput({ code: "RC-IN4", label: "Reactor Inductance", symbol: "L", value: inputs.inductance_mH, unit: "mH", numFmt: "0.00" });
  const rTurns = builder.addInput({ code: "RC-IN5", label: "Effective Winding Turns", symbol: "n", value: inputs.turns_n, unit: "turns", numFmt: "0.0" });
  const rOD = builder.addInput({ code: "RC-IN6", label: "Coil Outer Diameter", symbol: "OD", value: inputs.outerDiameter_m, unit: "m", numFmt: "0.000" });
  const rID = builder.addInput({ code: "RC-IN7", label: "Coil Inner Diameter", symbol: "ID", value: inputs.innerDiameter_m, unit: "m", numFmt: "0.000" });
  const rLw = builder.addInput({ code: "RC-IN8", label: "Winding Axial Height", symbol: "L_w", value: inputs.windingLength_m, unit: "m", numFmt: "0.000" });
  const rDsurf = builder.addInput({ code: "RC-IN9", label: "Stray Field Query Distance from Outer Surface", symbol: "d_surf", value: inputs.fieldCheckSurfaceDistance_m, unit: "m", numFmt: "0.000" });
  const rTheta = builder.addInput({ code: "RC-IN10", label: "Field Query Angle (0 = lateral, 90 = axial)", symbol: "θ", value: inputs.fieldAngleTheta_deg, unit: "deg", numFmt: "0.0" });
  const rKappa = builder.addInput({ code: "RC-IN11", label: `Plate Electrical Conductivity (${REACTOR_PLATE_MATERIALS[inputs.plateMaterial].label})`, symbol: "κ", value: eddyLoss.conductivity_MS_m, unit: "MS/m", numFmt: "0.00" });
  const rMuR = builder.addInput({ code: "RC-IN12", label: "Plate Relative Magnetic Permeability", symbol: "μ_r", value: eddyLoss.muRelative, unit: "-", numFmt: "0" });
  const rPlateD = builder.addInput({ code: "RC-IN13", label: "Plate Thickness", symbol: "d_plate", value: inputs.plateThickness_mm, unit: "mm", numFmt: "0.0" });
  const rPlateH = builder.addInput({ code: "RC-IN14", label: "Plate Profile Height", symbol: "h_plate", value: inputs.plateHeight_mm, unit: "mm", numFmt: "0.0" });
  const rBeddy = builder.addInput({ code: "RC-IN15", label: "Peak Magnetic Field at Plate Check", symbol: "B_pk,eddy", value: inputs.eddyFieldPeak_mT, unit: "mT", numFmt: "0.00" });
  const rBloop = builder.addInput({ code: "RC-IN16", label: "Parallel Lead Radial RMS Magnetic Field", symbol: "B_loop,rms", value: inputs.loopRadialField_mT_rms, unit: "mT", numFmt: "0.00" });
  const rLoopL = builder.addInput({ code: "RC-IN17", label: "Closed-Loop Parallel Lead Length", symbol: "l_loop", value: inputs.loopLength_m, unit: "m", numFmt: "0.00" });
  const rLoopS = builder.addInput({ code: "RC-IN18", label: "Center-to-Center Lead Spacing", symbol: "s_loop", value: inputs.loopCableSpacing_m, unit: "m", numFmt: "0.000" });
  const rCabOD = builder.addInput({ code: "RC-IN19", label: "Lead Cable Outer Diameter", symbol: "OD_cab", value: inputs.loopCableOD_mm, unit: "mm", numFmt: "0.0" });
  const rCabRdc = builder.addInput({ code: "RC-IN20", label: "Lead Cable DC Resistance", symbol: "R_dc", value: inputs.loopCableDcRes_mOhm_km, unit: "mΩ/km", numFmt: "0.00" });
  const rCeaPg = builder.addInput({ code: "RC-IN21", label: `CEA Statutory Electrical Phase-to-Ground (${clearances.ceaSpec.systemVoltageKv} kV)`, symbol: "CEA_PG", value: clearances.electricalPg_m, unit: "m", numFmt: "0.00" });
  const rTamb = builder.addInput({ code: "RC-IN22", label: "Site Maximum Ambient Temperature", symbol: "T_amb", value: inputs.ambientTemp_C, unit: "°C", numFmt: "0.0" });
  const rTmax = builder.addInput({ code: "RC-IN23", label: `Terminal Max Rated Temp (${TERMINAL_TEMP_LIMITS_C[inputs.terminalPlating].label})`, symbol: "T_max", value: connection.terminalMaxTemp_C, unit: "°C", numFmt: "0.0" });

  // --- Live Formulas ---
  builder.addSection("2. Reactor Electrical, Stray Field, Eddy Loss & Loop Formulas");
  const rDmean = builder.addFormula({ code: "RC-1a", label: "Mean Winding Diameter", symbol: "D_mean", formula: `(D${rOD}+MAX(0.05,MIN(D${rOD}-0.02,D${rID})))/2`, engineValue: strayField.meanDiameter_m, unit: "m", numFmt: "0.0000" });
  const rTbuild = builder.addFormula({ code: "RC-1b", label: "Radial Winding Build Thickness", symbol: "T", formula: `(D${rOD}-MAX(0.05,MIN(D${rOD}-0.02,D${rID})))/2`, engineValue: strayField.radialBuild_T_m, unit: "m", numFmt: "0.0000" });
  const rXL = builder.addFormula({ code: "RC-1c", label: "Inductive Reactance", symbol: "X_L", formula: `2*PI()*D${rFreq}*(D${rLmH}/1000)`, engineValue: results.reactance_ohm, unit: "Ω", numFmt: "0.0000" });
  builder.addFormula({ code: "RC-1d", label: "Single-Phase Reactive Power Rating", symbol: "Q_1φ", formula: `(D${rIr}*D${rIr}*D${rXL})/1E6`, engineValue: results.reactivePower_Mvar_singlePhase, unit: "Mvar", numFmt: "0.0000" });

  const rCenter = builder.addFormula({ code: "RC-2a", label: "Center-to-Query Radius", symbol: "r_center", formula: `MAX(0.1,D${rOD}/2+MAX(0,D${rDsurf}))`, engineValue: strayField.r_center_m, unit: "m", numFmt: "0.0000" });
  const rFtheta = builder.addFormula({ code: "RC-2b", label: "Dipole Angular Directivity Factor", symbol: "f(θ)", formula: `SQRT(POWER(SIN(RADIANS(D${rTheta})),2)+POWER(COS(RADIANS(D${rTheta})),2)/4)`, engineValue: strayField.f_theta, unit: "-", numFmt: "0.00000" });
  const rBrms = builder.addFormula({ code: "RC-2c", label: "Dipole Stray Magnetic Flux Density (RMS)", symbol: "|B|_rms", formula: `((4*PI()*1E-7*D${rTurns}*D${rIr}*D${rDmean}*D${rDmean})/(8*POWER(D${rCenter},3)))*D${rFtheta}*1000`, engineValue: strayField.B_rms_mT, unit: "mT", numFmt: "0.0000" });
  builder.addFormula({ code: "RC-2d", label: "Dipole Stray Magnetic Flux Density (Peak)", symbol: "|B|_pk", formula: `D${rBrms}*SQRT(2)`, engineValue: strayField.B_peak_mT, unit: "mT", numFmt: "0.0000" });

  const rMC1 = builder.addFormula({ code: "RC-3a", label: "Magnetic Clearance MC1 (Open Metallic Parts = 0.5×OD)", symbol: "MC1", formula: `0.5*D${rOD}`, engineValue: clearances.MC1_m, unit: "m", numFmt: "0.000" });
  const rMC2 = builder.addFormula({ code: "RC-3b", label: "Magnetic Clearance MC2 (Closed Loops = 1.0×OD)", symbol: "MC2", formula: `1.0*D${rOD}`, engineValue: clearances.MC2_m, unit: "m", numFmt: "0.000" });
  const rVent = builder.addFormula({ code: "RC-3c", label: "Ventilation Airflow Clearance (1.5×T)", symbol: "Vent_1.5T", formula: `1.5*D${rTbuild}`, engineValue: clearances.ventilation_1_5T_m, unit: "m", numFmt: "0.000" });

  const rDelta = builder.addFormula({ code: "RC-4a", label: "Electromagnetic Skin Penetration Depth", symbol: "δ", formula: `SQRT(2/(2*PI()*D${rFreq}*(D${rKappa}*1E6)*(4*PI()*1E-7*D${rMuR})))*1000`, engineValue: eddyLoss.skinDepth_mm, unit: "mm", numFmt: "0.000" });
  const rGamma = builder.addFormula({ code: "RC-4b", label: "Plate Thickness to Skin Depth Ratio", symbol: "γ", formula: `(D${rPlateD}/1000)/(D${rDelta}/1000)`, engineValue: eddyLoss.gamma, unit: "-", numFmt: "0.0000" });
  builder.addFormula({ code: "RC-4c", label: "Specific Eddy Loss in Thin Non-Magnetic Plate", symbol: "p_eddy", formula: `(POWER(D${rBeddy}/1000,2)*POWER(D${rGamma},3)*(D${rPlateH}/1000))/(6*POWER(4*PI()*1E-7,2)*(D${rKappa}*1E6)*(D${rDelta}/1000))`, engineValue: eddyLoss.specificEddyLoss_W_m, unit: "W/m", numFmt: "0.00" });

  const rAloop = builder.addFormula({ code: "RC-5a", label: "Parallel Lead Closed Loop Area", symbol: "A_loop", formula: `MAX(0.001,MAX(0.05,D${rLoopL})*MAX(0.005,D${rLoopS}))`, engineValue: loopCurrent.loopArea_m2, unit: "m²", numFmt: "0.0000" });
  const rEmf = builder.addFormula({ code: "RC-5b", label: "Faraday Induced Loop EMF", symbol: "EMF", formula: `2*PI()*D${rFreq}*(D${rBloop}/1000)*D${rAloop}`, engineValue: loopCurrent.inducedEmf_V_rms, unit: "V_rms", numFmt: "0.0000" });
  const rRloop = builder.addFormula({ code: "RC-5c", label: "Loop Conductor DC Resistance (Go + Return)", symbol: "R_loop", formula: `(MAX(0.01,D${rCabRdc})/1E6)*2*MAX(0.05,D${rLoopL})`, engineValue: loopCurrent.R_loop_ohm, unit: "Ω", numFmt: "0.000000" });
  const rLloop = builder.addFormula({ code: "RC-5d", label: "Two-Wire Loop Inductance", symbol: "L_loop", formula: `((4*PI()*1E-7)/PI())*LN(MAX(MAX(0.001,(D${rCabOD}/1000)/2)*1.1,MAX(0.005,D${rLoopS}))/MAX(0.001,(D${rCabOD}/1000)/2))*MAX(0.05,D${rLoopL})*1E6`, engineValue: loopCurrent.L_loop_uH, unit: "µH", numFmt: "0.0000" });
  const rXloop = builder.addFormula({ code: "RC-5e", label: "Loop Inductive Reactance", symbol: "X_loop", formula: `2*PI()*D${rFreq}*(D${rLloop}/1E6)`, engineValue: loopCurrent.X_loop_ohm, unit: "Ω", numFmt: "0.000000" });
  const rZloop = builder.addFormula({ code: "RC-5f", label: "Total Closed-Loop Impedance", symbol: "Z_loop", formula: `SQRT(D${rRloop}*D${rRloop}+D${rXloop}*D${rXloop})`, engineValue: loopCurrent.Z_loop_ohm, unit: "Ω", numFmt: "0.000000" });
  builder.addFormula({ code: "RC-5g", label: "Analytical Closed-Loop Circulating Current", symbol: "I_loop", formula: `D${rEmf}/MAX(1E-7,D${rZloop})`, engineValue: loopCurrent.analyticalLoopCurrent_A_rms, unit: "A_rms", numFmt: "0.0" });
  builder.addFormula({ code: "RC-5h", label: "Electromagnetic Vibration Frequency", symbol: "f_vib", formula: `2*D${rFreq}`, engineValue: loopCurrent.mechanicalVibrationFreq_Hz, unit: "Hz", numFmt: "0" });

  builder.addSection("3. Governing Clearances & Heat-Sink Sizing");
  builder.addFormula({ code: "RC-6a", label: "Governing Non-Loop Radial Clearance", symbol: "Gov_non", formula: `MAX(D${rCeaPg},D${rMC1})`, engineValue: clearances.governingRadialNonLoop_m, unit: "m", numFmt: "0.000" });
  builder.addFormula({ code: "RC-6b", label: "Governing Closed-Loop Radial Clearance", symbol: "Gov_loop", formula: `MAX(D${rCeaPg},D${rMC2})`, engineValue: clearances.governingRadialLoop_m, unit: "m", numFmt: "0.000" });
  builder.addFormula({ code: "RC-6c", label: "Governing Vertical Clearance Below Coil", symbol: "Gov_below", formula: `MAX(D${rVent},D${rMC2})`, engineValue: clearances.governingVerticalBelow_m, unit: "m", numFmt: "0.000" });
  builder.addFormula({ code: "RC-7a", label: "Required Heat-Sink Cable Area (2×I_rated rule)", symbol: "MCM_req", formula: `2*D${rIr}`, engineValue: connection.requiredCable_MCM, unit: "MCM", numFmt: "0" });
  builder.addFormula({ code: "RC-7b", label: "Required Heat-Sink Bus-Bar Cross-Section (J<=0.775 A/mm²)", symbol: "A_bus", formula: `D${rIr}/0.775`, engineValue: connection.requiredBusbar_mm2, unit: "mm²", numFmt: "0.0" });
  builder.addFormula({ code: "RC-7c", label: "Effective Allowable Terminal Temperature Rise", symbol: "ΔT_allow", formula: `MAX(0,D${rTmax}-D${rTamb})`, engineValue: connection.effectiveAllowableRise_C, unit: "K", numFmt: "0.0" });

  void rVn;
  void rLw;

  await protectWorksheet(ws);

  // --- Sheet 2: Material & Grounding Reference ---
  const refWs = wb.addWorksheet("Reference & Checklist");
  refWs.columns = [{ width: 24 }, { width: 38 }, { width: 18 }, { width: 16 }, { width: 18 }];
  styleTitleBanner(refWs, "E", "GRIDINTEL — REACTOR PLATE MATERIALS & GROUNDING CHECKLIST", "Standard Conductivity Data & Compliance Summary");
  styleTableHeaderRow(refWs, 4, ["Material Key", "Material Description", "Conductivity (MS/m)", "Rel Perm μ_r", "Ferromagnetic"], 3);
  let rIdx = 5;
  for (const m of Object.values(REACTOR_PLATE_MATERIALS)) {
    const row = refWs.getRow(rIdx++);
    [m.key, m.label, m.conductivity_MS_m, m.muRelative, m.isFerromagnetic ? "YES" : "NO"].forEach((v, idx) => {
      const c = row.getCell(idx + 1);
      c.value = v;
      c.font = { name: EXCEL_FONT_FAMILY, size: 9.5 };
      c.border = EXCEL_THIN_BORDER;
    });
  }
  await protectWorksheet(refWs);

  await addStandardNotesSheet(wb, {
    moduleTitle: "Air-Core Reactor Clearances & Grounding",
    solverModeLabel: modeLabel,
    worstCaseVerification: results.worstCaseVerification,
    overallStatusLabel: results.overallStatus,
    warnings: results.warnings,
    traceEntries: results.traceRows.map((t) => ({
      key: t.key,
      name: t.name,
      symbol: t.symbol,
      value: t.value,
      unit: t.unit,
      verification: t.verification,
      refId: t.clauseRef,
    })),
  });

  return wb;
}

export async function generateReactorExcelBuffer(
  results: ReactorClearanceResult,
  options: ReactorExcelExportOptions = {}
): Promise<Uint8Array> {
  const wb = await buildReactorExcelWorkbook(results, options);
  return generateWorkbookUint8Array(wb);
}

export async function downloadReactorExcel(
  results: ReactorClearanceResult,
  options: ReactorExcelExportOptions = {}
): Promise<void> {
  const bytes = await generateReactorExcelBuffer(results, options);
  triggerExcelDownload(
    bytes,
    options.projectName || `air_core_reactor_${Math.round(results.inputs.nominalVoltageKv)}kv`,
    options.exportDateStr
  );
}
