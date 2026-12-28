"use client";

import type { ReportVerificationRow } from "./reportTypes";

const BADGE_CLASS: Record<ReportVerificationRow["verification"], string> = {
  VERIFIED: "bg-emerald-100 text-emerald-900 border-emerald-700",
  ANALYTICAL_DERIVATION: "bg-blue-100 text-blue-900 border-blue-700",
  APPROXIMATE: "bg-amber-100 text-amber-900 border-amber-700",
  UNVERIFIED_CANDIDATE: "bg-orange-100 text-orange-950 border-orange-700",
  NOT_YET_ASSESSED: "bg-gray-100 text-gray-800 border-gray-500",
};

export function VerificationTable({
  sectionNumber,
  sectionTitle,
  rows,
}: {
  sectionNumber: string;
  sectionTitle: string;
  rows: ReportVerificationRow[];
}) {
  return (
    <div className="mb-6">
      <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-2 text-black">
        {sectionNumber}. {sectionTitle}
      </h2>
      <p className="text-[10.5px] text-gray-700 mb-2">
        Each line item below maps directly to its engine output using internal verification identifiers.
      </p>

      <table className="pdf-trace-table">
        <thead>
          <tr>
            <th style={{ width: "5%" }}>#</th>
            <th style={{ width: "30%" }}>Parameter</th>
            <th style={{ width: "12%" }}>Symbol</th>
            <th style={{ width: "15%" }}>Computed Value</th>
            <th style={{ width: "24%" }}>Internal Ref ID</th>
            <th style={{ width: "14%" }}>Verification Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={row.key}>
              <td className="font-mono text-center">{idx + 1}</td>
              <td className="font-medium break-words">{row.name}</td>
              <td className="font-mono break-words">{row.symbol}</td>
              <td className="font-mono font-bold break-words">
                {row.applicable ? `${row.computedValue} ${row.unit}`.trim() : "N/A"}
              </td>
              <td className="font-mono text-[9px] break-all">{row.refId}</td>
              <td>
                <span
                  className={`inline-block px-1.5 py-0.5 border text-[9px] font-mono font-bold ${BADGE_CLASS[row.verification]}`}
                >
                  {row.verification}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
