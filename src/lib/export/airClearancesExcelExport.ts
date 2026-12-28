import {
  CEA_CLEARANCES,
} from "@/lib/ceaClearances";
import {
  EN50341_GAP_CONFIGS,
  EN50341_KZ_FF,
  EN50341_KZ_PF,
  EN50341_KZ_SF,
  IEEE1427_PROPAGATION_SPEED_M_US,
  type AirClearancesUnifiedResult,
} from "@/lib/airClearancesEngine";
import { AIR_CLEARANCES_REGISTRY } from "@/lib/registries/airClearancesRegistry";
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

export type AirClearancesExcelExportOptions = StandardExcelExportOptions;

export async function buildAirClearancesExcelWorkbook(
  results: AirClearancesUnifiedResult,
  options: AirClearancesExcelExportOptions = {}
): Promise<ExcelJS.Workbook> {
  const wb = await createExcelWorkbook();
  const { en50341, ieee1427, ceaBenchmark } = results;
  const isRepro =
    ieee1427.inputs.calculationMode === "reproduction" ||
    en50341.inputs.calculationMode === "reproduction";

  const modeLabel = isRepro ? "PDF / Slide Reproduction Mode" : "Rigorous Physics Mode";

  const { ws, builder } = createStandardMainSheet(
    wb,
    "GRIDINTEL — AIR CLEARANCES & INSULATION COORDINATION WORKBOOK",
    `BS EN 50341-1 / IEEE Std 1427 / IEC 60071-2 / CEA Schedule-2 · Mode: ${modeLabel}`,
    {
      ...options,
      docNumber:
        options.docNumber || `GI-AC-${Math.round(ieee1427.inputs.nominalVoltageKv)}KV-001`,
    }
  );

  // --- PART 1: BS EN 50341-1 ---
  builder.addSection("1. BS EN 50341-1:2012 Overhead Clearance Inputs (Blue = Editable)");
  builder.addInput({
    code: "EN-IN1",
    label: "Nominal System Voltage",
    symbol: "U_n",
    value: en50341.inputs.nominalVoltageKv,
    unit: "kV",
    numFmt: "0.0",
  });
  const rEnUs = builder.addInput({
    code: "EN-IN2",
    label: "Highest System Voltage (Range I <= 245 kV, Range II > 245 kV)",
    symbol: "U_s",
    value: en50341.inputs.Us_kV,
    unit: "kV",
    numFmt: "0.0",
  });
  const rEnH = builder.addInput({
    code: "EN-IN3",
    label: "Site Altitude Above Sea Level",
    symbol: "H_alt",
    value: en50341.inputs.altitudeM,
    unit: "m",
    numFmt: "0",
  });
  const rEnKgSf = builder.addInput({
    code: "EN-IN4",
    label: `Slow-Front Gap Factor (${EN50341_GAP_CONFIGS[en50341.inputs.gapConfig]?.label ?? en50341.inputs.gapConfig})`,
    symbol: "K_g,sf",
    value: en50341.gapFactors.Kg_sf,
    unit: "-",
    numFmt: "0.00",
  });
  const rEnU90 = builder.addInput({
    code: "EN-IN5",
    label: "Insulator String 90% Lightning Withstand Voltage",
    symbol: "U_90%,ff_is",
    value: en50341.inputs.U90_ff_is_kV,
    unit: "kV",
    numFmt: "0.0",
  });
  const rEnDis = builder.addInput({
    code: "EN-IN6",
    label: "Insulator String Length (0 if voltage-only formula governs)",
    symbol: "d_is",
    value: en50341.inputs.insulatorStringLength_m ?? 0,
    unit: "m",
    numFmt: "0.000",
  });
  const rEnKgFfIs = builder.addInput({
    code: "EN-IN7",
    label: "Insulator String Lightning Gap Factor",
    symbol: "K_g,ff_is",
    value: en50341.gapFactors.Kg_ff_is,
    unit: "-",
    numFmt: "0.00",
  });
  const rEnUe2 = builder.addInput({
    code: "EN-IN8",
    label: "2% Slow-Front Overvoltage Phase-to-Earth",
    symbol: "U_e2%,sf",
    value: en50341.inputs.Ue2_sf_kV ?? 0,
    unit: "kV",
    numFmt: "0.0",
  });
  const rEnKcs = builder.addInput({
    code: "EN-IN9",
    label: "Co-ordination Statistical Safety Factor",
    symbol: "K_cs",
    value: en50341.slowFront.Kcs,
    unit: "-",
    numFmt: "0.00",
  });
  const rEnKzFf = builder.addInput({
    code: "EN-IN10",
    label: "EN 50341 Deviation Factor — Fast-Front",
    symbol: "K_z,ff",
    value: EN50341_KZ_FF,
    unit: "-",
    numFmt: "0.000",
  });
  const rEnKzSf = builder.addInput({
    code: "EN-IN11",
    label: "EN 50341 Deviation Factor — Slow-Front",
    symbol: "K_z,sf",
    value: EN50341_KZ_SF,
    unit: "-",
    numFmt: "0.000",
  });
  const rEnKzPf = builder.addInput({
    code: "EN-IN12",
    label: "EN 50341 Deviation Factor — Power-Frequency (50 Hz)",
    symbol: "K_z,pf",
    value: EN50341_KZ_PF,
    unit: "-",
    numFmt: "0.000",
  });

  builder.addSection("2. BS EN 50341-1 Live Clearance Calculations");
  const rEnKgFf = builder.addFormula({
    code: "EN-1",
    label: "Fast-Front Gap Factor",
    symbol: "K_g,ff",
    formula: `0.74+0.26*D${rEnKgSf}`,
    engineValue: en50341.gapFactors.Kg_ff,
    unit: "-",
    numFmt: "0.0000",
    notes: "0.74 + 0.26 * K_g,sf",
  });
  const rEnKgPf = builder.addFormula({
    code: "EN-2",
    label: "Power-Frequency Gap Factor",
    symbol: "K_g,pf",
    formula: `MAX(0.1,1.35*D${rEnKgSf}-0.35*POWER(D${rEnKgSf},2))`,
    engineValue: en50341.gapFactors.Kg_pf,
    unit: "-",
    numFmt: "0.0000",
    notes: "MAX(0.1, 1.35*K_g,sf - 0.35*K_g,sf^2)",
  });

  let rKaFfPe: number;
  let rKaFfPp: number;
  let rKaSf: number;
  let rKaPf: number;

  if (en50341.atmosphericFactors.source === "IEC60071_ANALYTICAL") {
    const rMffPe = builder.addFormula({
      code: "EN-3a",
      label: "IEC Analytical Altitude Exponent — Fast-Front P-E",
      symbol: "m_ff_pe",
      formula: `IF(D${rEnH}=0,0,0.4524+(0.95-0.4524)*MIN(1,MAX(0,(D${rEnUs}-100)/320)))`,
      engineValue: en50341.atmosphericFactors.m_ff_pe,
      unit: "-",
      numFmt: "0.0000",
    });
    const rMffPp = builder.addFormula({
      code: "EN-3b",
      label: "IEC Analytical Altitude Exponent — Fast-Front P-P",
      symbol: "m_ff_pp",
      formula: `IF(D${rEnH}=0,0,0.3412+(0.90-0.3412)*MIN(1,MAX(0,(D${rEnUs}-100)/320)))`,
      engineValue: en50341.atmosphericFactors.m_ff_pp,
      unit: "-",
      numFmt: "0.0000",
    });
    const rMsf = builder.addFormula({
      code: "EN-3c",
      label: "IEC Analytical Altitude Exponent — Slow-Front",
      symbol: "m_sf",
      formula: `IF(D${rEnH}=0,0,1/(1+POWER(MAX(0.1,(MAX(100,D${rEnUe2})*D${rEnKcs})/(750*MAX(1,D${rEnKgSf}))),1.3)))`,
      engineValue: en50341.atmosphericFactors.m_sf,
      unit: "-",
      numFmt: "0.0000",
    });
    const rMpf = builder.addFormula({
      code: "EN-3d",
      label: "IEC Analytical Altitude Exponent — 50 Hz",
      symbol: "m_pf",
      formula: `IF(D${rEnH}=0,0,0.5216+(0.95-0.5216)*MIN(1,MAX(0,(D${rEnUs}-100)/320)))`,
      engineValue: en50341.atmosphericFactors.m_pf,
      unit: "-",
      numFmt: "0.0000",
    });
    rKaFfPe = builder.addFormula({
      code: "EN-4a",
      label: "Atmospheric Factor — Fast-Front P-E",
      symbol: "k_a,ff_pe",
      formula: `IF(D${rEnH}=0,1,EXP((-D${rMffPe}*D${rEnH})/8150))`,
      engineValue: en50341.atmosphericFactors.ff_pe,
      unit: "-",
      numFmt: "0.0000",
    });
    rKaFfPp = builder.addFormula({
      code: "EN-4b",
      label: "Atmospheric Factor — Fast-Front P-P",
      symbol: "k_a,ff_pp",
      formula: `IF(D${rEnH}=0,1,EXP((-D${rMffPp}*D${rEnH})/8150))`,
      engineValue: en50341.atmosphericFactors.ff_pp,
      unit: "-",
      numFmt: "0.0000",
    });
    rKaSf = builder.addFormula({
      code: "EN-4c",
      label: "Atmospheric Factor — Slow-Front",
      symbol: "k_a,sf",
      formula: `IF(D${rEnH}=0,1,EXP((-D${rMsf}*D${rEnH})/8150))`,
      engineValue: en50341.atmosphericFactors.sf,
      unit: "-",
      numFmt: "0.0000",
    });
    rKaPf = builder.addFormula({
      code: "EN-4d",
      label: "Atmospheric Factor — Power-Frequency (50 Hz)",
      symbol: "k_a,pf",
      formula: `IF(D${rEnH}=0,1,EXP((-D${rMpf}*D${rEnH})/8150))`,
      engineValue: en50341.atmosphericFactors.pf,
      unit: "-",
      numFmt: "0.0000",
    });
  } else {
    rKaFfPe = builder.addInput({
      code: "EN-4a",
      label: `Atmospheric Factor — Fast-Front P-E (${en50341.atmosphericFactors.source})`,
      symbol: "k_a,ff_pe",
      value: en50341.atmosphericFactors.ff_pe,
      unit: "-",
      numFmt: "0.0000",
    });
    rKaFfPp = builder.addInput({
      code: "EN-4b",
      label: `Atmospheric Factor — Fast-Front P-P (${en50341.atmosphericFactors.source})`,
      symbol: "k_a,ff_pp",
      value: en50341.atmosphericFactors.ff_pp,
      unit: "-",
      numFmt: "0.0000",
    });
    rKaSf = builder.addInput({
      code: "EN-4c",
      label: `Atmospheric Factor — Slow-Front (${en50341.atmosphericFactors.source})`,
      symbol: "k_a,sf",
      value: en50341.atmosphericFactors.sf,
      unit: "-",
      numFmt: "0.0000",
    });
    rKaPf = builder.addInput({
      code: "EN-4d",
      label: `Atmospheric Factor — Power-Frequency (${en50341.atmosphericFactors.source})`,
      symbol: "k_a,pf",
      value: en50341.atmosphericFactors.pf,
      unit: "-",
      numFmt: "0.0000",
    });
  }

  const rEnDelFfV = builder.addFormula({
    code: "EN-5a",
    label: "Fast-Front Phase-to-Earth Voltage Term",
    symbol: "D_el,ff(V)",
    formula: `D${rEnU90}/(530*D${rKaFfPe}*D${rEnKzFf}*D${rEnKgFf})`,
    engineValue: en50341.fastFront.Del_voltage_m,
    unit: "m",
    numFmt: "0.0000",
  });
  const rEnDelFf = builder.addFormula({
    code: "EN-5b",
    label: "Fast-Front Governing Phase-to-Earth Clearance",
    symbol: "D_el,ff",
    formula: `IF(D${rEnDis}>0,MAX(D${rEnDelFfV},(1/D${rKaFfPe})*(D${rEnKgFfIs}/D${rEnKgFf})*D${rEnDis}),D${rEnDelFfV})`,
    engineValue: en50341.fastFront.Del_m,
    unit: "m",
    numFmt: "0.0000",
  });
  const rEnDppFf = builder.addFormula({
    code: "EN-5c",
    label: "Fast-Front Phase-to-Phase Clearance",
    symbol: "D_pp,ff",
    formula: `(1.2*D${rEnU90})/(530*D${rKaFfPp}*D${rEnKzFf}*D${rEnKgFf})`,
    engineValue: en50341.fastFront.Dpp_m,
    unit: "m",
    numFmt: "0.0000",
  });

  const slowActive = en50341.slowFront.applicable && en50341.slowFront.Del_m !== null && en50341.slowFront.Dpp_m !== null;
  let rEnDelSf = 0;
  let rEnDppSf = 0;
  if (slowActive) {
    rEnDelSf = builder.addFormula({
      code: "EN-6a",
      label: "Slow-Front Phase-to-Earth Clearance",
      symbol: "D_el,sf",
      formula: `IF(D${rEnUe2}>0,2.174*(EXP((D${rEnKcs}*D${rEnUe2})/(1080*D${rKaSf}*D${rEnKzSf}*D${rEnKgSf}))-1),0)`,
      engineValue: en50341.slowFront.Del_m!,
      unit: "m",
      numFmt: "0.0000",
    });
    rEnDppSf = builder.addFormula({
      code: "EN-6b",
      label: "Slow-Front Phase-to-Phase Clearance",
      symbol: "D_pp,sf",
      formula: `IF(D${rEnUe2}>0,2.174*(EXP((1.4*D${rEnKcs}*D${rEnUe2})/(1080*D${rKaSf}*D${rEnKzSf}*D${rEnKgSf}))-1),0)`,
      engineValue: en50341.slowFront.Dpp_m!,
      unit: "m",
      numFmt: "0.0000",
    });
  }

  const rEnD50Pe = builder.addFormula({
    code: "EN-7a",
    label: "50 Hz Power-Frequency Phase-to-Earth Clearance",
    symbol: "D_50Hz,pe",
    formula: `1.642*POWER(MAX(0,EXP(D${rEnUs}/(750*SQRT(3)*D${rKaPf}*D${rEnKzPf}*D${rEnKgPf}))-1),0.83)`,
    engineValue: en50341.powerFrequency.D50Hz_pe_m,
    unit: "m",
    numFmt: "0.0000",
  });
  const rEnD50Pp = builder.addFormula({
    code: "EN-7b",
    label: "50 Hz Power-Frequency Phase-to-Phase Clearance",
    symbol: "D_50Hz,pp",
    formula: `1.642*POWER(MAX(0,EXP(D${rEnUs}/(750*D${rKaPf}*D${rEnKzPf}*D${rEnKgPf}))-1),0.83)`,
    engineValue: en50341.powerFrequency.D50Hz_pp_m,
    unit: "m",
    numFmt: "0.0000",
  });
  builder.addFormula({
    code: "EN-8a",
    label: "BS EN 50341 Governing Phase-to-Earth Clearance",
    symbol: "D_el,gov",
    formula: slowActive ? `MAX(D${rEnDelFf},D${rEnDelSf},D${rEnD50Pe})` : `MAX(D${rEnDelFf},D${rEnD50Pe})`,
    engineValue: en50341.governing.Del_m,
    unit: "m",
    numFmt: "0.0000",
    notes: `Driver: ${en50341.governing.Del_driver}`,
  });
  builder.addFormula({
    code: "EN-8b",
    label: "BS EN 50341 Governing Phase-to-Phase Clearance",
    symbol: "D_pp,gov",
    formula: slowActive ? `MAX(D${rEnDppFf},D${rEnDppSf},D${rEnD50Pp})` : `MAX(D${rEnDppFf},D${rEnD50Pp})`,
    engineValue: en50341.governing.Dpp_m,
    unit: "m",
    numFmt: "0.0000",
    notes: `Driver: ${en50341.governing.Dpp_driver}`,
  });

  // --- PART 3: IEEE Std 1427 Substation Surge & Gallet BSL ---
  builder.addSection("3. IEEE Std 1427 Substation Insulation & Clearance Inputs (Blue = Editable)");
  const rIeeeVn = builder.addInput({ code: "IE-IN1", label: "Nominal System Voltage", symbol: "V_n", value: ieee1427.inputs.nominalVoltageKv, unit: "kV", numFmt: "0.0" });
  const rIeeeVmax = builder.addInput({ code: "IE-IN2", label: "Maximum Continuous System Voltage", symbol: "V_max", value: ieee1427.inputs.maxVoltageKv, unit: "kV", numFmt: "0.0" });
  const rIeeeAlt = builder.addInput({ code: "IE-IN3", label: "Substation Elevation Above Sea Level", symbol: "A_m", value: ieee1427.inputs.altitudeM, unit: "m", numFmt: "0" });
  const rIeeeNLines = builder.addInput({ code: "IE-IN4", label: "Number of Transmission Lines Connected to Bus", symbol: "n_lines", value: ieee1427.inputs.nLinesToBus, unit: "Nos", numFmt: "0" });
  const rIeeeKs = builder.addInput({ code: "IE-IN5", label: `Surge Steepness Constant (${ieee1427.inputs.conductorsPerPhase}-bundle)`, symbol: "K_s", value: ieee1427.surgeSteepness.Ks, unit: "kV·km/µs", numFmt: "0" });
  const rIeeeEd = builder.addInput({ code: "IE-IN6", label: "Arrester Lightning Discharge Voltage", symbol: "E_d", value: ieee1427.inputs.arresterDischargeVoltage_Ed_kV, unit: "kV", numFmt: "0.0" });
  const rIeeeE = builder.addInput({ code: "IE-IN7", label: "Incoming Lightning Surge Crest", symbol: "E_crest", value: ieee1427.inputs.incomingSurgeCrest_E_kV, unit: "kV", numFmt: "0.0" });
  const rIeeeTau = builder.addInput({ code: "IE-IN8", label: "Surge Tail Time Constant", symbol: "τ", value: ieee1427.inputs.tailTimeConstant_tau_us, unit: "µs", numFmt: "0.0" });
  const rIeeeZ = builder.addInput({ code: "IE-IN9", label: "Station Surge Impedance", symbol: "Z", value: ieee1427.inputs.surgeImpedance_Z_ohm, unit: "Ω", numFmt: "0.0" });
  const rIeeedA = builder.addInput({ code: "IE-IN10", label: "Distance Arrester to Junction J", symbol: "d_A", value: ieee1427.inputs.distanceArresterToJ_m, unit: "m", numFmt: "0.0" });
  const rIeeedT = builder.addInput({ code: "IE-IN11", label: "Distance Transformer to Junction J", symbol: "d_T", value: ieee1427.inputs.distanceTransformerToJ_m, unit: "m", numFmt: "0.0" });
  const rIeeedB = builder.addInput({ code: "IE-IN12", label: "Distance Bus/Breaker to Junction J", symbol: "d_B", value: ieee1427.inputs.distanceBusToJ_m, unit: "m", numFmt: "0.0" });
  const rIeeeCT = builder.addInput({ code: "IE-IN13", label: "Transformer Bushings/Winding Capacitance", symbol: "C_T", value: ieee1427.inputs.transformerCap_CT_nF, unit: "nF", numFmt: "0.00" });
  const rIeeeBFR = builder.addInput({ code: "IE-IN14", label: "Line Backflashover Rate", symbol: "BFR_100", value: ieee1427.inputs.bfr_per100kmYr, unit: "/100km-yr", numFmt: "0.00" });
  const rIeeeMTBF = builder.addInput({ code: "IE-IN15", label: "Design Mean Time Between Failures", symbol: "MTBF", value: ieee1427.inputs.mtbf_yr, unit: "yr", numFmt: "0" });
  const rIeeeSF = builder.addInput({ code: "IE-IN16", label: "Non-Self-Restoring Safety Factor", symbol: "SF", value: ieee1427.inputs.safetyFactorNonSelfRestoring, unit: "-", numFmt: "0.00" });
  const rIeeeBilSel = builder.addInput({ code: "IE-IN17", label: "Selected Equipment BIL", symbol: "BIL_sel", value: ieee1427.insulation.selectedBIL_kV, unit: "kV", numFmt: "0" });
  const rIeeeKPF = builder.addInput({ code: "IE-IN18", label: `Power-Frequency Bias Factor (${ieee1427.inputs.phaseConfig})`, symbol: "K_PF", value: ieee1427.KPF, unit: "-", numFmt: "0.00" });
  const rIeeeE2 = builder.addInput({ code: "IE-IN19", label: "2% Switching Surge Overvoltage", symbol: "E_2", value: ieee1427.inputs.E2_pu, unit: "p.u.", numFmt: "0.00" });
  const rIeeeV3E2 = builder.addInput({ code: "IE-IN20", label: "Substation Ratio (V_3 / E_2)", symbol: "V_3/E_2", value: ieee1427.inputs.V3_over_E2, unit: "-", numFmt: "0.000" });
  const rIeeeV3Line = builder.addInput({ code: "IE-IN21", label: "Connected Line Switching Withstand", symbol: "V_3,line", value: ieee1427.inputs.lineWithstand_V3_pu, unit: "p.u.", numFmt: "0.00" });
  const rIeeeSigPg = builder.addInput({ code: "IE-IN22", label: "P-G Switching Flashover Coeff. of Variation", symbol: "σ_pg", value: ieee1427.inputs.sigmaOverCFO_pg, unit: "-", numFmt: "0.000" });
  const rIeeeKgPg = builder.addInput({ code: "IE-IN23", label: "P-G Switching Gap Factor", symbol: "K_g,pg", value: ieee1427.inputs.gapFactor_Kg_pg, unit: "-", numFmt: "0.00" });
  const rIeeeMPg = builder.addInput({ code: "IE-IN24", label: "P-G Switching Altitude Exponent", symbol: "m_pg", value: ieee1427.inputs.altitudeExponent_m_pg, unit: "-", numFmt: "0.00" });
  const rIeeeV30 = builder.addInput({ code: "IE-IN25", label: "P-P Switching Voltage Ratio V_30", symbol: "V_30", value: ieee1427.inputs.V30_pp_pu, unit: "p.u.", numFmt: "0.00" });
  const rIeeeSigPp = builder.addInput({ code: "IE-IN26", label: "P-P Switching Flashover Coeff. of Variation", symbol: "σ_pp", value: ieee1427.inputs.sigmaOverCFO_pp, unit: "-", numFmt: "0.000" });
  const rIeeeAlpha = builder.addInput({ code: "IE-IN27", label: "P-P Voltage Component Sharing α", symbol: "α_pp", value: ieee1427.inputs.alpha_pp, unit: "-", numFmt: "0.00" });
  const rIeeeKL = builder.addInput({ code: "IE-IN28", label: "P-P Gap Conversion Factor", symbol: "K_L", value: ieee1427.inputs.KL_pp, unit: "-", numFmt: "0.00" });
  const rIeeeKgPp = builder.addInput({ code: "IE-IN29", label: "P-P Switching Gap Factor", symbol: "K_g,pp", value: ieee1427.inputs.gapFactor_Kg_pp, unit: "-", numFmt: "0.00" });
  const rIeeeMPp = builder.addInput({ code: "IE-IN30", label: "P-P Switching Altitude Exponent", symbol: "m_pp", value: ieee1427.inputs.altitudeExponent_m_pp, unit: "-", numFmt: "0.00" });
  const rCeaPE = builder.addInput({ code: "CEA-IN1", label: `CEA Statutory Phase-to-Earth (${ceaBenchmark.ceaSpec.systemVoltageKv} kV)`, symbol: "CEA_PE", value: ceaBenchmark.ceaSpec.phaseToEarth.conductorStructure, unit: "m", numFmt: "0.00" });
  const rCeaPP = builder.addInput({ code: "CEA-IN2", label: `CEA Statutory Phase-to-Phase (${ceaBenchmark.ceaSpec.systemVoltageKv} kV)`, symbol: "CEA_PP", value: ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor, unit: "m", numFmt: "0.00" });

  builder.addSection("4. IEEE Std 1427 Live Calculations & Cross-Standard Envelope");
  const rTA = builder.addFormula({ code: "IE-1a", label: "Arrester Lead Travel Time", symbol: "T_A", formula: `D${rIeeedA}/${IEEE1427_PROPAGATION_SPEED_M_US}`, engineValue: ieee1427.travelTimes_us.TA, unit: "µs", numFmt: "0.000000" });
  const rTT = builder.addFormula({ code: "IE-1b", label: "Transformer Lead Travel Time", symbol: "T_T", formula: `D${rIeeedT}/${IEEE1427_PROPAGATION_SPEED_M_US}`, engineValue: ieee1427.travelTimes_us.TT, unit: "µs", numFmt: "0.000000" });
  const rTB = builder.addFormula({ code: "IE-1c", label: "Bus/Breaker Lead Travel Time", symbol: "T_B", formula: `D${rIeeedB}/${IEEE1427_PROPAGATION_SPEED_M_US}`, engineValue: ieee1427.travelTimes_us.TB, unit: "µs", numFmt: "0.000000" });
  const rVpf = builder.addFormula({ code: "IE-2a", label: "Power-Frequency Bias Voltage", symbol: "V_PF", formula: `(SQRT(2)/SQRT(3))*D${rIeeeVn}*D${rIeeeKPF}`, engineValue: ieee1427.VPF_kV, unit: "kV", numFmt: "0.0000" });
  const rVbase =
    isRepro && Math.abs(ieee1427.inputs.maxVoltageKv - 242) < 1e-6
      ? builder.addStaticValue({
          code: "IE-2b",
          label: "Line-to-Neutral Peak Base Voltage (Slide Reproduction Value)",
          symbol: "V_base",
          value: ieee1427.Vbase_kV,
          unit: "kV",
          numFmt: "0.00",
        })
      : builder.addFormula({
          code: "IE-2b",
          label: "Line-to-Neutral Peak Base Voltage",
          symbol: "V_base",
          formula: `D${rIeeeVmax}*SQRT(2)/SQRT(3)`,
          engineValue: ieee1427.Vbase_kV,
          unit: "kV",
          numFmt: "0.0000",
        });

  const rDmT = builder.addFormula({ code: "IE-3a", label: "Transformer Limiting Surge Distance", symbol: "d_m,T", formula: `1/((D${rIeeeBFR}/100)*D${rIeeeNLines}*D${rIeeeMTBF})`, engineValue: ieee1427.surgeSteepness.dm_transformer_km, unit: "km", numFmt: "0.0000" });
  const rDmB = builder.addFormula({ code: "IE-3b", label: "Equipment Limiting Surge Distance", symbol: "d_m,B", formula: `1/((D${rIeeeBFR}/100)*D${rIeeeMTBF})`, engineValue: ieee1427.surgeSteepness.dm_equipment_km, unit: "km", numFmt: "0.0000" });
  const rST = builder.addFormula({ code: "IE-3c", label: "Transformer Incoming Surge Steepness", symbol: "S_T", formula: `ROUND(D${rIeeeKs}/D${rDmT},0)`, engineValue: ieee1427.surgeSteepness.S_transformer_kV_us, unit: "kV/µs", numFmt: "0" });
  const rSB = builder.addFormula({ code: "IE-3d", label: "Equipment Incoming Surge Steepness", symbol: "S_B", formula: `ROUND(D${rIeeeKs}/D${rDmB},0)`, engineValue: ieee1427.surgeSteepness.S_equipment_kV_us, unit: "kV/µs", numFmt: "0" });

  const rEb =
    ieee1427.inputs.Eb_override_kV !== undefined
      ? builder.addInput({ code: "IE-4a", label: "Bus Surge Voltage E_b (User Override)", symbol: "E_b", value: ieee1427.insulation.Eb_kV, unit: "kV", numFmt: "0.00" })
      : builder.addFormula({ code: "IE-4a", label: "Bus/Equipment Surge Voltage", symbol: "E_b", formula: `MIN(2*D${rIeeeE},D${rIeeeEd}+2*D${rSB}*(D${rTA}+D${rTB}))`, engineValue: ieee1427.insulation.Eb_kV, unit: "kV", numFmt: "0.00" });
  const rEt =
    ieee1427.inputs.Et_override_kV !== undefined
      ? builder.addInput({ code: "IE-4b", label: "Transformer Surge Voltage E_t (User Override)", symbol: "E_t", value: ieee1427.insulation.Et_kV, unit: "kV", numFmt: "0.00" })
      : builder.addFormula({ code: "IE-4b", label: "Transformer Surge Voltage", symbol: "E_t", formula: `MIN(2*D${rIeeeE},D${rIeeeEd}+2*D${rST}*(D${rTA}+D${rTT}))`, engineValue: ieee1427.insulation.Et_kV, unit: "kV", numFmt: "0.00" });

  const rTcrest = builder.addFormula({
    code: "IE-4c",
    label: "Incoming Surge Crest Time",
    symbol: "t_crest",
    formula: `-MAX(1,D${rIeeeTau})*LN(MIN(0.9999,MAX(0.0001,(0.77*D${rIeeeEd}+D${rVpf})/(2*D${rIeeeE}))))`,
    engineValue: ieee1427.insulation.t_crest_us,
    unit: "µs",
    numFmt: "0.0000",
  });
  const rTTus = builder.addFormula({
    code: "IE-4d",
    label: "Transformer Oscillation Time-to-Crest",
    symbol: "t_T",
    formula: `PI()*SQRT((D${rTA}+D${rTT})*(D${rIeeeZ}*D${rIeeeCT}*0.001+D${rTT}+D${rTA}))+(D${rIeeeEd}+D${rVpf})/MAX(1,D${rST})`,
    engineValue: ieee1427.insulation.tT_us,
    unit: "µs",
    numFmt: "0.0000",
  });
  const rDelta = builder.addFormula({
    code: "IE-5a",
    label: "Relative Air Density Factor δ",
    symbol: "δ",
    formula: `EXP(-(D${rIeeeAlt}/1000)/8.6)`,
    engineValue: ieee1427.insulation.delta,
    unit: "-",
    numFmt: "0.0000",
  });
  const rReqBilTx = builder.addFormula({
    code: "IE-5b",
    label: "Required Transformer BIL",
    symbol: "BIL_req,TX",
    formula: `IF(D${rTcrest}<60,IF(D${rTTus}>3,D${rIeeeSF}*D${rEt},IF(D${rEt}/D${rIeeeEd}>1.1,(D${rIeeeSF}*D${rEt})/1.1,D${rIeeeSF}*D${rIeeeEd})),D${rIeeeSF}*D${rIeeeEd})`,
    engineValue: ieee1427.insulation.requiredBIL_transformer_kV,
    unit: "kV",
    numFmt: "0.00",
  });
  const rReqBilAir = builder.addFormula({
    code: "IE-5c",
    label: "Required Self-Restoring Air BIL at Site Altitude",
    symbol: "BIL_req,air",
    formula: `IF(D${rEb}/D${rIeeeEd}<=1.15,D${rIeeeEd}/D${rDelta},D${rEb}/D${rDelta})`,
    engineValue: ieee1427.insulation.requiredBIL_selfRestoring_kV,
    unit: "kV",
    numFmt: "0.00",
  });
  builder.addFormula({
    code: "IE-5d",
    label: "Selected Equipment BIL Adequacy Check",
    symbol: "BIL_OK",
    formula: `IF(D${rIeeeBilSel}>=MAX(D${rReqBilTx},D${rReqBilAir}),"ADEQUATE","INADEQUATE")`,
    engineValue: ieee1427.insulation.isSelectedBILAdequate ? "ADEQUATE" : "INADEQUATE",
    unit: "-",
    isNumericDiff: false,
    statusTone: ieee1427.insulation.isSelectedBILAdequate ? "PASS" : "FAIL",
  });

  const rSpgBil = builder.addFormula({ code: "IE-6a", label: "BIL Phase-to-Ground Clearance", symbol: "S_p-g(BIL)", formula: `D${rIeeeBilSel}/526`, engineValue: ieee1427.bilClearances.Sp_g_m, unit: "m", numFmt: "0.0000" });
  const rSppBil = builder.addFormula({ code: "IE-6b", label: "BIL Phase-to-Phase Clearance", symbol: "S_p-p(BIL)", formula: `1.1*D${rSpgBil}`, engineValue: ieee1427.bilClearances.Sp_p_m, unit: "m", numFmt: "0.0000" });

  const rV3gov = builder.addFormula({ code: "IE-7a", label: "Governing Switching Surge V_3 (p.u.)", symbol: "V_3,pu", formula: `MAX(0.1,D${rIeeeV3E2}*D${rIeeeE2},D${rIeeeV3Line})`, engineValue: ieee1427.bslPhaseToGround.V3_governing_pu, unit: "p.u.", numFmt: "0.0000" });
  const rCfoSea = builder.addFormula({ code: "IE-7b", label: "Phase-to-Ground Critical Flashover Voltage (Sea Level)", symbol: "CFO_sea", formula: `(D${rV3gov}/MAX(0.05,1-3*D${rIeeeSigPg}))*D${rVbase}`, engineValue: ieee1427.bslPhaseToGround.CFO_sea_kV, unit: "kV", numFmt: "0.00" });
  const rAltPg =
    isRepro && Math.abs(ieee1427.inputs.altitudeM - 2000) < 1e-6
      ? builder.addStaticValue({ code: "IE-7c", label: "P-G Altitude Factor (Slide Repro 0.820)", symbol: "δ^m_pg", value: ieee1427.bslPhaseToGround.altFactor, unit: "-", numFmt: "0.0000" })
      : builder.addFormula({ code: "IE-7c", label: "P-G Switching Altitude Factor", symbol: "δ^m_pg", formula: `IF(D${rIeeeAlt}=0,1,POWER(D${rDelta},D${rIeeeMPg}))`, engineValue: ieee1427.bslPhaseToGround.altFactor, unit: "-", numFmt: "0.0000" });

  const rSlgAlt = builder.addFormula({
    code: "IE-7d",
    label: "BSL Gallet Phase-to-Ground Clearance (Site Altitude)",
    symbol: "S_LG,alt",
    formula: `MIN(20,8/MAX(0.4,(3400*D${rIeeeKgPg}*D${rAltPg}/D${rCfoSea})-1))`,
    engineValue: ieee1427.bslPhaseToGround.SLG_alt_m,
    unit: "m",
    numFmt: "0.0000",
  });

  const rCfoP = builder.addFormula({
    code: "IE-8a",
    label: "Phase-to-Phase Critical Flashover Voltage",
    symbol: "CFO_p",
    formula: `((D${rIeeeV30}/MAX(0.05,1-3*D${rIeeeSigPp}))/MAX(0.05,1-D${rIeeeAlpha}*(1-D${rIeeeKL})))*D${rVbase}`,
    engineValue: ieee1427.bslPhaseToPhase.CFOp_kV,
    unit: "kV",
    numFmt: "0.00",
  });
  const rAltPp =
    isRepro && Math.abs(ieee1427.inputs.altitudeM - 2000) < 1e-6
      ? builder.addStaticValue({ code: "IE-8b", label: "P-P Altitude Factor (Slide Repro 0.811)", symbol: "δ^m_pp", value: ieee1427.bslPhaseToPhase.altFactor, unit: "-", numFmt: "0.0000" })
      : builder.addFormula({ code: "IE-8b", label: "P-P Switching Altitude Factor", symbol: "δ^m_pp", formula: `IF(D${rIeeeAlt}=0,1,POWER(D${rDelta},D${rIeeeMPp}))`, engineValue: ieee1427.bslPhaseToPhase.altFactor, unit: "-", numFmt: "0.0000" });

  const rSppAlt = builder.addFormula({
    code: "IE-8c",
    label: "BSL Gallet Phase-to-Phase Clearance (Site Altitude)",
    symbol: "S_pp,alt",
    formula: `MIN(20,8/MAX(0.4,(3400*D${rIeeeKgPp}*D${rAltPp}/D${rCfoP})-1))`,
    engineValue: ieee1427.bslPhaseToPhase.Spp_alt_m,
    unit: "m",
    numFmt: "0.0000",
  });

  const rGovSpg = builder.addFormula({ code: "IE-9a", label: "IEEE 1427 Governing Phase-to-Ground Clearance", symbol: "S_pg,gov", formula: `MAX(D${rSpgBil},D${rSlgAlt})`, engineValue: ieee1427.governing.Spg_m, unit: "m", numFmt: "0.0000" });
  const rGovSpp = builder.addFormula({ code: "IE-9b", label: "IEEE 1427 Governing Phase-to-Phase Clearance", symbol: "S_pp,gov", formula: `MAX(D${rSppBil},D${rSppAlt})`, engineValue: ieee1427.governing.Spp_m, unit: "m", numFmt: "0.0000" });
  builder.addFormula({ code: "CEA-1", label: "Recommended Substation Envelope Phase-to-Earth (max CEA, IEEE)", symbol: "Design P-E", formula: `MAX(D${rCeaPE},D${rGovSpg})`, engineValue: ceaBenchmark.recommendedDesignPhaseToEarth_m, unit: "m", numFmt: "0.0000" });
  builder.addFormula({ code: "CEA-2", label: "Recommended Substation Envelope Phase-to-Phase (max CEA, IEEE)", symbol: "Design P-P", formula: `MAX(D${rCeaPP},D${rGovSpp})`, engineValue: ceaBenchmark.recommendedDesignPhaseToPhase_m, unit: "m", numFmt: "0.0000" });

  await protectWorksheet(ws);

  // --- Sheet 2: Gap Matrix & CEA Table ---
  const refWs = wb.addWorksheet("Gap Matrix & CEA");
  refWs.columns = [
    { width: 28 },
    { width: 10 },
    { width: 10 },
    { width: 10 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 14 },
    { width: 14 },
  ];
  styleTitleBanner(
    refWs,
    "L",
    "GRIDINTEL — EN 50341 GAP MATRIX & CEA SCHEDULE-2 REFERENCE",
    "Exported Engine Gap Configuration Comparison & Statutory Voltage Clearances"
  );
  styleTableHeaderRow(
    refWs,
    4,
    ["Gap Config", "Kg_sf", "Kg_ff", "Kg_pf", "Del_ff", "Dpp_ff", "Del_sf", "Dpp_sf", "D50_pe", "D50_pp", "Gov Del", "Gov Dpp"],
    2
  );
  let rIdx = 5;
  for (const g of en50341.allGapConfigsMatrix) {
    const row = refWs.getRow(rIdx++);
    const vals: Array<string | number> = [
      g.label,
      g.Kg_sf,
      g.Kg_ff,
      g.Kg_pf,
      g.Del_ff_m,
      g.Dpp_ff_m,
      g.Del_sf_m ?? "-",
      g.Dpp_sf_m ?? "-",
      g.D50Hz_pe_m,
      g.D50Hz_pp_m,
      g.governingDel_m,
      g.governingDpp_m,
    ];
    vals.forEach((v, idx) => {
      const c = row.getCell(idx + 1);
      c.value = v;
      c.font = { name: EXCEL_FONT_FAMILY, size: 9.5, bold: idx >= 10 };
      c.border = EXCEL_THIN_BORDER;
      if (typeof v === "number") {
        c.numFmt = "0.000";
        c.alignment = { horizontal: "right" };
      }
    });
  }

  rIdx += 2;
  styleTableHeaderRow(
    refWs,
    rIdx++,
    ["Voltage (kV)", "Label", "P-E Cond-Struct (m)", "P-E Rod-Struct (m)", "P-P Cond-Cond (m)", "P-P Rod-Struct (m)", "Sectional (m)", "Ground (m)", "Insul Base (m)", "-", "-", "-"],
    3
  );
  for (const spec of CEA_CLEARANCES) {
    const row = refWs.getRow(rIdx++);
    const vals: Array<string | number> = [
      spec.systemVoltageKv,
      spec.label,
      spec.phaseToEarth.conductorStructure,
      spec.phaseToEarth.rodStructure ?? "-",
      spec.phaseToPhase.conductorConductor,
      spec.phaseToPhase.rodStructure ?? "-",
      spec.safetyWorkingClearanceM,
      spec.groundClearanceM,
      spec.insulatorHeightFromGroundM,
      "-",
      "-",
      "-",
    ];
    vals.forEach((v, idx) => {
      const c = row.getCell(idx + 1);
      c.value = v;
      c.font = { name: EXCEL_FONT_FAMILY, size: 9.5 };
      c.border = EXCEL_THIN_BORDER;
    });
  }
  await protectWorksheet(refWs);

  // --- Sheet 3: Notes ---
  const traceEntries: NotesTraceEntry[] = results.traceRows.map((t) => ({
    key: t.key,
    name: t.name,
    symbol: t.symbol,
    value: t.value,
    unit: t.unit,
    verification: t.verification,
    refId: t.clauseRef,
  }));
  traceEntries.push({
    key: "cea_design_envelope",
    name: "Recommended Substation Envelope P-E / P-P",
    symbol: "Design",
    value: `${ceaBenchmark.recommendedDesignPhaseToEarth_m.toFixed(2)} / ${ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2)}`,
    unit: "m",
    verification: "VERIFIED",
    refId: AIR_CLEARANCES_REGISTRY.ceaSchedule2,
  });

  await addStandardNotesSheet(wb, {
    moduleTitle: "Air Clearances & Insulation Coordination",
    solverModeLabel: modeLabel,
    worstCaseVerification: results.overallWorstCaseVerification,
    overallStatusLabel: ieee1427.insulation.isSelectedBILAdequate
      ? "BIL ADEQUATE"
      : "BIL INADEQUATE — UPGRADE REQUIRED",
    warnings: [...en50341.warnings, ...ieee1427.warnings],
    traceEntries,
  });

  return wb;
}

export async function generateAirClearancesExcelBuffer(
  results: AirClearancesUnifiedResult,
  options: AirClearancesExcelExportOptions = {}
): Promise<Uint8Array> {
  const wb = await buildAirClearancesExcelWorkbook(results, options);
  return generateWorkbookUint8Array(wb);
}

export async function downloadAirClearancesExcel(
  results: AirClearancesUnifiedResult,
  options: AirClearancesExcelExportOptions = {}
): Promise<void> {
  const bytes = await generateAirClearancesExcelBuffer(results, options);
  triggerExcelDownload(
    bytes,
    options.projectName || `air_clearances_${Math.round(results.ieee1427.inputs.nominalVoltageKv)}kv`,
    options.exportDateStr
  );
}
