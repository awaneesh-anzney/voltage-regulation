"use client";

import { useMemo, useState } from "react";
import type { FaultInput, FaultResults } from "@/lib/faultSolver";
import { buildFaultReportData } from "./faultReportData";
import { DocumentControl } from "./DocumentControl";
import { DraftDisclaimerFooter, DraftDisclaimerHeader } from "./DraftDisclaimer";
import { InputTable } from "./InputTable";
import { ReportShell } from "./ReportShell";
import { StepBlock } from "./StepBlock";
import { VerificationTable } from "./VerificationTable";
import { WarningsBlock } from "./WarningsBlock";

function FaultComparisonPrintSvg({ results }: { results: FaultResults }) {
  const maxCurrent = Math.max(
    results.ip3Phase,
    results.ipLineToGround,
    results.ipLineToLine,
    results.ipLineToLineToGround,
    results.i3Phase,
    1
  );

  const svgW = 580;
  const svgH = 190;
  const labelW = 115;
  const barMaxW = 370;

  const groups = [
    { label: "3-Phase Sym.", ik: results.i3Phase, ip: results.ip3Phase, y: 24 },
    { label: "Line-to-Ground", ik: results.iLineToGround, ip: results.ipLineToGround, y: 64 },
    { label: "Line-to-Line", ik: results.iLineToLine, ip: results.ipLineToLine, y: 104 },
    { label: "L-L-G Fault", ik: results.iLineToLineToGround, ip: results.ipLineToLineToGround, y: 144 },
  ];

  return (
    <div className="calc-block border border-gray-800 rounded p-3 mb-4 bg-white text-black">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase mb-2 border-b border-gray-300 pb-1">
        <span>Fault Current Magnitude Comparison (Initial I&apos;&apos;_k vs Peak i_p)</span>
        <span className="font-mono text-[10px] text-gray-800">
          3-Ph I&apos;&apos;_k = {results.i3Phase.toFixed(2)} kA · SLG I&apos;&apos;_k ={" "}
          {results.iLineToGround.toFixed(2)} kA
        </span>
      </div>
      <div className="flex justify-center bg-gray-50 border border-gray-300 rounded p-2">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-w-[540px] h-auto">
          <line x1={labelW} y1={14} x2={labelW} y2={176} stroke="#334155" strokeWidth="1" />
          {groups.map((g) => {
            const wIk = Math.max(4, (g.ik / maxCurrent) * barMaxW);
            const wIp = Math.max(4, (g.ip / maxCurrent) * barMaxW);
            return (
              <g key={g.label}>
                <text
                  x={labelW - 6}
                  y={g.y + 14}
                  textAnchor="end"
                  fill="#0f172a"
                  fontSize="9.5"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {g.label}
                </text>
                <rect x={labelW} y={g.y} width={wIk} height={11} rx={2} fill="#d97706" />
                <text
                  x={labelW + wIk + 5}
                  y={g.y + 9}
                  fill="#78350f"
                  fontSize="9"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  I&apos;&apos;_k {g.ik.toFixed(2)} kA
                </text>
                <rect x={labelW} y={g.y + 14} width={wIp} height={11} rx={2} fill="#b91c1c" />
                <text
                  x={labelW + wIp + 5}
                  y={g.y + 23}
                  fill="#7f1d1d"
                  fontSize="9"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  i_p {g.ip.toFixed(2)} kA
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function FaultReportTemplate({
  inputs,
  results,
  projectName,
  onBack,
}: {
  inputs: FaultInput;
  results: FaultResults;
  projectName?: string;
  onBack: () => void;
}) {
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [docMeta, setDocMeta] = useState({
    projectName: projectName || `${results.trace.voltageKv.toFixed(1)} kV Fault Level Study`,
    docNumber: `GI-FA-${Math.round(results.trace.voltageKv)}KV-001`,
    revision: "0",
    preparedBy: "GridIntel Engineer",
    checkedBy: "Lead Electrical Engineer",
    approvedBy: "Pending Review",
  });

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const { downloadFaultExcel } = await import("@/lib/export/faultExcelExport");
      await downloadFaultExcel(inputs, results, docMeta);
    } catch (err) {
      console.error("Failed to export Fault Analysis Excel workbook:", err);
      alert("Failed to generate Excel workbook (.xlsx). Please check console details.");
    } finally {
      setIsExportingExcel(false);
    }
  };

  const reportData = useMemo(
    () => buildFaultReportData(inputs, results, docMeta),
    [inputs, results, docMeta]
  );

  return (
    <ReportShell
      meta={docMeta}
      onMetaChange={(patch) => setDocMeta((prev) => ({ ...prev, ...patch }))}
      onBack={onBack}
      onExportExcel={handleExportExcel}
      isExportingExcel={isExportingExcel}
      printButtonClassName="bg-amber-600 hover:bg-amber-700"
    >
      <DraftDisclaimerHeader
        methodologyNote="This short-circuit fault level and sequence impedance study report is generated from the GridIntel IEC 60909 solver."
      />

      <DocumentControl meta={reportData.meta} />

      <InputTable
        sectionNumber="1"
        sectionTitle="System Network & Fault Study Inputs"
        groups={reportData.inputGroups}
      />

      <div className="mb-6">
        <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-3 text-black">
          2. Step-by-Step Sequence Network &amp; Fault Calculations
        </h2>
        {reportData.steps.map((step) => (
          <StepBlock key={step.stepNumber} step={step} />
        ))}
      </div>

      <div className="mb-6">
        <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-3 text-black">
          3. Complete Fault Current Matrix &amp; Sequence Impedances
        </h2>
        <FaultComparisonPrintSvg results={results} />
        <div className="calc-block">
          <table className="pdf-table">
            <colgroup>
              <col style={{ width: "30%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "14%" }} />
            </colgroup>
            <thead>
              <tr>
                <th>Fault Type</th>
                <th>Initial I&apos;&apos;_k (kA)</th>
                <th>Peak i_p (kA)</th>
                <th>Breaking I_b (kA)</th>
                <th>Thermal I_th (kA)</th>
                <th>Fault MVA</th>
              </tr>
            </thead>
            <tbody>
              {reportData.faultCurrentRows.map((row) => (
                <tr key={row.faultType}>
                  <td className="font-semibold">{row.faultType}</td>
                  <td className="font-mono font-bold">{row.initialIkKa}</td>
                  <td className="font-mono">{row.peakIpKa}</td>
                  <td className="font-mono">{row.breakingIbKa}</td>
                  <td className="font-mono">{row.thermalIthKa}</td>
                  <td className="font-mono">{row.mva}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="calc-block">
          <table className="pdf-table">
            <colgroup>
              <col style={{ width: "40%" }} />
              <col style={{ width: "20%" }} />
              <col style={{ width: "20%" }} />
              <col style={{ width: "20%" }} />
            </colgroup>
            <thead>
              <tr>
                <th>Sequence Network Component</th>
                <th>Resistance R (Ω)</th>
                <th>Reactance X (Ω)</th>
                <th>Impedance |Z| (Ω)</th>
              </tr>
            </thead>
            <tbody>
              {reportData.sequenceRows.map((row) => (
                <tr key={row.component}>
                  <td className="font-medium">{row.component}</td>
                  <td className="font-mono">{row.rOhm}</td>
                  <td className="font-mono">{row.xOhm}</td>
                  <td className="font-mono font-bold">{row.magOhm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <WarningsBlock
        sectionNumber="4"
        sectionTitle="Assumptions, Simplifications & Engineering Notes"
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
