"use client";

import { useState, useMemo } from "react";
import type { EarthmatResult } from "@/lib/earthmatEngine";
import type { EarthmatFaultLinkStatus } from "@/lib/earthmatFaultLink";
import { buildEarthmatReportData } from "./earthmatReportData";
import { DocumentControl } from "./DocumentControl";
import { DraftDisclaimerFooter, DraftDisclaimerHeader } from "./DraftDisclaimer";
import { InputTable } from "./InputTable";
import { ReportShell } from "./ReportShell";
import { StepBlock } from "./StepBlock";
import { VerificationTable } from "./VerificationTable";
import { WarningsBlock } from "./WarningsBlock";

function EarthmatPrintGridSvg({ results }: { results: EarthmatResult }) {
  const L = results.inputs.L;
  const B = results.inputs.B;
  const D = results.inputs.D;
  const { nA, nB, Lc, LR, LT, Dm, Lp, A_area } = results.step4;
  const Neb = results.inputs.Neb;
  const Leb = results.inputs.Leb;

  const svgWidth = 520;
  const svgHeight = 240;
  const pad = 42;
  const maxDim = Math.max(L, B, 1);
  const scale = Math.min(svgWidth - 2 * pad, svgHeight - 2 * pad) / maxDim;
  const gridW = Math.max(20, L * scale);
  const gridH = Math.max(20, B * scale);
  const startX = (svgWidth - gridW) / 2;
  const startY = (svgHeight - gridH) / 2;

  const xLines: number[] = [];
  for (let i = 0; i < Math.min(nA, 60); i++) {
    xLines.push(startX + (i * gridW) / Math.max(1, nA - 1));
  }
  const yLines: number[] = [];
  for (let j = 0; j < Math.min(nB, 60); j++) {
    yLines.push(startY + (j * gridH) / Math.max(1, nB - 1));
  }

  const rodPoints: Array<{ x: number; y: number }> = [];
  if (Neb > 0) {
    rodPoints.push(
      { x: startX, y: startY },
      { x: startX + gridW, y: startY },
      { x: startX + gridW, y: startY + gridH },
      { x: startX, y: startY + gridH }
    );
    const remaining = Math.max(0, Neb - 4);
    if (remaining > 0) {
      const perSide = Math.ceil(remaining / 4);
      for (let s = 1; s <= perSide && rodPoints.length < Neb; s++) {
        const frac = s / (perSide + 1);
        rodPoints.push(
          { x: startX + gridW * frac, y: startY },
          { x: startX + gridW, y: startY + gridH * frac },
          { x: startX + gridW * (1 - frac), y: startY + gridH },
          { x: startX, y: startY + gridH * (1 - frac) }
        );
      }
    }
  }

  return (
    <div className="calc-block border border-gray-800 rounded p-3 mb-4 bg-white text-black">
      <div className="flex items-center justify-between text-[11px] font-bold uppercase mb-2 border-b border-gray-300 pb-1">
        <span>Switchyard Earthmat 2D Grid Schematic ({L} m × {B} m, D = {D} m)</span>
        <span className="font-mono text-[10px] text-gray-700">
          L_c = {Lc.toFixed(0)} m · L_R = {LR.toFixed(0)} m · L_T = {LT.toFixed(0)} m
        </span>
      </div>
      <div className="flex justify-center bg-gray-50 border border-gray-300 rounded p-2">
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full max-w-[500px] h-auto">
          <rect
            x={startX}
            y={startY}
            width={gridW}
            height={gridH}
            fill="#eff6ff"
            stroke="#1e40af"
            strokeWidth="2"
          />
          {xLines.map((x, idx) => (
            <line
              key={`px-${idx}`}
              x1={x}
              y1={startY}
              x2={x}
              y2={startY + gridH}
              stroke="#2563eb"
              strokeWidth={idx === 0 || idx === xLines.length - 1 ? "1.4" : "0.7"}
            />
          ))}
          {yLines.map((y, idx) => (
            <line
              key={`py-${idx}`}
              x1={startX}
              y1={y}
              x2={startX + gridW}
              y2={y}
              stroke="#2563eb"
              strokeWidth={idx === 0 || idx === yLines.length - 1 ? "1.4" : "0.7"}
            />
          ))}
          {rodPoints.slice(0, Neb).map((pt, idx) => (
            <circle
              key={`pr-${idx}`}
              cx={pt.x}
              cy={pt.y}
              r="3.2"
              fill={Leb > 0 ? "#047857" : "#dc2626"}
              stroke="#ffffff"
              strokeWidth="0.8"
            />
          ))}
          <text
            x={startX + gridW / 2}
            y={startY - 10}
            textAnchor="middle"
            fill="#1f2937"
            fontSize="10"
            fontFamily="monospace"
          >
            L_x = {L} m ({nA} conductors @ {D} m)
          </text>
          <text
            x={startX - 12}
            y={startY + gridH / 2}
            textAnchor="middle"
            fill="#1f2937"
            fontSize="10"
            fontFamily="monospace"
            transform={`rotate(-90 ${startX - 12} ${startY + gridH / 2})`}
          >
            L_y = {B} m ({nB} conductors)
          </text>
        </svg>
      </div>
      <div className="grid grid-cols-4 gap-2 text-[10px] font-mono text-gray-800 mt-2">
        <div>Area A: <strong>{A_area.toFixed(1)} m²</strong></div>
        <div>Perimeter L_p: <strong>{Lp.toFixed(1)} m</strong></div>
        <div>Diagonal D_m: <strong>{Dm.toFixed(1)} m</strong></div>
        <div>Rods: <strong>{Neb} × {Leb} m</strong></div>
      </div>
    </div>
  );
}

