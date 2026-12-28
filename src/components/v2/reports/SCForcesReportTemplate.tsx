"use client";

import { useMemo, useState } from "react";
import type { SCInputs, SCResults } from "@/lib/scForcesEngine";
import { buildSCForcesReportData } from "./scForcesReportData";
import { DocumentControl } from "./DocumentControl";
import { DraftDisclaimerFooter, DraftDisclaimerHeader } from "./DraftDisclaimer";
import { InputTable } from "./InputTable";
import { ReportShell } from "./ReportShell";
import { StepBlock } from "./StepBlock";
import { VerificationTable } from "./VerificationTable";
import { WarningsBlock } from "./WarningsBlock";

function SCForcesSwingPrintSvg({ inputs, results }: { inputs: SCInputs; results: SCResults }) {
  const { aph, as: bundleSp } = inputs;
  const { bh, amin, amin_req, fed } = results;

  const svgW = 620;
  const svgH = 210;
  const maxWidthM = Math.max(aph + 2 * bh + bundleSp + 1.5, 4);
  const scaleX = 460 / maxWidthM;
  const leftPhaseX = svgW / 2 - (aph / 2) * scaleX;
  const rightPhaseX = svgW / 2 + (aph / 2) * scaleX;
  const baseLineY = 58;
  const sagPx = Math.min(75, Math.max(20, fed * 18));
  const swingPx = bh * scaleX;

  return (
    <div className="calc-block border border-gray-800 rounded p-3 mb-4 bg-white text-black">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase mb-2 border-b border-gray-300 pb-1">
        <span>Mid-Span Short-Circuit Swing Envelope &amp; Minimum Clearance Check</span>
        <span className="font-mono text-[10px] text-gray-800">
          a_ph = {aph.toFixed(2)} m · b_h = {bh.toFixed(3)} m · a_min = {amin.toFixed(3)} m (Req:{" "}
          {amin_req.toFixed(3)} m)
        </span>
      </div>
      <div className="flex justify-center bg-gray-50 border border-gray-300 rounded p-2">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-w-[580px] h-auto">
          {/* Phase centers */}
          <line x1={leftPhaseX} y1={24} x2={leftPhaseX} y2={155} stroke="#94a3b8" strokeDasharray="3,3" strokeWidth="1.2" />
          <line x1={rightPhaseX} y1={24} x2={rightPhaseX} y2={155} stroke="#94a3b8" strokeDasharray="3,3" strokeWidth="1.2" />
          <circle cx={leftPhaseX} cy={baseLineY} r="4.5" fill="#1e40af" />
          <circle cx={rightPhaseX} cy={baseLineY} r="4.5" fill="#1e40af" />
          <text x={leftPhaseX} y={18} textAnchor="middle" fill="#1e293b" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
            Phase A Support
          </text>
          <text x={rightPhaseX} y={18} textAnchor="middle" fill="#1e293b" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
            Phase B Support
          </text>

          {/* Inward maximum swing positions */}
          <line x1={leftPhaseX} y1={baseLineY} x2={leftPhaseX + swingPx} y2={baseLineY + sagPx} stroke="#dc2626" strokeWidth="1.6" strokeDasharray="4,3" />
          <line x1={rightPhaseX} y1={baseLineY} x2={rightPhaseX - swingPx} y2={baseLineY + sagPx} stroke="#dc2626" strokeWidth="1.6" strokeDasharray="4,3" />
          <circle cx={leftPhaseX + swingPx} cy={baseLineY + sagPx} r="5.5" fill="#ef4444" stroke="#0f172a" strokeWidth="1" />
          <circle cx={rightPhaseX - swingPx} cy={baseLineY + sagPx} r="5.5" fill="#ef4444" stroke="#0f172a" strokeWidth="1" />

          {/* Minimum clearance dimension line */}
          <line
            x1={leftPhaseX + swingPx}
            y1={baseLineY + sagPx}
            x2={rightPhaseX - swingPx}
            y2={baseLineY + sagPx}
            stroke={results.clCheck ? "#059669" : "#b91c1c"}
            strokeWidth="2"
          />
          <text
            x={svgW / 2}
            y={baseLineY + sagPx + 18}
            textAnchor="middle"
            fill={results.clCheck ? "#065f46" : "#991b1b"}
            fontSize="10"
            fontFamily="monospace"
            fontWeight="bold"
          >
            a_min = {amin.toFixed(3)} m vs Req {amin_req.toFixed(3)} m ({results.clCheck ? "PASS" : "FAIL"})
          </text>

          {/* Phase spacing */}
          <line x1={leftPhaseX} y1={178} x2={rightPhaseX} y2={178} stroke="#334155" strokeWidth="1.2" />
          <text x={svgW / 2} y={194} textAnchor="middle" fill="#334155" fontSize="9.5" fontFamily="monospace">
            Phase Spacing a_ph = {aph.toFixed(2)} m · Each Phase Swing b_h = {bh.toFixed(3)} m · Dynamic Sag f_ed = {fed.toFixed(3)} m
          </text>
        </svg>
      </div>
    </div>
  );
}

