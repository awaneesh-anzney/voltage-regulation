"use client";

import { useMemo, useState } from "react";
import type {
  Ieee998TargetResult,
  LightningUnifiedResult,
  ShieldingSystemType,
} from "@/lib/lightningProtectionEngine";
import { buildLightningReportData } from "./lightningReportData";
import { DocumentControl } from "./DocumentControl";
import { DraftDisclaimerFooter, DraftDisclaimerHeader } from "./DraftDisclaimer";
import { InputTable } from "./InputTable";
import { StepBlock } from "./StepBlock";
import { VerificationTable } from "./VerificationTable";
import { WarningsBlock } from "./WarningsBlock";

function RollingSpherePrintSvg({
  targetResult,
  shieldingType,
  clipIndex,
}: {
  targetResult: Ieee998TargetResult;
  shieldingType: ShieldingSystemType;
  clipIndex: number;
}) {
  const {
    target,
    effectiveShieldHeight_m: H,
    S_strikeDistance_m: S,
    X_maxAllowableSpacing_m,
    D_verticalClearance_m,
    innerMargin_m,
  } = targetResult;
  const X = target.actualShieldSpacing_m;
  const A = target.heightAboveFgl_m;

  const svgW = 620;
  const svgH = 260;
  const groundY = 224;
  const spanScaleX = Math.min(8.0, 400 / Math.max(X, X_maxAllowableSpacing_m, 20));
  const scaleY = Math.min(5.5, 150 / Math.max(H, A, 20));
  const scale = Math.min(spanScaleX, scaleY);

  const cx = svgW / 2;
  const leftX = cx - (X / 2) * scale;
  const rightX = cx + (X / 2) * scale;
  const shieldY = groundY - H * scale;
  const objY = groundY - A * scale;

  // Geometric sphere center positioning for visual cross-section only
  const halfX = X / 2;
  const S_px = S * scale;
  const sphereCanSpan = halfX < S && H >= 0;
  const yCenterWorld = sphereCanSpan
    ? H + Math.sqrt(Math.max(0, S * S - halfX * halfX))
    : S;
  const sphereCenterY = groundY - yCenterWorld * scale;
  const isProtected = targetResult.status === "PROTECTED";
  const clipId = `lightningClip_${clipIndex}`;

  return (
    <div className="calc-block border border-gray-800 rounded p-3 mb-4 bg-white text-black">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase mb-2 border-b border-gray-300 pb-1">
        <span>2D Rolling Sphere Cross-Section — {target.name}</span>
        <span className="font-mono text-[10px]">
          S = {S.toFixed(2)} m · X = {X.toFixed(1)} m · X_max = {X_maxAllowableSpacing_m.toFixed(2)} m ·{" "}
          <span className={isProtected ? "text-emerald-800" : "text-red-700"}>
            {targetResult.status}
          </span>
        </span>
      </div>
      <div className="flex justify-center bg-gray-50 border border-gray-300 rounded p-2">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-w-[580px] h-auto">
          <defs>
            <clipPath id={clipId}>
              <rect x="0" y="0" width={svgW} height={groundY} />
            </clipPath>
          </defs>

          {/* Ground Plane */}
          <line x1="20" y1={groundY} x2={svgW - 20} y2={groundY} stroke="#1e293b" strokeWidth="1.75" />
          <text x="24" y={groundY + 14} fill="#334155" fontSize="9.5" fontFamily="monospace">
            FGL (0.00 m) · Eff. Shield Height H_eff = {H.toFixed(2)} m · Strike Radius S = {S.toFixed(2)} m
          </text>

          {/* Rolling Sphere Arc */}
          <g clipPath={`url(#${clipId})`}>
            <circle
              cx={cx}
              cy={sphereCenterY}
              r={S_px}
              fill={isProtected ? "rgba(37,99,235,0.08)" : "rgba(220,38,38,0.10)"}
              stroke={isProtected ? "#1d4ed8" : "#b91c1c"}
              strokeWidth="1.6"
              strokeDasharray="6,4"
            />
          </g>

          {/* Shield Wires / Masts */}
          {[leftX, rightX].map((xPos, i) => (
            <g key={i}>
              <line x1={xPos} y1={groundY} x2={xPos} y2={shieldY} stroke="#334155" strokeWidth="2.25" />
              {shieldingType === "lightning_masts" ? (
                <polygon
                  points={`${xPos},${shieldY - 8} ${xPos - 4},${shieldY + 2} ${xPos + 4},${shieldY + 2}`}
                  fill="#0284c7"
                  stroke="#0f172a"
                  strokeWidth="0.75"
                />
              ) : (
                <circle cx={xPos} cy={shieldY} r="4.5" fill="#0284c7" stroke="#0f172a" strokeWidth="1.2" />
              )}
              <text
                x={xPos}
                y={shieldY - 10}
                textAnchor="middle"
                fill="#0f172a"
                fontSize="9"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {shieldingType === "lightning_masts" ? `MAST ${i + 1}` : `SW ${i + 1}`}
              </text>
            </g>
          ))}

          {/* Target Bus / Equipment */}
          <line x1={cx} y1={groundY} x2={cx} y2={objY} stroke="#475569" strokeWidth="1.75" strokeDasharray="3,3" />
          <circle
            cx={cx}
            cy={objY}
            r="5.5"
            fill={isProtected ? "#059669" : "#dc2626"}
            stroke="#0f172a"
            strokeWidth="1.25"
          />
          <text
            x={cx}
            y={objY - 10}
            textAnchor="middle"
            fill={isProtected ? "#065f46" : "#991b1b"}
            fontSize="9.5"
            fontFamily="monospace"
            fontWeight="bold"
          >
            Target h = {A.toFixed(2)} m (Vertical D = {D_verticalClearance_m.toFixed(2)} m)
          </text>

          {/* Actual vs Allowable Separation */}
          <line x1={leftX} y1={groundY + 26} x2={rightX} y2={groundY + 26} stroke="#b45309" strokeWidth="1.4" />
          <text x={cx} y={groundY + 33} textAnchor="middle" fill="#92400e" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
            X_actual = {X.toFixed(1)} m vs X_max = {X_maxAllowableSpacing_m.toFixed(2)} m (Margin: {innerMargin_m >= 0 ? "+" : ""}{innerMargin_m.toFixed(2)} m)
          </text>
        </svg>
      </div>
    </div>
  );
}

