"use client";

import { useMemo, useState } from "react";
import type { ReactorClearanceResult } from "@/lib/reactorClearanceEngine";
import { buildReactorReportData } from "./reactorReportData";
import { DocumentControl } from "./DocumentControl";
import { DraftDisclaimerFooter, DraftDisclaimerHeader } from "./DraftDisclaimer";
import { InputTable } from "./InputTable";
import { StepBlock } from "./StepBlock";
import { VerificationTable } from "./VerificationTable";
import { WarningsBlock } from "./WarningsBlock";

function ReactorElevationPrintSvg({ results }: { results: ReactorClearanceResult }) {
  const { inputs, clearances } = results;
  const {
    outerDiameter_m: OD,
    innerDiameter_m: ID,
    windingLength_m: Lw,
    actualRadialLoop_m,
    baseInsulatorBottomHeight_m,
  } = inputs;
  const { MC1_m, MC2_m, ventilation_1_5T_m, electricalPg_m, governingVerticalBelow_m } =
    clearances;

  const maxSpanRight = Math.max(MC2_m, actualRadialLoop_m, electricalPg_m, 2.5);
  const totalHalfWidth_m = OD / 2 + maxSpanRight + 0.8;
  const totalHeight_m = baseInsulatorBottomHeight_m + Lw + Math.max(MC2_m, 1.5) + 0.8;

  const svgW = 640;
  const svgH = 290;
  const groundY = svgH - 34;
  const cx = svgW / 2;

  const scaleX = 270 / totalHalfWidth_m;
  const scaleY = (groundY - 24) / totalHeight_m;
  const scale = Math.min(scaleX, scaleY);

  const odPx = OD * scale;
  const idPx = Math.min(ID, OD * 0.9) * scale;
  const lwPx = Lw * scale;
  const basePx = baseInsulatorBottomHeight_m * scale;
  const coilBottomY = groundY - basePx;
  const coilTopY = coilBottomY - lwPx;

  const mc1Px = MC1_m * scale;
  const mc2Px = MC2_m * scale;
  const ventPx = ventilation_1_5T_m * scale;
  const elecPx = electricalPg_m * scale;

  return (
    <div className="calc-block border border-gray-800 rounded p-3 mb-4 bg-white text-black">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase mb-2 border-b border-gray-300 pb-1">
        <span>2D Reactor Elevation &amp; Magnetic / Ventilation Clearances (MC1 / MC2 / 1.5T)</span>
        <span className="font-mono text-[10px] text-gray-800">
          MC1 = {MC1_m.toFixed(2)} m · MC2 = {MC2_m.toFixed(2)} m · Vent 1.5T ={" "}
          {ventilation_1_5T_m.toFixed(2)} m
        </span>
      </div>
      <div className="flex justify-center bg-gray-50 border border-gray-300 rounded p-2">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-w-[590px] h-auto">
          {/* Grade & Foundation Rebar Plane */}
          <line x1="20" y1={groundY} x2={svgW - 20} y2={groundY} stroke="#1e293b" strokeWidth="1.75" />
          <line
            x1={cx - odPx / 2 - mc2Px - 14}
            y1={groundY + 7}
            x2={cx + odPx / 2 + mc2Px + 14}
            y2={groundY + 7}
            stroke="#475569"
            strokeWidth="1.5"
            strokeDasharray="6,4"
          />
          <text x="24" y={groundY + 23} fill="#334155" fontSize="9.5" fontFamily="monospace">
            Grade / Rebar Slab · Governing Below Coil = {governingVerticalBelow_m.toFixed(2)} m (Site:{" "}
            {inputs.actualVerticalBelow_m.toFixed(2)} m)
          </text>

          {/* MC2 Closed-Loop Zone */}
          <rect
            x={cx - odPx / 2 - mc2Px}
            y={Math.max(12, coilTopY - mc2Px)}
            width={odPx + 2 * mc2Px}
            height={Math.min(groundY, coilBottomY + mc2Px) - Math.max(12, coilTopY - mc2Px)}
            rx="8"
            fill="rgba(13, 148, 136, 0.06)"
            stroke="#0f766e"
            strokeWidth="1.5"
            strokeDasharray="6,4"
          />
          <text
            x={cx + odPx / 2 + mc2Px - 5}
            y={Math.max(24, coilTopY - mc2Px + 13)}
            textAnchor="end"
            fill="#0f766e"
            fontSize="9.5"
            fontFamily="monospace"
            fontWeight="bold"
          >
            MC2 = {MC2_m.toFixed(2)} m (Closed Loops)
          </text>

          {/* MC1 Open Metal Zone */}
          <rect
            x={cx - odPx / 2 - mc1Px}
            y={Math.max(16, coilTopY - mc1Px)}
            width={odPx + 2 * mc1Px}
            height={Math.min(groundY, coilBottomY + mc1Px) - Math.max(16, coilTopY - mc1Px)}
            rx="5"
            fill="rgba(217, 119, 6, 0.06)"
            stroke="#b45309"
            strokeWidth="1.25"
            strokeDasharray="4,3"
          />
          <text
            x={cx - odPx / 2 - mc1Px + 5}
            y={Math.max(27, coilTopY - mc1Px + 12)}
            textAnchor="start"
            fill="#b45309"
            fontSize="9.5"
            fontFamily="monospace"
            fontWeight="bold"
          >
            MC1 = {MC1_m.toFixed(2)} m (Open Metal)
          </text>

          {/* Electrical P-G Boundary */}
          <line
            x1={cx + odPx / 2 + elecPx}
            y1={coilTopY}
            x2={cx + odPx / 2 + elecPx}
            y2={coilBottomY}
            stroke="#6d28d9"
            strokeWidth="1.75"
            strokeDasharray="3,3"
          />
          <text
            x={cx + odPx / 2 + elecPx + 5}
            y={coilTopY + lwPx / 2}
            fill="#5b21b6"
            fontSize="9"
            fontFamily="monospace"
            fontWeight="bold"
          >
            CEA P-G {electricalPg_m.toFixed(2)} m
          </text>

          {/* Support Insulators & Stands */}
          {[-0.36, 0.36].map((frac, idx) => {
            const xPos = cx + frac * odPx;
            return (
              <g key={idx}>
                <rect
                  x={xPos - 4}
                  y={coilBottomY}
                  width="8"
                  height={basePx * 0.45}
                  fill="#94a3b8"
                  stroke="#334155"
                  strokeWidth="0.75"
                />
                <line
                  x1={xPos}
                  y1={coilBottomY + basePx * 0.45}
                  x2={xPos}
                  y2={groundY}
                  stroke="#475569"
                  strokeWidth="2.5"
                />
              </g>
            );
          })}

          {/* Bottom Ventilation Clearance */}
          <line
            x1={cx - idPx / 2}
            y1={coilBottomY}
            x2={cx - idPx / 2}
            y2={Math.min(groundY - 4, coilBottomY + ventPx)}
            stroke="#0284c7"
            strokeWidth="1.5"
          />
          <text
            x={cx}
            y={Math.min(groundY - 6, coilBottomY + Math.min(ventPx, basePx * 0.52))}
            textAnchor="middle"
            fill="#0369a1"
            fontSize="9"
            fontFamily="monospace"
            fontWeight="bold"
          >
            Vent 1.5T ({ventilation_1_5T_m.toFixed(2)} m) · Base{" "}
            {baseInsulatorBottomHeight_m.toFixed(2)} m
          </text>

          {/* Reactor Winding Cross-Section */}
          <rect
            x={cx - odPx / 2}
            y={coilTopY}
            width={odPx}
            height={lwPx}
            fill="rgba(14, 165, 233, 0.18)"
            stroke="#0369a1"
            strokeWidth="1.75"
          />
          <rect
            x={cx - idPx / 2}
            y={coilTopY + 1}
            width={idPx}
            height={Math.max(4, lwPx - 2)}
            fill="#f8fafc"
            stroke="#475569"
            strokeWidth="1"
            strokeDasharray="2,2"
          />
          {/* Spiders */}
          <line
            x1={cx - odPx / 2 - 4}
            y1={coilTopY}
            x2={cx + odPx / 2 + 4}
            y2={coilTopY}
            stroke="#0f172a"
            strokeWidth="2.5"
          />
          <line
            x1={cx - odPx / 2 - 4}
            y1={coilBottomY}
            x2={cx + odPx / 2 + 4}
            y2={coilBottomY}
            stroke="#0f172a"
            strokeWidth="2.5"
          />

          <text
            x={cx}
            y={coilTopY + lwPx / 2 - 4}
            textAnchor="middle"
            fill="#0f172a"
            fontSize="9.5"
            fontFamily="monospace"
            fontWeight="bold"
          >
            OD {OD.toFixed(2)} m
          </text>
          <text
            x={cx}
            y={coilTopY + lwPx / 2 + 9}
            textAnchor="middle"
            fill="#334155"
            fontSize="8.5"
            fontFamily="monospace"
          >
            ID {ID.toFixed(2)} m · Lw {Lw.toFixed(2)} m
          </text>
        </svg>
      </div>
    </div>
  );
}