export function EarthmatReportTemplate({
  results,
  projectName,
  faultLinkStatus,
  onBack,
}: {
  results: EarthmatResult;
  projectName?: string;
  faultLinkStatus?: EarthmatFaultLinkStatus;
  onBack: () => void;
}) {
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [docMeta, setDocMeta] = useState({
    projectName: projectName || `${results.inputs.Vs} kV Substation Earthing Study`,
    docNumber: `GI-EM-${Math.round(results.inputs.Vs)}KV-001`,
    revision: "0",
    preparedBy: "GridIntel Engineer",
    checkedBy: "Lead Electrical Engineer",
    approvedBy: "Pending Review",
  });

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const { downloadEarthmatExcel } = await import("@/lib/export/earthmatExcelExport");
      await downloadEarthmatExcel(results, {
        ...docMeta,
        faultLinkStatus,
      });
    } catch (err) {
      console.error("Failed to export Earthmat Excel workbook:", err);
      alert("Failed to generate Excel workbook (.xlsx). Please check console details.");
    } finally {
      setIsExportingExcel(false);
    }
  };

  const reportData = useMemo(
    () =>
      buildEarthmatReportData(results, {
        ...docMeta,
        faultLinkStatus,
      }),
    [results, docMeta, faultLinkStatus]
  );

  return (
    <ReportShell
      meta={docMeta}
      onMetaChange={(patch) => setDocMeta((prev) => ({ ...prev, ...patch }))}
      onBack={onBack}
      onExportExcel={handleExportExcel}
      isExportingExcel={isExportingExcel}
      printButtonClassName="bg-blue-600 hover:bg-blue-700"
    >
          <DraftDisclaimerHeader
            methodologyNote="This substation earthing calculation dossier is generated from the GridIntel IEEE Std 80 / CBIP design solver."
          />

          <DocumentControl meta={reportData.meta} />

          <InputTable
            sectionNumber="1"
            sectionTitle="Input Design Parameters"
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

          <div className="mb-6">
            <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-3 text-black">
              3. Switchyard Earthmat Grid Geometry Layout
            </h2>
            <EarthmatPrintGridSvg results={results} />
          </div>

          <div className="mb-6 calc-block">
            <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-2 text-black">
              4. Safety Compliance Matrix (50 kg &amp; 70 kg Criteria)
            </h2>
            <table className="pdf-table">
              <thead>
                <tr>
                  <th>Design Criterion</th>
                  <th>Criteria Weight</th>
                  <th>Calculated Value</th>
                  <th>Permissible Limit</th>
                  <th>Design Margin</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {reportData.complianceRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="font-medium">{row.criterion}</td>
                    <td className="font-mono">{row.bodyWeightLabel}</td>
                    <td className="font-mono font-bold">{row.calculatedLabel}</td>
                    <td className="font-mono">{row.limitLabel}</td>
                    <td className="font-mono">{row.marginLabel}</td>
                    <td className="font-bold">{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mb-6 calc-block">
            <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-2 text-black">
              5. Side-by-Side Ground Rod Evaluation (Without Rods vs With Rods)
            </h2>
            <table className="pdf-table pdf-table-compact">
              <thead>
                <tr>
                  <th>Configuration</th>
                  <th>L_T (m)</th>
                  <th>R_g (Ω)</th>
                  <th>GPR (V)</th>
                  <th>K_ii</th>
                  <th>K_m</th>
                  <th>E_m (V)</th>
                  <th>E_s (V)</th>
                  <th>50 kg</th>
                  <th>70 kg</th>
                </tr>
              </thead>
              <tbody>
                {reportData.rodRows.map((r, i) => (
                  <tr key={i}>
                    <td className="font-semibold">{r.label}</td>
                    <td className="font-mono">{r.ltM}</td>
                    <td className="font-mono">{r.rgOhm}</td>
                    <td className="font-mono">{r.gprV}</td>
                    <td className="font-mono">{r.kii}</td>
                    <td className="font-mono">{r.km}</td>
                    <td className="font-mono font-bold">{r.emV}</td>
                    <td className="font-mono">{r.esV}</td>
                    <td className="font-bold">{r.status50Kg}</td>
                    <td className="font-bold">{r.status70Kg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <WarningsBlock
            sectionNumber="6"
            sectionTitle="Validation Guards, Warnings & Optimization Options"
            data={reportData.warningsData}
          />

          <VerificationTable
            sectionNumber="7"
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