export function LightningReportTemplate({
  results,
  projectName,
  onBack,
}: {
  results: LightningUnifiedResult;
  projectName?: string;
  onBack: () => void;
}) {
  const [showMetaEditor, setShowMetaEditor] = useState(false);
  const [docProject, setDocProject] = useState(
    projectName ||
      `${results.ieee998.inputs.nominalVoltageKv} kV Switchyard & Control Building DSLP Study`
  );
  const [docNumber, setDocNumber] = useState(
    `GI-LP-${Math.round(results.ieee998.inputs.nominalVoltageKv)}KV-001`
  );
  const [revision, setRevision] = useState("0");
  const [preparedBy, setPreparedBy] = useState("GridIntel Engineer");
  const [checkedBy, setCheckedBy] = useState("Lead Electrical Engineer");
  const [approvedBy, setApprovedBy] = useState("Pending Review");

  const reportData = useMemo(
    () =>
      buildLightningReportData(results, {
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
            className="px-4 py-1.5 rounded-lg bg-cyan-600 text-[12px] font-bold text-white hover:bg-cyan-700 transition-colors cursor-pointer"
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
            methodologyNote="This Direct Stroke Lightning Protection (DSLP) and control building risk assessment report is generated from the GridIntel IEEE Std 998 / IEC 62305-2/3 solver."
          />

          <DocumentControl meta={reportData.meta} />

          <InputTable
            sectionNumber="1"
            sectionTitle="Input Design Parameters & Site Lightning Basis"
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
              3. Outdoor Switchyard Rolling Sphere Geometries &amp; Protection Matrix
            </h2>
            {results.ieee998.targetResults.map((tr, idx) => (
              <RollingSpherePrintSvg
                key={tr.target.id}
                targetResult={tr}
                shieldingType={results.ieee998.inputs.shieldingType}
                clipIndex={idx}
              />
            ))}
            <div className="calc-block">
              <table className="pdf-table">
                <thead>
                  <tr>
                    <th>Target Conductor / Bus</th>
                    <th>Bundle</th>
                    <th>h (m)</th>
                    <th>R_0 (m)</th>
                    <th>R_c (m)</th>
                    <th>Z_s (Ω)</th>
                    <th>I_s (kA)</th>
                    <th>S (m)</th>
                    <th>X_max (m)</th>
                    <th>X_act (m)</th>
                    <th>Margin</th>
                    <th>Outer (m)</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.targetRows.map((row) => (
                    <tr key={row.id}>
                      <td className="font-medium">{row.name}</td>
                      <td className="font-mono">{row.bundleDesc}</td>
                      <td className="font-mono">{row.heightM}</td>
                      <td className="font-mono">{row.r0M}</td>
                      <td className="font-mono">{row.rcM}</td>
                      <td className="font-mono">{row.zsOhm}</td>
                      <td className="font-mono">{row.isKa}</td>
                      <td className="font-mono font-bold">{row.strikeDistM}</td>
                      <td className="font-mono font-bold">{row.maxSpacingM}</td>
                      <td className="font-mono">{row.actualSpacingM}</td>
                      <td className="font-mono">{row.marginM} m</td>
                      <td className="font-mono">{row.outerReachM}</td>
                      <td className="font-bold">{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mb-6 calc-block">
            <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-2 text-black">
              4. Control Building Risk &amp; LPS Compliance Summary
            </h2>
            <table className="pdf-table">
              <thead>
                <tr>
                  <th>Risk / LPS Parameter</th>
                  <th>Symbol</th>
                  <th>Calculated Value</th>
                  <th>Unit</th>
                  <th>Compliance Status</th>
                </tr>
              </thead>
              <tbody>
                {reportData.buildingSummaryRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="font-medium">{row.parameter}</td>
                    <td className="font-mono">{row.symbol}</td>
                    <td className="font-mono font-bold">{row.value}</td>
                    <td className="font-mono">{row.unit}</td>
                    <td className="font-bold">{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <WarningsBlock
            sectionNumber="5"
            sectionTitle="Validation Cautions, Mode Notes & Protection Warnings"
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
