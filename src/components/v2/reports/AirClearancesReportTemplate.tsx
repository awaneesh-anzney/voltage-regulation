"use client";

import { useMemo, useState } from "react";
import type { AirClearancesUnifiedResult } from "@/lib/airClearancesEngine";
import { buildAirClearancesReportData } from "./airClearancesReportData";
import { DocumentControl } from "./DocumentControl";
import { DraftDisclaimerFooter, DraftDisclaimerHeader } from "./DraftDisclaimer";
import { InputTable } from "./InputTable";
import { ReportShell } from "./ReportShell";
import { StepBlock } from "./StepBlock";
import { VerificationTable } from "./VerificationTable";
import { WarningsBlock } from "./WarningsBlock";

function AirClearancesComparisonSvg({ results }: { results: AirClearancesUnifiedResult }) {
  const enPe = results.en50341.governing.Del_m;
  const ieeePe = results.ieee1427.governing.Spg_m;
  const ceaPe = results.ceaBenchmark.ceaSpec.phaseToEarth.conductorStructure;
  const recPe = results.ceaBenchmark.recommendedDesignPhaseToEarth_m;

  const enPp = results.en50341.governing.Dpp_m;
  const ieeePp = results.ieee1427.governing.Spp_m;
  const ceaPp = results.ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor;
  const recPp = results.ceaBenchmark.recommendedDesignPhaseToPhase_m;

  const maxVal = Math.max(enPe, ieeePe, ceaPe, recPe, enPp, ieeePp, ceaPp, recPp, 1);
  const svgWidth = 560;
  const svgHeight = 205;
  const labelW = 148;
  const barMaxW = 330;

  const bars: Array<{ label: string; value: number; color: string; y: number }> = [
    { label: "P-E · EN 50341-1", value: enPe, color: "#3b82f6", y: 24 },
    { label: "P-E · IEEE Std 1427", value: ieeePe, color: "#0ea5e9", y: 44 },
    { label: "P-E · CEA Schedule-2", value: ceaPe, color: "#64748b", y: 64 },
    { label: "P-E · Design Envelope", value: recPe, color: "#10b981", y: 84 },
    { label: "P-P · EN 50341-1", value: enPp, color: "#8b5cf6", y: 118 },
    { label: "P-P · IEEE Std 1427", value: ieeePp, color: "#6366f1", y: 138 },
    { label: "P-P · CEA Schedule-2", value: ceaPp, color: "#64748b", y: 158 },
    { label: "P-P · Design Envelope", value: recPp, color: "#059669", y: 178 },
  ];

  return (
    <div className="calc-block border border-gray-800 rounded p-3 mb-4 bg-white text-black">
      <div className="flex items-center justify-between text-[11px] font-bold uppercase mb-2 border-b border-gray-300 pb-1">
        <span>
          Minimum Air Clearance Envelope Comparison ({results.ieee1427.inputs.nominalVoltageKv} kV @{" "}
          {results.ieee1427.inputs.altitudeM} m)
        </span>
        <span className="font-mono text-[10px] text-gray-700">
          Recommended: P-E {recPe.toFixed(2)} m · P-P {recPp.toFixed(2)} m
        </span>
      </div>
      <div className="flex justify-center bg-gray-50 border border-gray-300 rounded p-2">
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full max-w-[540px] h-auto">
          <line x1={labelW} y1={14} x2={labelW} y2={196} stroke="#334155" strokeWidth="1" />
          <line
            x1={10}
            y1={106}
            x2={svgWidth - 10}
            y2={106}
            stroke="#cbd5e1"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          {bars.map((b) => {
            const w = Math.max(4, (b.value / maxVal) * barMaxW);
            return (
              <g key={b.label}>
                <text
                  x={labelW - 6}
                  y={b.y + 9}
                  textAnchor="end"
                  fill="#0f172a"
                  fontSize="9.5"
                  fontFamily="monospace"
                >
                  {b.label}
                </text>
                <rect x={labelW} y={b.y} width={w} height={11} rx={2} fill={b.color} />
                <text
                  x={labelW + w + 6}
                  y={b.y + 9}
                  textAnchor="start"
                  fill="#0f172a"
                  fontSize="9.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {b.value.toFixed(3)} m
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function AirClearancesReportTemplate({
  results,
  projectName,
  onBack,
}: {
  results: AirClearancesUnifiedResult;
  projectName?: string;
  onBack: () => void;
}) {
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [docMeta, setDocMeta] = useState({
    projectName:
      projectName || `${results.ieee1427.inputs.nominalVoltageKv} kV Substation Air Clearances Study`,
    docNumber: `GI-AC-${Math.round(results.ieee1427.inputs.nominalVoltageKv)}KV-001`,
    revision: "0",
    preparedBy: "GridIntel Engineer",
    checkedBy: "Lead Electrical Engineer",
    approvedBy: "Pending Review",
  });

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const { downloadAirClearancesExcel } = await import("@/lib/export/airClearancesExcelExport");
      await downloadAirClearancesExcel(results, docMeta);
    } catch (err) {
      console.error("Failed to export Air Clearances Excel workbook:", err);
      alert("Failed to generate Excel workbook (.xlsx). Please check console details.");
    } finally {
      setIsExportingExcel(false);
    }
  };

  const reportData = useMemo(
    () => buildAirClearancesReportData(results, docMeta),
    [results, docMeta]
  );

  return (
    <ReportShell
      meta={docMeta}
      onMetaChange={(patch) => setDocMeta((prev) => ({ ...prev, ...patch }))}
      onBack={onBack}
      onExportExcel={handleExportExcel}
      isExportingExcel={isExportingExcel}
      printButtonClassName="bg-purple-600 hover:bg-purple-700"
    >
          <DraftDisclaimerHeader
            methodologyNote="This air clearances and insulation coordination dossier is generated from the GridIntel BS EN 50341-1 / IEEE Std 1427 / CEA Schedule-2 solver."
          />

          <DocumentControl meta={reportData.meta} />

          <InputTable
            sectionNumber="1"
            sectionTitle="Input Design Parameters & Reference Basis"
            groups={reportData.inputGroups}
          />

          <div className="mb-6">
            <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-3 text-black">
              2. Step-by-Step Engineering Calculations
            </h2>
            {reportData.steps.map((step) => (
              <StepBlock key={step.stepNumber} step={step} />
            ))}
          </div>

          <div className="mb-6 calc-block">
            <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-2 text-black">
              3. EN 50341-1 Complete Gap Configuration Matrix (m)
            </h2>
            <table className="pdf-table pdf-table-compact">
              <thead>
                <tr>
                  <th>Gap Configuration</th>
                  <th>K_g,sf</th>
                  <th>K_g,ff</th>
                  <th>K_g,pf</th>
                  <th>D_el,ff</th>
                  <th>D_pp,ff</th>
                  <th>D_el,sf</th>
                  <th>D_pp,sf</th>
                  <th>D_50Hz,pe</th>
                  <th>D_50Hz,pp</th>
                  <th>Gov D_el</th>
                  <th>Gov D_pp</th>
                </tr>
              </thead>
              <tbody>
                {reportData.gapMatrixRows.map((row) => (
                  <tr
                    key={row.label}
                    className={row.isSelected ? "bg-blue-50 font-semibold" : ""}
                  >
                    <td>
                      {row.label}
                      {row.isSelected ? " ★" : ""}
                    </td>
                    <td className="font-mono">{row.kgSf}</td>
                    <td className="font-mono">{row.kgFf}</td>
                    <td className="font-mono">{row.kgPf}</td>
                    <td className="font-mono">{row.delFfM}</td>
                    <td className="font-mono">{row.dppFfM}</td>
                    <td className="font-mono">{row.delSfM}</td>
                    <td className="font-mono">{row.dppSfM}</td>
                    <td className="font-mono">{row.d50PeM}</td>
                    <td className="font-mono">{row.d50PpM}</td>
                    <td className="font-mono font-bold">{row.govDelM}</td>
                    <td className="font-mono font-bold">{row.govDppM}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mb-6">
            <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-3 text-black">
              4. Cross-Standard &amp; CEA Statutory Envelope Comparison
            </h2>
            <AirClearancesComparisonSvg results={results} />
            <div className="calc-block">
              <table className="pdf-table">
                <thead>
                  <tr>
                    <th>Design Criterion</th>
                    <th>BS EN 50341-1</th>
                    <th>IEEE Std 1427</th>
                    <th>CEA Schedule-2</th>
                    <th>Recommended Design</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.benchmarkRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="font-medium">{row.criterion}</td>
                      <td className="font-mono">{row.en50341Value}</td>
                      <td className="font-mono">{row.ieee1427Value}</td>
                      <td className="font-mono">{row.ceaStatutory}</td>
                      <td className="font-mono font-bold">{row.recommendedDesign}</td>
                      <td className="font-bold">{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <WarningsBlock
            sectionNumber="5"
            sectionTitle="Validation Cautions, Mode Disclosures & Adequacy Notes"
            data={reportData.warningsData}
          />

          <VerificationTable
            sectionNumber="6"
            sectionTitle="Parameter Verification & Audit Reference Trace"
            rows={reportData.verificationRows}
          />

          <DraftDisclaimerFooter
            docNumber={reportData.meta.docNumber}
            revision={reportData.meta.revision}
          />
    </ReportShell>
  );
}
