"use client";

import { useMemo, useState } from "react";
import type { SagTensionInputs, SagTensionResults } from "@/lib/sagTensionEngine";
import { buildSagTensionReportData } from "./sagTensionReportData";
import { DocumentControl } from "./DocumentControl";
import { DraftDisclaimerFooter, DraftDisclaimerHeader } from "./DraftDisclaimer";
import { InputTable } from "./InputTable";
import { ReportShell } from "./ReportShell";
import { StepBlock } from "./StepBlock";
import { VerificationTable } from "./VerificationTable";
import { WarningsBlock } from "./WarningsBlock";

function SagTensionCatenaryPrintSvg({
  inputs,
  results,
}: {
  inputs: SagTensionInputs;
  results: SagTensionResults;
}) {
  const L = Math.max(10, inputs.span_m);
  const attachY = 26;
  const maxSag = Math.max(results.maxSag_m, 0.5);
  const scaleX = 500 / L;
  const scaleY = Math.min(115 / maxSag, 14);
  const startX = 60;
  const svgW = 620;
  const svgH = 200;

  const noWindTraces =
    results.trace?.perTempTraces?.filter(
      (t) => t.condition === "No Wind" || t.condition === "Ice Only"
    ) ?? [];
  const coldestTemp = Math.min(...inputs.tempCases_C);
  const hottestTemp = Math.max(...inputs.tempCases_C);
  const overlayTemps = [
    { temp: coldestTemp, color: "#1d4ed8", label: `${coldestTemp}°C (Min Sag)` },
    { temp: inputs.refTemp_C, color: "#059669", label: `${inputs.refTemp_C}°C (Ref)` },
    { temp: hottestTemp, color: "#dc2626", label: `${hottestTemp}°C (Max Sag)` },
  ];

  const curves = overlayTemps.map((oc) => {
    const row = noWindTraces.find((t) => t.temperature_C === oc.temp);
    if (!row) return { ...oc, d: "" };
    const T = row.final.T2_result_N;
    const w = row.final.w2_N_m;
    const pts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const xWorld = (i / 40) * L;
      const xc = xWorld - L / 2;
      const dropWorld =
        T > 0 && w > 0
          ? (T / w) * (Math.cosh((w * L) / (2 * T)) - Math.cosh((w * xc) / T))
          : 0;
      const px = startX + xWorld * scaleX;
      const py = attachY + Math.min(130, dropWorld * scaleY);
      pts.push(`${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    return { ...oc, d: pts.join(" ") };
  });

  const groundLineY = 172;

  return (
    <div className="calc-block border border-gray-800 rounded p-3 mb-4 bg-white text-black">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase mb-2 border-b border-gray-300 pb-1">
        <span>Multi-Temperature Catenary Sag Profile (Span {inputs.span_m} m)</span>
        <span className="font-mono text-[10px] text-gray-800">
          Max Sag = {results.maxSag_m.toFixed(3)} m (@ {results.maxSag_temp_C}°C) · Min Clearance ={" "}
          {results.minClearance_m.toFixed(3)} m
        </span>
      </div>
      <div className="flex justify-center bg-gray-50 border border-gray-300 rounded p-2">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-w-[580px] h-auto">
          {/* Towers */}
          <line x1={startX} y1={attachY - 6} x2={startX} y2={groundLineY} stroke="#334155" strokeWidth="2.5" />
          <line x1={startX + L * scaleX} y1={attachY - 6} x2={startX + L * scaleX} y2={groundLineY} stroke="#334155" strokeWidth="2.5" />
          <line x1={25} y1={groundLineY} x2={svgW - 25} y2={groundLineY} stroke="#0f172a" strokeWidth="1.75" />

          {curves.map(
            (c) =>
              c.d && (
                <path
                  key={`${c.temp}-${c.color}`}
                  d={c.d}
                  fill="none"
                  stroke={c.color}
                  strokeWidth="1.8"
                />
              )
          )}

          {/* Legend */}
          {curves.map((c, idx) => (
            <text
              key={c.label}
              x={startX + idx * 165}
              y={groundLineY + 18}
              fill={c.color}
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="bold"
            >
              ■ {c.label}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}

export function SagTensionReportTemplate({
  inputs,
  results,
  projectName,
  onBack,
}: {
  inputs: SagTensionInputs;
  results: SagTensionResults;
  projectName?: string;
  onBack: () => void;
}) {
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [docMeta, setDocMeta] = useState({
    projectName: projectName || `${inputs.conductorName} Sag-Tension Profile Study`,
    docNumber: `GI-ST-${Math.round(inputs.span_m)}M-001`,
    revision: "0",
    preparedBy: "GridIntel Engineer",
    checkedBy: "Lead Electrical Engineer",
    approvedBy: "Pending Review",
  });

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const { downloadSagTensionExcel } = await import("@/lib/export/sagTensionExcelExport");
      await downloadSagTensionExcel(inputs, results, docMeta);
    } catch (err) {
      console.error("Failed to export Sag-Tension Excel workbook:", err);
      alert("Failed to generate Excel workbook (.xlsx). Please check console details.");
    } finally {
      setIsExportingExcel(false);
    }
  };

  const reportData = useMemo(
    () => buildSagTensionReportData(inputs, results, docMeta),
    [inputs, results, docMeta]
  );

  return (
    <ReportShell
      meta={docMeta}
      onMetaChange={(patch) => setDocMeta((prev) => ({ ...prev, ...patch }))}
      onBack={onBack}
      onExportExcel={handleExportExcel}
      isExportingExcel={isExportingExcel}
      printButtonClassName="bg-teal-600 hover:bg-teal-700"
    >
      <DraftDisclaimerHeader
        methodologyNote="This overhead conductor sag-tension and clearance dossier is generated from the GridIntel IS 802 / IEC 60826 catenary change-of-state solver."
      />

      <DocumentControl meta={reportData.meta} />

      <InputTable
        sectionNumber="1"
        sectionTitle="Conductor, Span & Meteorological Inputs"
        groups={reportData.inputGroups}
      />

      <div className="mb-6">
        <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-3 text-black">
          2. Step-by-Step Catenary &amp; Tension Calculations
        </h2>
        {reportData.steps.map((step) => (
          <StepBlock key={step.stepNumber} step={step} />
        ))}
      </div>

      <div className="mb-6">
        <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-3 text-black">
          3. Catenary Profile &amp; Multi-Condition Weather Matrix
        </h2>
        <SagTensionCatenaryPrintSvg inputs={inputs} results={results} />
        <div className="calc-block">
          <table className="pdf-table pdf-table-compact">
            <thead>
              <tr>
                <th style={{ width: "6%" }}>Temp (°C)</th>
                <th style={{ width: "12%" }}>Condition</th>
                <th style={{ width: "9%" }}>T_init (kg)</th>
                <th style={{ width: "9%" }}>Sag_init (m)</th>
                <th style={{ width: "9%" }}>CL_init (m)</th>
                <th style={{ width: "9%" }}>T_fin (kg)</th>
                <th style={{ width: "8%" }}>% UTS</th>
                <th style={{ width: "9%" }}>Sag_fin (m)</th>
                <th style={{ width: "9%" }}>CL_fin (m)</th>
                <th style={{ width: "10%" }}>Blowout (m)</th>
                <th style={{ width: "10%" }}>Clearance</th>
              </tr>
            </thead>
            <tbody>
              {reportData.matrixRows.map((row) => (
                <tr key={row.key}>
                  <td className="font-mono">{row.tempC}</td>
                  <td className="font-medium">{row.condition}</td>
                  <td className="font-mono">{row.tInitKg}</td>
                  <td className="font-mono">{row.sagInitM}</td>
                  <td className="font-mono">{row.clInitM}</td>
                  <td className="font-mono font-bold">{row.tFinalKg}</td>
                  <td className="font-mono">{row.pctUts}</td>
                  <td className="font-mono font-bold">{row.sagFinalM}</td>
                  <td className="font-mono">{row.clFinalM}</td>
                  <td className="font-mono">{row.blowoutM}</td>
                  <td className="font-bold">{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <WarningsBlock
        sectionNumber="4"
        sectionTitle="Validation Cautions, Design Violations & Broken-Wire Advisories"
        data={reportData.warningsData}
      />

      <VerificationTable
        sectionNumber="5"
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
