import {
  EN50341_GAP_CONFIGS,
  type AirClearancesUnifiedResult,
  type En50341GapMatrixRow,
} from "@/lib/airClearancesEngine";
import { AIR_CLEARANCES_REGISTRY } from "@/lib/registries/airClearancesRegistry";
import type { VerificationTag } from "@/lib/types/verification";
import type {
  ReportDocumentMeta,
  ReportInputGroup,
  ReportStepCalculation,
  ReportVerificationRow,
  ReportWarningsData,
} from "./reportTypes";

export interface AirClearancesBenchmarkRow {
  criterion: string;
  en50341Value: string;
  ieee1427Value: string;
  ceaStatutory: string;
  recommendedDesign: string;
  status: "PASS" | "FAIL" | "ALTITUDE_GOVERNS";
}

export interface AirClearancesGapRowFormatted {
  label: string;
  isSelected: boolean;
  kgSf: string;
  kgFf: string;
  kgPf: string;
  delFfM: string;
  dppFfM: string;
  delSfM: string;
  dppSfM: string;
  d50PeM: string;
  d50PpM: string;
  govDelM: string;
  govDppM: string;
}

export interface AirClearancesReportData {
  meta: ReportDocumentMeta;
  inputGroups: ReportInputGroup[];
  steps: ReportStepCalculation[];
  gapMatrixRows: AirClearancesGapRowFormatted[];
  benchmarkRows: AirClearancesBenchmarkRow[];
  warningsData: ReportWarningsData;
  verificationRows: ReportVerificationRow[];
}