export function ReactorReportTemplate({
  results,
  projectName,
  onBack,
}: {
  results: ReactorClearanceResult;
  projectName?: string;
  onBack: () => void;
}) {
  const [showMetaEditor, setShowMetaEditor] = useState(false);
  const [docProject, setDocProject] = useState(
    projectName || `${results.inputs.nominalVoltageKv} kV Air-Core Reactor Installation Study`
  );
  const [docNumber, setDocNumber] = useState(
    `GI-RC-${Math.round(results.inputs.nominalVoltageKv)}KV-001`
  );
  const [revision, setRevision] = useState("0");
  const [preparedBy, setPreparedBy] = useState("GridIntel Engineer");
  const [checkedBy, setCheckedBy] = useState("Lead Electrical Engineer");
  const [approvedBy, setApprovedBy] = useState("Pending Review");

  const reportData = useMemo(
    () =>
      buildReactorReportData(results, {
        projectName: docProject,
        docNumber,
        revision,
        preparedBy,
        checkedBy,
        approvedBy,
      }),
    [results, docProject, docNumber, revision, preparedBy, checkedBy, approvedBy]
  );

  return (
    <div className="w-full h-full relative">
      {/* Screen-only toolbar & Document Control metadata editor */}
      <div className="bg-card border-b border-border px-6 py-3 print:hidden space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-1.5 rounded-lg bg-card border border-border text-[12px] font-bold text-foreground hover:bg-accent transition-colors cursor-pointer"
            >
              Back to Dashboard
            </button>
            <button
              type="button"
              onClick={() => setShowMetaEditor((v) => !v)}
              className="px-3.5 py-1.5 rounded-lg bg-accent/60 border border-border text-[12px] font-semibold text-foreground hover:bg-accent transition-colors cursor-pointer"
            >
              {showMetaEditor ? "Hide Doc Header Fields" : "Edit Doc Header"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-1.5 rounded-lg bg-teal-600 text-[12px] font-bold text-white hover:bg-teal-700 transition-colors cursor-pointer"
          >
            Print / Save A4 PDF
          </button>
        </div>

        {showMetaEditor && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-border text-[11px]">
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Project Name</label>
              <input
                type="text"
                value={docProject}
                onChange={(e) => setDocProject(e.target.value)}
                className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
              />
            </div>
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Document No.</label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                className="w-full bg-background border border-border rounded px-2 py-1 font-mono text-foreground"
              />
            </div>
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Revision</label>
              <input
                type="text"
                value={revision}
                onChange={(e) => setRevision(e.target.value)}
                className="w-full bg-background border border-border rounded px-2 py-1 font-mono text-foreground"
              />
            </div>
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Prepared By</label>
              <input
                type="text"
                value={preparedBy}
                onChange={(e) => setPreparedBy(e.target.value)}
                className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
              />
            </div>
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Checked By</label>
              <input
                type="text"
                value={checkedBy}
                onChange={(e) => setCheckedBy(e.target.value)}
                className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
              />
            </div>
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Approved By</label>
              <input
                type="text"
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
                className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
              />
            </div>
          </div>
        )}
      </div>

      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              body * { visibility: hidden; }
              #report-print-area, #report-print-area * { visibility: visible; }
              #report-print-area {
                position: relative !important;
                left: 0; top: 0; width: 100%;
                background: white !important;
                color: black !important;
              }
              html, body, main, section, div {
                height: auto !important;
                min-height: auto !important;
                max-height: none !important;
                overflow: visible !important;
              }
              @page { size: A4 portrait; margin: 12mm; }
              .calc-block, .pdf-table { break-inside: avoid; page-break-inside: avoid; }
              .pdf-table, .pdf-trace-table {
                width: 100%;
                border-collapse: collapse;
                margin-bottom: 12px;
              }
              .pdf-table th, .pdf-table td,
              .pdf-trace-table th, .pdf-trace-table td {
                border: 1px solid #111827;
                padding: 4px 6px;
                text-align: left;
                font-size: 10.5px;
              }
              .pdf-table th, .pdf-trace-table th {
                background: #f3f4f6 !important;
                font-weight: 700;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              .pdf-trace-table { break-inside: auto; }
              .pdf-trace-table thead { display: table-header-group; }
              .pdf-trace-table tr { break-inside: avoid; page-break-inside: avoid; }
            }
          `,
        }}
      />

      {/* A4 Sheet Surface */}
      <div className="bg-muted/20 p-6 print:p-0 print:bg-white">
        <div
          id="report-print-area"
          className="bg-white text-black font-sans max-w-[960px] mx-auto p-8 border border-border shadow-sm print:border-none print:shadow-none print:max-w-none print:p-0 leading-snug"
        >
          <DraftDisclaimerHeader
            methodologyNote="This air-core reactor magnetic clearance, eddy heating, terminal connection, and support grounding report is generated from the GridIntel Trench / IEEE C57.16 / CEA Schedule-2 solver."
          />

          <DocumentControl meta={reportData.meta} />

          <InputTable
            sectionNumber="1"
            sectionTitle="Input Design Parameters & Installation Basis"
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
              3. Magnetic, Ventilation &amp; Electrical Clearance Envelope Check
            </h2>
            <ReactorElevationPrintSvg results={results} />
            <div className="calc-block">
              <table className="pdf-table">
                <thead>
                  <tr>
                    <th>Clearance Category</th>
                    <th>Design Criterion</th>
                    <th>Required Limit</th>
                    <th>Site Provided</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.clearanceAuditRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="font-semibold">{row.category}</td>
                      <td>{row.criterion}</td>
                      <td className="font-mono">{row.requiredOrLimit}</td>
                      <td className="font-mono font-bold">{row.providedOrComputed}</td>
                      <td className="font-bold">{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mb-6 calc-block">
            <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-2 text-black">
              4. Terminal Heat-Sink, Connection &amp; Support Grounding Audit
            </h2>
            <table className="pdf-table">
              <thead>
                <tr>
                  <th>Subsystem</th>
                  <th>Engineering Requirement</th>
                  <th>Threshold</th>
                  <th>Design Configuration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {reportData.groundingAuditRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="font-semibold">{row.category}</td>
                    <td>{row.criterion}</td>
                    <td className="font-mono">{row.requiredOrLimit}</td>
                    <td className="font-mono font-bold">{row.providedOrComputed}</td>
                    <td className="font-bold">{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <WarningsBlock
            sectionNumber="5"
            sectionTitle="Validation Cautions, Near-Field Guards & Redesign Findings"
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
        </div>
      </div>
    </div>
  );
}