export function SCForcesReportTemplate({
  inputs,
  results,
  projectName,
  onBack,
}: {
  inputs: SCInputs;
  results: SCResults;
  projectName?: string;
  onBack: () => void;
}) {
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [docMeta, setDocMeta] = useState({
    projectName: projectName || `${inputs.vsys} V Busbar & Span SC Forces Study`,
    docNumber: `GI-SC-${Math.round(inputs.vsys / 1000)}KV-001`,
    revision: "0",
    preparedBy: "GridIntel Engineer",
    checkedBy: "Lead Electrical Engineer",
    approvedBy: "Pending Review",
  });

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const { downloadSCForcesExcel } = await import("@/lib/export/scForcesExcelExport");
      await downloadSCForcesExcel(inputs, results, docMeta);
    } catch (err) {
      console.error("Failed to export SC Forces Excel workbook:", err);
      alert("Failed to generate Excel workbook (.xlsx). Please check console details.");
    } finally {
      setIsExportingExcel(false);
    }
  };

  const reportData = useMemo(
    () => buildSCForcesReportData(inputs, results, docMeta),
    [inputs, results, docMeta]
  );

  return (
    <ReportShell
      meta={docMeta}
      onMetaChange={(patch) => setDocMeta((prev) => ({ ...prev, ...patch }))}
      onBack={onBack}
      onExportExcel={handleExportExcel}
      isExportingExcel={isExportingExcel}
      printButtonClassName="bg-emerald-600 hover:bg-emerald-700"
    >
      <DraftDisclaimerHeader
        methodologyNote="This short-circuit mechanical force and span clearance calculation report is generated from the GridIntel IEC 60865-1 / IEC 61936-1 dynamic conductor solver."
      />

      <DocumentControl meta={reportData.meta} />

      <InputTable
        sectionNumber="1"
        sectionTitle="Input System, Span & Conductor Parameters"
        groups={reportData.inputGroups}
      />

      <div className="mb-6">
        <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-3 text-black">
          2. Step-by-Step Electrodynamic Force &amp; Swing Calculations
        </h2>
        {reportData.steps.map((step) => (
          <StepBlock key={step.stepNumber} step={step} />
        ))}
      </div>

      <div className="mb-6">
        <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-3 text-black">
          3. Short-Circuit Swing Profile &amp; Governing Design Forces Summary
        </h2>
        <SCForcesSwingPrintSvg inputs={inputs} results={results} />
        <div className="calc-block">
          <table className="pdf-table">
            <colgroup>
              <col style={{ width: "36%" }} />
              <col style={{ width: "12%" }} />
              <col style={{ width: "18%" }} />
              <col style={{ width: "24%" }} />
              <col style={{ width: "10%" }} />
            </colgroup>
            <thead>
              <tr>
                <th>Design Parameter / Criterion</th>
                <th>Symbol</th>
                <th>Computed Value</th>
                <th>Basis / Limit</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {reportData.summaryRows.map((row, idx) => (
                <tr key={idx}>
                  <td className="font-medium">{row.criterion}</td>
                  <td className="font-mono">{row.symbol}</td>
                  <td className="font-mono font-bold">{row.computedLabel}</td>
                  <td className="font-mono">{row.thresholdLabel}</td>
                  <td className="font-bold">{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <WarningsBlock
        sectionNumber="4"
        sectionTitle="Validation Advisories, Failure Reasons & Solver Warnings"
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
