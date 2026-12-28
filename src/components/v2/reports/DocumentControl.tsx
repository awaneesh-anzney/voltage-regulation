"use client";

import type { ReportDocumentMeta } from "./reportTypes";

const VERIFICATION_PRINT_STYLES: Record<ReportDocumentMeta["worstCaseVerification"], string> = {
  VERIFIED: "bg-emerald-100 text-emerald-900 border-emerald-700",
  ANALYTICAL_DERIVATION: "bg-blue-100 text-blue-900 border-blue-700",
  APPROXIMATE: "bg-amber-100 text-amber-900 border-amber-700",
  UNVERIFIED_CANDIDATE: "bg-orange-100 text-orange-950 border-orange-700",
  NOT_YET_ASSESSED: "bg-gray-100 text-gray-900 border-gray-600",
};

const VERDICT_PRINT_STYLES: Record<ReportDocumentMeta["overallVerdictTone"], string> = {
  pass: "bg-emerald-100 text-emerald-900 border-emerald-700",
  fail: "bg-red-100 text-red-900 border-red-700",
  invalid: "bg-red-200 text-red-950 border-red-900",
};

export function DocumentControl({
  meta,
}: {
  meta: ReportDocumentMeta;
}) {
  return (
    <div className="calc-block mb-5">
      <div className="flex justify-between items-start border-b-2 border-black pb-3 mb-3 gap-4">
        <div>
          <h1 className="text-xl font-black uppercase tracking-tight leading-tight text-black">
            {meta.title}
          </h1>
          <p className="text-[11px] font-semibold text-gray-700 mt-1">
            {meta.subtitle}
          </p>
        </div>
        <div className="text-right shrink-0 space-y-1">
          <div
            className={`inline-block px-2 py-0.5 border text-[10px] font-bold uppercase ${VERDICT_PRINT_STYLES[meta.overallVerdictTone]}`}
          >
            {meta.overallVerdictLabel}
          </div>
          <div className="text-[10px] font-mono text-gray-700">
            GridIntel Substation Design
          </div>
        </div>
      </div>

      <table className="pdf-table">
        <tbody>
          <tr>
            <th style={{ width: "16%" }}>Project</th>
            <td style={{ width: "34%" }} className="font-semibold">
              {meta.projectName}
            </td>
            <th style={{ width: "16%" }}>Document No.</th>
            <td style={{ width: "34%" }} className="font-mono">
              {meta.docNumber} (Rev {meta.revision})
            </td>
          </tr>
          <tr>
            <th>Methodology Basis</th>
            <td>{meta.standardBasisLabel}</td>
            <th>Report Date</th>
            <td className="font-mono">{meta.dateStr}</td>
          </tr>
          <tr>
            <th>Solver Audit Mode</th>
            <td className="font-semibold">{meta.solverModeLabel}</td>
            <th>Verification Tag</th>
            <td>
              <span
                className={`inline-block px-1.5 py-0.5 border text-[9.5px] font-mono font-bold ${VERIFICATION_PRINT_STYLES[meta.worstCaseVerification]}`}
              >
                {meta.worstCaseVerification}
              </span>
            </td>
          </tr>
          <tr>
            <th>Prepared By</th>
            <td>{meta.preparedBy}</td>
            <th>Checked / Approved</th>
            <td>
              {meta.checkedBy} / {meta.approvedBy}
            </td>
          </tr>
          {meta.faultLinkLabel && (
            <tr>
              <th>Fault Link Status</th>
              <td colSpan={3} className="font-mono text-[10px]">
                {meta.faultLinkLabel}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