export function buildAirClearancesReportData(
  results: AirClearancesUnifiedResult,
  metaOverrides?: Partial<ReportDocumentMeta>
): AirClearancesReportData {
  const { en50341, ieee1427, ceaBenchmark, traceRows, overallWorstCaseVerification } = results;
  const isRepro =
    ieee1427.inputs.calculationMode === "reproduction" ||
    en50341.inputs.calculationMode === "reproduction";

  const requiredBilGov_kV = Math.max(
    ieee1427.insulation.requiredBIL_transformer_kV,
    ieee1427.insulation.requiredBIL_selfRestoring_kV
  );
  const bilOk = ieee1427.insulation.isSelectedBILAdequate;

  const overallVerdictTone: ReportDocumentMeta["overallVerdictTone"] = bilOk ? "pass" : "fail";
  const overallVerdictLabel = !bilOk
    ? "BIL INADEQUATE — UPGRADE REQUIRED"
    : ceaBenchmark.exceedsCeaSeaLevel
    ? "BIL ADEQUATE · ALTITUDE GOVERNS"
    : "COMPLIANT (BIL & CEA ADEQUATE)";

  const modeLabel = isRepro ? "PDF / Slide Reproduction Mode" : "Rigorous Physics Mode";

  const meta: ReportDocumentMeta = {
    title: "Air Clearances & Insulation Coordination Report",
    subtitle: `${ieee1427.inputs.nominalVoltageKv} kV / ${en50341.inputs.Us_kV} kV (Site Altitude: ${ieee1427.inputs.altitudeM} m · BIL: ${ieee1427.insulation.selectedBIL_kV} kV)`,
    projectName:
      metaOverrides?.projectName ||
      `${ieee1427.inputs.nominalVoltageKv} kV Switchyard Air Clearances Study`,
    docNumber:
      metaOverrides?.docNumber || `GI-AC-${Math.round(ieee1427.inputs.nominalVoltageKv)}KV-001`,
    revision: metaOverrides?.revision || "0",
    dateStr: metaOverrides?.dateStr || new Date().toLocaleDateString("en-GB"),
    preparedBy: metaOverrides?.preparedBy || "GridIntel Engineer",
    checkedBy: metaOverrides?.checkedBy || "Lead Electrical Engineer",
    approvedBy: metaOverrides?.approvedBy || "Pending Review",
    solverModeLabel: modeLabel,
    standardBasisLabel: "BS EN 50341-1 / IEEE Std 1427 / IEC 60071-2 / CEA Schedule-2",
    worstCaseVerification: overallWorstCaseVerification,
    overallVerdictLabel,
    overallVerdictTone,
  };

  const selectedGapSpec = EN50341_GAP_CONFIGS[en50341.inputs.gapConfig];

  const inputGroups: ReportInputGroup[] = [
    {
      groupTitle: "1.1 EN 50341-1 Overhead Clearance Parameters",
      rows: [
        {
          parameter: "Nominal / Highest System Voltage",
          symbol: "U_n / U_s",
          value: `${en50341.inputs.nominalVoltageKv} / ${en50341.inputs.Us_kV}`,
          unit: "kV",
          notes: `Classification: ${en50341.range}`,
        },
        {
          parameter: "Site Altitude Above Sea Level",
          symbol: "H",
          value: `${en50341.inputs.altitudeM}`,
          unit: "m",
        },
        {
          parameter: "Gap Configuration & Custom K_g,sf",
          symbol: "Gap / K_g,sf",
          value: `${selectedGapSpec?.label ?? en50341.inputs.gapConfig} (${en50341.gapFactors.Kg_sf.toFixed(2)})`,
          unit: "-",
        },
        {
          parameter: "Insulator String 90% Lightning Withstand",
          symbol: "U_90%,ff_is",
          value: `${en50341.inputs.U90_ff_is_kV}`,
          unit: "kV",
        },
        {
          parameter: "Insulator String Length & Gap Factor",
          symbol: "d_is / K_g,ff_is",
          value:
            en50341.inputs.insulatorStringLength_m && en50341.inputs.insulatorStringLength_m > 0
              ? `${en50341.inputs.insulatorStringLength_m.toFixed(2)} m / ${en50341.gapFactors.Kg_ff_is.toFixed(2)}`
              : `Not used (${en50341.gapFactors.Kg_ff_is.toFixed(2)})`,
          unit: "-",
        },
        {
          parameter: "Slow-Front Overvoltage & Factor K_cs",
          symbol: "U_e2%,sf / K_cs",
          value: en50341.slowFront.applicable
            ? `${en50341.inputs.Ue2_sf_kV ?? 0} kV / ${en50341.slowFront.Kcs.toFixed(2)}`
            : "Disabled (Range I)",
          unit: "-",
        },
        {
          parameter: "Atmospheric Factor Mode",
          symbol: "k_a mode",
          value: en50341.atmosphericFactors.source,
          unit: "-",
        },
      ],
    },
    {
      groupTitle: "1.2 IEEE Std 1427 Substation Surge & BIL Inputs",
      rows: [
        {
          parameter: "Nominal / Max Continuous System Voltage",
          symbol: "V_n / V_max",
          value: `${ieee1427.inputs.nominalVoltageKv} / ${ieee1427.inputs.maxVoltageKv}`,
          unit: "kV",
        },
        {
          parameter: "Substation Elevation & Phase Geometry",
          symbol: "A / Config",
          value: `${ieee1427.inputs.altitudeM} m / ${ieee1427.inputs.phaseConfig}`,
          unit: "-",
        },
        {
          parameter: "Lines Connected & Bundle Sub-conductors",
          symbol: "n / N_c",
          value: `${ieee1427.inputs.nLinesToBus} / ${ieee1427.inputs.conductorsPerPhase}`,
          unit: "Nos",
        },
        {
          parameter: "Arrester Discharge Voltage / MCOV",
          symbol: "E_d / MCOV",
          value: `${ieee1427.inputs.arresterDischargeVoltage_Ed_kV} / ${ieee1427.inputs.arresterMCOV_kV ?? "-"}`,
          unit: "kV",
        },
        {
          parameter: "Incoming Surge Crest / Tail Constant / Z",
          symbol: "E / τ / Z",
          value: `${ieee1427.inputs.incomingSurgeCrest_E_kV} kV / ${ieee1427.inputs.tailTimeConstant_tau_us} µs / ${ieee1427.inputs.surgeImpedance_Z_ohm} Ω`,
          unit: "-",
        },
        {
          parameter: "Distances (Arrester–J / TX–J / Bus–J)",
          symbol: "d_A / d_T / d_B",
          value: `${ieee1427.inputs.distanceArresterToJ_m} / ${ieee1427.inputs.distanceTransformerToJ_m} / ${ieee1427.inputs.distanceBusToJ_m}`,
          unit: "m",
        },
        {
          parameter: "TX Capacitance / BFR / MTBF / Safety Factor",
          symbol: "C_T / BFR / SF",
          value: `${ieee1427.inputs.transformerCap_CT_nF} nF / ${ieee1427.inputs.bfr_per100kmYr} / ${ieee1427.inputs.safetyFactorNonSelfRestoring.toFixed(2)}`,
          unit: "-",
        },
        {
          parameter: "Selected Equipment / Substation BIL",
          symbol: "BIL_sel",
          value: `${ieee1427.insulation.selectedBIL_kV}`,
          unit: "kV",
        },
      ],
    },
    {
      groupTitle: "1.3 IEEE Std 1427 Switching Surge (BSL) Inputs",
      rows: [
        {
          parameter: "2% Switching Surge Overvoltage",
          symbol: "E_2",
          value: `${ieee1427.inputs.E2_pu}`,
          unit: "p.u.",
        },
        {
          parameter: "Substation Ratio (V_3 / E_2) & Line Withstand",
          symbol: "V_3/E_2 / V_3,line",
          value: `${ieee1427.inputs.V3_over_E2} / ${ieee1427.inputs.lineWithstand_V3_pu}`,
          unit: "p.u.",
        },
        {
          parameter: "Phase-to-Ground σ/CFO & Gap Factor",
          symbol: "σ_pg / K_g,pg",
          value: `${ieee1427.inputs.sigmaOverCFO_pg} / ${ieee1427.inputs.gapFactor_Kg_pg.toFixed(2)}`,
          unit: "-",
        },
        {
          parameter: "Phase-to-Phase V_30 & σ/CFO",
          symbol: "V_30 / σ_pp",
          value: `${ieee1427.inputs.V30_pp_pu} p.u. / ${ieee1427.inputs.sigmaOverCFO_pp}`,
          unit: "-",
        },
        {
          parameter: "Phase-to-Phase Factors (α / K_L / K_g,pp)",
          symbol: "α / K_L / K_g,pp",
          value: `${ieee1427.inputs.alpha_pp.toFixed(2)} / ${ieee1427.inputs.KL_pp.toFixed(2)} / ${ieee1427.inputs.gapFactor_Kg_pp.toFixed(2)}`,
          unit: "-",
        },
        {
          parameter: "BSL Altitude Exponents (P-G / P-P)",
          symbol: "m_pg / m_pp",
          value: `${ieee1427.inputs.altitudeExponent_m_pg} / ${ieee1427.inputs.altitudeExponent_m_pp}`,
          unit: "-",
        },
      ],
    },
    {
      groupTitle: "1.4 Statutory CEA Schedule-2 Reference Basis",
      rows: [
        {
          parameter: "Matched CEA Voltage Tier",
          symbol: "V_CEA",
          value: `${ceaBenchmark.ceaSpec.systemVoltageKv}`,
          unit: "kV",
          notes: ceaBenchmark.exactVoltageMatch
            ? "Exact statutory voltage tier match"
            : `Nearest upper CEA voltage tier for ${ieee1427.inputs.nominalVoltageKv} kV`,
        },
        {
          parameter: "CEA Statutory Phase-to-Earth Minimum",
          symbol: "CEA_PE",
          value: ceaBenchmark.ceaSpec.phaseToEarth.conductorStructure.toFixed(2),
          unit: "m",
        },
        {
          parameter: "CEA Statutory Phase-to-Phase Minimum",
          symbol: "CEA_PP",
          value: ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor.toFixed(2),
          unit: "m",
        },
        {
          parameter: "Recommended Substation Envelope (P-E / P-P)",
          symbol: "Design P-E / P-P",
          value: `${ceaBenchmark.recommendedDesignPhaseToEarth_m.toFixed(2)} / ${ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2)}`,
          unit: "m",
        },
      ],
    },
  ];

  const enKaIsAnalytical = en50341.atmosphericFactors.source === "IEC60071_ANALYTICAL";
  const enKaRefId = enKaIsAnalytical
    ? AIR_CLEARANCES_REGISTRY.iecAltitudeFormulaKa
    : AIR_CLEARANCES_REGISTRY.enKaSpotTableE2;
  const enKaVerification: VerificationTag = enKaIsAnalytical
    ? "ANALYTICAL_DERIVATION"
    : "VERIFIED";

  const enSlowFrontVerification: VerificationTag = en50341.slowFront.applicable
    ? enKaIsAnalytical
      ? "APPROXIMATE"
      : "VERIFIED"
    : "VERIFIED";

  const ieeeSwPgVerif: VerificationTag =
    ieee1427.inputs.calculationMode === "reproduction"
      ? "APPROXIMATE"
      : "ANALYTICAL_DERIVATION";
  const ieeeSwPgRef =
    ieee1427.inputs.calculationMode === "reproduction"
      ? AIR_CLEARANCES_REGISTRY.ieeeAltitudeModeRepro
      : AIR_CLEARANCES_REGISTRY.ieeeGalletPgEq7;
  const ieeeSwPpVerif: VerificationTag =
    ieee1427.inputs.calculationMode === "reproduction" ? "APPROXIMATE" : "VERIFIED";

  const steps: ReportStepCalculation[] = [
    {
      stepNumber: "EN-1",
      title: "EN 50341-1 Gap Factors (Switching, Fast-Front, Power-Frequency)",
      formula:
        "K_g,ff = 0.74 + 0.26·K_g,sf,  K_g,pf = 1.35·K_g,sf - 0.35·K_g,sf²",
      substitution: `K_g,sf = ${en50341.gapFactors.Kg_sf.toFixed(2)} ⇒ K_g,ff = 0.74 + 0.26×${en50341.gapFactors.Kg_sf.toFixed(2)} = ${en50341.gapFactors.Kg_ff.toFixed(3)}, K_g,pf = ${en50341.gapFactors.Kg_pf.toFixed(3)}`,
      resultLabel: "Fast-Front / 50 Hz Gap Factors",
      resultValue: `${en50341.gapFactors.Kg_ff.toFixed(3)} / ${en50341.gapFactors.Kg_pf.toFixed(3)}`,
      unit: "-",
      status: "INFO",
      refId: AIR_CLEARANCES_REGISTRY.enGapFactorsTableE4,
      verification: "VERIFIED",
    },
    {
      stepNumber: "EN-2",
      title: "Atmospheric Altitude Correction Factors (k_a)",
      formula: "k_a = exp(-m · H / 8150)  [or verified spot lookup / manual entry]",
      substitution: `H = ${en50341.inputs.altitudeM} m (${en50341.atmosphericFactors.source}): k_a,ff_pe=${en50341.atmosphericFactors.ff_pe.toFixed(4)} (m=${en50341.atmosphericFactors.m_ff_pe.toFixed(3)}), k_a,ff_pp=${en50341.atmosphericFactors.ff_pp.toFixed(4)}, k_a,sf=${en50341.atmosphericFactors.sf.toFixed(4)}, k_a,pf=${en50341.atmosphericFactors.pf.toFixed(4)}`,
      resultLabel: "50 Hz / Fast-Front k_a",
      resultValue: `${en50341.atmosphericFactors.pf.toFixed(3)} / ${en50341.atmosphericFactors.ff_pe.toFixed(3)}`,
      unit: "-",
      status: "INFO",
      refId: enKaRefId,
      verification: enKaVerification,
    },
    {
      stepNumber: "EN-3",
      title: "EN 50341 Fast-Front Minimum Clearances (D_el,ff & D_pp,ff)",
      formula:
        "D_el,ff = U_90%_ff_is / (530·k_a,ff_pe·K_z,ff·K_g,ff),  D_pp,ff = 1.2·U_90%_ff_is / (530·k_a,ff_pp·K_z,ff·K_g,ff)",
      substitution: `D_el,V = ${en50341.inputs.U90_ff_is_kV} / (530×${en50341.atmosphericFactors.ff_pe.toFixed(4)}×${en50341.deviationFactors.Kz_ff}×${en50341.gapFactors.Kg_ff.toFixed(3)}) = ${en50341.fastFront.Del_voltage_m.toFixed(3)} m${en50341.fastFront.Del_string_m !== null ? `, String D_el,is = ${en50341.fastFront.Del_string_m.toFixed(3)} m` : ""}; D_pp,ff = ${en50341.fastFront.Dpp_m.toFixed(3)} m`,
      resultLabel: "Fast-Front (D_el,ff / D_pp,ff)",
      resultValue: `${en50341.fastFront.Del_m.toFixed(3)} / ${en50341.fastFront.Dpp_m.toFixed(3)}`,
      unit: "m",
      status: "INFO",
      refId: AIR_CLEARANCES_REGISTRY.enFastFrontDel,
      verification: "VERIFIED",
    },
    ...(en50341.slowFront.applicable &&
    en50341.slowFront.Del_m !== null &&
    en50341.slowFront.Dpp_m !== null
      ? [
          {
            stepNumber: "EN-4",
            title: "EN 50341 Slow-Front Minimum Clearances (D_el,sf & D_pp,sf)",
            formula:
              "D_el,sf = 2.174·[exp((K_cs·U_e2%)/(1080·k_a,sf·K_z,sf·K_g,sf)) - 1],  D_pp,sf uses 1.4·K_cs·U_e2%",
            substitution: `U_e2%,sf = ${en50341.inputs.Ue2_sf_kV ?? 0} kV, K_cs = ${en50341.slowFront.Kcs.toFixed(2)}, k_a,sf = ${en50341.atmosphericFactors.sf.toFixed(4)}, K_z,sf = ${en50341.deviationFactors.Kz_sf}, K_g,sf = ${en50341.gapFactors.Kg_sf.toFixed(2)}`,
            resultLabel: "Slow-Front (D_el,sf / D_pp,sf)",
            resultValue: `${en50341.slowFront.Del_m.toFixed(3)} / ${en50341.slowFront.Dpp_m.toFixed(3)}`,
            unit: "m",
            status: "INFO" as const,
            refId: AIR_CLEARANCES_REGISTRY.enSlowFrontDel,
            verification: enSlowFrontVerification,
          },
        ]
      : []),
    {
      stepNumber: en50341.slowFront.applicable ? "EN-5" : "EN-4",
      title: "EN 50341 Power-Frequency & Governing Clearances (50 Hz & Envelope)",
      formula:
        "D_50Hz,p-e = 1.642·[exp(U_s/(750·√3·k_a,pf·K_z,pf·K_g,pf)) - 1]^0.83;  Governing = max(FF, SF, 50Hz)",
      substitution: `U_s = ${en50341.inputs.Us_kV} kV, k_a,pf = ${en50341.atmosphericFactors.pf.toFixed(4)}, K_g,pf = ${en50341.gapFactors.Kg_pf.toFixed(3)} ⇒ D_50Hz,p-e = ${en50341.powerFrequency.D50Hz_pe_m.toFixed(3)} m, D_50Hz,p-p = ${en50341.powerFrequency.D50Hz_pp_m.toFixed(3)} m`,
      resultLabel: `EN 50341 Governing (D_el [${en50341.governing.Del_driver}] / D_pp [${en50341.governing.Dpp_driver}])`,
      resultValue: `${en50341.governing.Del_m.toFixed(3)} / ${en50341.governing.Dpp_m.toFixed(3)}`,
      unit: "m",
      status: "INFO",
      refId: AIR_CLEARANCES_REGISTRY.enPowerFreqPp,
      verification: "VERIFIED",
    },
    {
      stepNumber: "IEEE-1",
      title: "Surge Travel Times, Power-Frequency Bias (V_PF) & Base Voltage",
      formula:
        "T = d / 300 [µs],  V_PF = √(2/3)·V_n·K_PF,  V_base = √(2/3)·V_max",
      substitution: `T_A=${ieee1427.travelTimes_us.TA.toFixed(4)} µs, T_T=${ieee1427.travelTimes_us.TT.toFixed(4)} µs, T_B=${ieee1427.travelTimes_us.TB.toFixed(4)} µs; K_PF=${ieee1427.KPF} ⇒ V_PF=${ieee1427.VPF_kV.toFixed(2)} kV, V_base=${ieee1427.Vbase_kV.toFixed(2)} kV`,
      resultLabel: "V_PF / V_base",
      resultValue: `${ieee1427.VPF_kV.toFixed(2)} / ${ieee1427.Vbase_kV.toFixed(2)}`,
      unit: "kV",
      status: "INFO",
      refId: AIR_CLEARANCES_REGISTRY.ieeePowerFreqBias,
      verification: "VERIFIED",
    },
    {
      stepNumber: "IEEE-2",
      title: "Incoming Surge Steepness (S_T & S_B) & Mean Time Between Failures",
      formula:
        "d_m = 1 / (BFR · MTBS),  S = round(K_s / d_m)",
      substitution: `K_s=${ieee1427.surgeSteepness.Ks}, BFR=${ieee1427.surgeSteepness.BFR_perKmYr.toFixed(4)}/km-yr, d_m,T=${ieee1427.surgeSteepness.dm_transformer_km.toFixed(3)} km, d_m,B=${ieee1427.surgeSteepness.dm_equipment_km.toFixed(3)} km`,
      resultLabel: "Surge Steepness (S_T / S_B)",
      resultValue: `${ieee1427.surgeSteepness.S_transformer_kV_us} / ${ieee1427.surgeSteepness.S_equipment_kV_us}`,
      unit: "kV/µs",
      status: "INFO",
      refId: AIR_CLEARANCES_REGISTRY.ieeeSurgeSteepness,
      verification: "VERIFIED",
    },
    {
      stepNumber: "IEEE-3",
      title: "Traveling-Wave Surge Voltages & Crest Times (E_t, E_b, t_crest, t_T)",
      formula:
        "E_x = E_d + 2·S·(T_A + T_x),  E_X = E_x + V_PF,  t_T = π·√[(T_A+T_T)(Z·C_T+T_T+T_A)] + E_A/S_T",
      substitution: `E_d=${ieee1427.inputs.arresterDischargeVoltage_Ed_kV} kV, E_t=${ieee1427.insulation.Et_kV.toFixed(1)} kV (E_T=${ieee1427.insulation.ET_kV.toFixed(1)} kV), E_b=${ieee1427.insulation.Eb_kV.toFixed(1)} kV, E_j=${ieee1427.insulation.Ej_kV.toFixed(1)} kV, t_crest=${ieee1427.insulation.t_crest_us.toFixed(2)} µs, t_T=${ieee1427.insulation.tT_us.toFixed(2)} µs`,
      resultLabel: "Transformer Surge Peak (E_t / E_T)",
      resultValue: `${ieee1427.insulation.Et_kV.toFixed(1)} / ${ieee1427.insulation.ET_kV.toFixed(1)}`,
      unit: "kV",
      status: "INFO",
      refId: AIR_CLEARANCES_REGISTRY.hilemanTravelingWave,
      verification:
        ieee1427.inputs.Et_override_kV !== undefined ? "VERIFIED" : "ANALYTICAL_DERIVATION",
    },
    {
      stepNumber: "IEEE-4",
      title: "Required vs Selected BIL & Altitude Air Density Factor (δ)",
      formula:
        "δ = exp(-A_km / 8.6),  BIL_air = E_b / δ (or E_d / δ),  S_p-g(BIL) = BIL_sel / 526,  S_p-p(BIL) = 1.1·S_p-g",
      substitution: `δ = exp(-${(ieee1427.inputs.altitudeM / 1000).toFixed(2)}/8.6) = ${ieee1427.insulation.delta.toFixed(4)} ⇒ BIL_TX=${ieee1427.insulation.requiredBIL_transformer_kV.toFixed(1)} kV, BIL_air=${ieee1427.insulation.requiredBIL_selfRestoring_kV.toFixed(1)} kV vs BIL_sel=${ieee1427.insulation.selectedBIL_kV} kV`,
      resultLabel: "Selected BIL Check & BIL Clearances (P-G / P-P)",
      resultValue: `${bilOk ? "ADEQUATE" : "INADEQUATE"} (${ieee1427.bilClearances.Sp_g_m.toFixed(2)} / ${ieee1427.bilClearances.Sp_p_m.toFixed(2)})`,
      unit: "m",
      status: bilOk ? "PASS" : "FAIL",
      refId: AIR_CLEARANCES_REGISTRY.ieeeBilClearancePg,
      verification: "VERIFIED",
      notes: `Governing required BIL = ${requiredBilGov_kV.toFixed(1)} kV`,
    },
    {
      stepNumber: "IEEE-5",
      title: "Switching Surge Statistical CFO, BSL & Gallet P-G Clearance (S_LG)",
      formula:
        "CFO_sea = V_3/(1 - 3·σ),  BSL = CFO·(1 - 1.28·σ),  S_LG = 8 / [(3400·K_g·δ^m / CFO) - 1]",
      substitution: `V_3,gov=${ieee1427.bslPhaseToGround.V3_governing_kV.toFixed(1)} kV (${ieee1427.bslPhaseToGround.V3_governing_pu.toFixed(3)} p.u.), CFO_sea=${ieee1427.bslPhaseToGround.CFO_sea_kV.toFixed(1)} kV, BSL_sea=${ieee1427.bslPhaseToGround.BSL_sea_kV.toFixed(1)} kV, altFactor=${ieee1427.bslPhaseToGround.altFactor.toFixed(4)} ⇒ BSL_alt=${ieee1427.bslPhaseToGround.BSL_alt_kV.toFixed(1)} kV`,
      resultLabel: "BSL P-G Clearance (Sea Level → Site Alt.)",
      resultValue: `${ieee1427.bslPhaseToGround.SLG_sea_m.toFixed(2)} → ${ieee1427.bslPhaseToGround.SLG_alt_m.toFixed(2)}`,
      unit: "m",
      status: "INFO",
      refId: ieeeSwPgRef,
      verification: ieeeSwPgVerif,
    },
    {
      stepNumber: "IEEE-6",
      title: "Switching Surge Phase-to-Phase CFO_p & Gallet P-P Clearance (S_p-p)",
      formula:
        "CFO_p = CFO_0 / [1 - α·(1 - K_L)],  S_p-p = 8 / [(3400·K_g,pp·δ^m / CFO_p) - 1]",
      substitution: `CFO_0=${ieee1427.bslPhaseToPhase.CFO0_kV.toFixed(1)} kV, CFO_p=${ieee1427.bslPhaseToPhase.CFOp_kV.toFixed(1)} kV, BSL_p,sea=${ieee1427.bslPhaseToPhase.BSLp_sea_kV.toFixed(1)} kV, altFactor=${ieee1427.bslPhaseToPhase.altFactor.toFixed(4)} ⇒ BSL_p,alt=${ieee1427.bslPhaseToPhase.BSLp_alt_kV.toFixed(1)} kV`,
      resultLabel: "BSL P-P Clearance (Sea Level → Site Alt.)",
      resultValue: `${ieee1427.bslPhaseToPhase.Spp_sea_m.toFixed(2)} → ${ieee1427.bslPhaseToPhase.Spp_alt_m.toFixed(2)}`,
      unit: "m",
      status: "INFO",
      refId: AIR_CLEARANCES_REGISTRY.ieeeGalletPpEq13,
      verification: ieeeSwPpVerif,
    },
    {
      stepNumber: "IEEE-7",
      title: "Governing IEEE 1427 Clearances vs CEA Schedule-2 Envelope",
      formula:
        "S_p-g = max(S_p-g(BIL), S_LG),  S_p-p = max(S_p-p(BIL), S_p-p(BSL)),  Design = max(CEA, IEEE 1427)",
      substitution: `S_p-g=${ieee1427.governing.Spg_m.toFixed(2)} m (${ieee1427.governing.Spg_driver}), S_p-p=${ieee1427.governing.Spp_m.toFixed(2)} m (${ieee1427.governing.Spp_driver}) vs CEA (${ceaBenchmark.ceaSpec.phaseToEarth.conductorStructure.toFixed(2)} / ${ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor.toFixed(2)} m)`,
      resultLabel: "Recommended Substation Envelope (P-E / P-P)",
      resultValue: `${ceaBenchmark.recommendedDesignPhaseToEarth_m.toFixed(2)} / ${ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2)}`,
      unit: "m",
      status: ceaBenchmark.exceedsCeaSeaLevel ? "CAUTION" : "PASS",
      refId: AIR_CLEARANCES_REGISTRY.ceaSchedule2,
      verification: "VERIFIED",
    },
  ];

  const gapMatrixRows: AirClearancesGapRowFormatted[] = en50341.allGapConfigsMatrix.map(
    (g: En50341GapMatrixRow) => ({
      label: g.label,
      isSelected: g.config === en50341.inputs.gapConfig,
      kgSf: g.Kg_sf.toFixed(2),
      kgFf: g.Kg_ff.toFixed(3),
      kgPf: g.Kg_pf.toFixed(3),
      delFfM: g.Del_ff_m.toFixed(3),
      dppFfM: g.Dpp_ff_m.toFixed(3),
      delSfM: g.Del_sf_m !== null ? g.Del_sf_m.toFixed(3) : "—",
      dppSfM: g.Dpp_sf_m !== null ? g.Dpp_sf_m.toFixed(3) : "—",
      d50PeM: g.D50Hz_pe_m.toFixed(3),
      d50PpM: g.D50Hz_pp_m.toFixed(3),
      govDelM: g.governingDel_m.toFixed(3),
      govDppM: g.governingDpp_m.toFixed(3),
    })
  );

  const benchmarkRows: AirClearancesBenchmarkRow[] = [
    {
      criterion: "Phase-to-Earth Minimum Clearance",
      en50341Value: `${en50341.governing.Del_m.toFixed(3)} m (${en50341.governing.Del_driver})`,
      ieee1427Value: `${ieee1427.governing.Spg_m.toFixed(2)} m (${ieee1427.governing.Spg_driver})`,
      ceaStatutory: `${ceaBenchmark.ceaSpec.phaseToEarth.conductorStructure.toFixed(2)} m`,
      recommendedDesign: `${ceaBenchmark.recommendedDesignPhaseToEarth_m.toFixed(2)} m`,
      status: ceaBenchmark.ieee1427PhaseToEarthMargin_m >= 0 ? "PASS" : "ALTITUDE_GOVERNS",
    },
    {
      criterion: "Phase-to-Phase Minimum Clearance",
      en50341Value: `${en50341.governing.Dpp_m.toFixed(3)} m (${en50341.governing.Dpp_driver})`,
      ieee1427Value: `${ieee1427.governing.Spp_m.toFixed(2)} m (${ieee1427.governing.Spp_driver})`,
      ceaStatutory: `${ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor.toFixed(2)} m`,
      recommendedDesign: `${ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2)} m`,
      status: ceaBenchmark.ieee1427PhaseToPhaseMargin_m >= 0 ? "PASS" : "ALTITUDE_GOVERNS",
    },
    {
      criterion: "Substation BIL Coordination Adequacy",
      en50341Value: `U_90%,ff_is = ${en50341.inputs.U90_ff_is_kV} kV`,
      ieee1427Value: `Req ${requiredBilGov_kV.toFixed(1)} kV vs Sel ${ieee1427.insulation.selectedBIL_kV} kV`,
      ceaStatutory: "Matched Voltage Tier",
      recommendedDesign: `${ieee1427.insulation.selectedBIL_kV} kV`,
      status: bilOk ? "PASS" : "FAIL",
    },
  ];

  const failureReasons: string[] = [];
  if (!bilOk) {
    failureReasons.push(
      `Selected equipment BIL (${ieee1427.insulation.selectedBIL_kV} kV) is below required surge coordination level (${requiredBilGov_kV.toFixed(1)} kV).`
    );
  }

  const combinedWarnings: string[] = [
    ...en50341.warnings,
    ...ieee1427.warnings,
    ...(ceaBenchmark.exceedsCeaSeaLevel
      ? [
          `Altitude-derated IEEE 1427 clearances (${ieee1427.governing.Spg_m.toFixed(2)} m P-G / ${ieee1427.governing.Spp_m.toFixed(2)} m P-P) exceed CEA sea-level minimums (${ceaBenchmark.ceaSpec.phaseToEarth.conductorStructure.toFixed(2)} m / ${ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor.toFixed(2)} m); adopt the altitude-governed design envelope.`,
        ]
      : []),
  ];

  const warningsData: ReportWarningsData = {
    fatalErrors: [],
    warnings: combinedWarnings,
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
    gapMatrixRows,
    benchmarkRows,
    warningsData,
    verificationRows,
  };
}
