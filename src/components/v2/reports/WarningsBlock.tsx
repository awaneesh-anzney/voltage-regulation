"use client";

import type { ReportWarningsData } from "./reportTypes";

export function WarningsBlock({
  sectionNumber,
  sectionTitle,
  data,
}: {
  sectionNumber: string;
  sectionTitle: string;
  data: ReportWarningsData;
}) {
  const hasAnyContent =
    data.fatalErrors.length > 0 ||
    data.warnings.length > 0 ||
    data.reasons.length > 0 ||
    data.mitigations.length > 0;

  if (!hasAnyContent) {
    return (
      <div className="calc-block mb-6">
        <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-2 text-black">
          {sectionNumber}. {sectionTitle}
        </h2>
        <div className="border border-emerald-800 bg-emerald-50 p-2.5 text-[11px] font-semibold text-emerald-950">
          No fatal validation errors, warnings, or design compliance failures reported.
        </div>
      </div>
    );
  }

  return (
    <div className="mb-6 space-y-3">
      <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 text-black">
        {sectionNumber}. {sectionTitle}
      </h2>

      {data.fatalErrors.length > 0 && (
        <div className="calc-block border-2 border-red-800 bg-red-50 p-3 text-black">
          <div className="text-[11px] font-bold uppercase text-red-900 mb-1">
            FATAL Validation Errors (Output Not Certified Safe)
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-[10.5px] text-red-950">
            {data.fatalErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {data.reasons.length > 0 && (
        <div className="calc-block border border-red-700 bg-red-50/70 p-2.5 text-black">
          <div className="text-[11px] font-bold uppercase text-red-900 mb-1">
            Compliance Failure Reasons
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-[10.5px] text-red-950">
            {data.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {data.warnings.length > 0 && (
        <div className="calc-block border border-amber-700 bg-amber-50 p-2.5 text-black">
          <div className="text-[11px] font-bold uppercase text-amber-950 mb-1">
            Engineering Warnings &amp; Validity Cautions
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-[10.5px] text-amber-950">
            {data.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {data.mitigations.length > 0 && (
        <div className="calc-block">
          <div className="text-[11px] font-bold uppercase text-gray-800 mb-1.5">
            Recommended Engineering Mitigations
          </div>
          <table className="pdf-table">
            <thead>
              <tr>
                <th style={{ width: "20%" }}>Option</th>
                <th style={{ width: "44%" }}>Proposed Adjustment</th>
                <th style={{ width: "24%" }}>Projected Metrics</th>
                <th style={{ width: "12%" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.mitigations.map((m, idx) => (
                <tr key={idx}>
                  <td className="font-bold">{m.typeLabel}</td>
                  <td>{m.description}</td>
                  <td className="font-mono text-[10px]">{m.summaryMetrics}</td>
                  <td className="font-bold">
                    {m.isSafeForWeight ? "PASS" : "IMPROVED"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
