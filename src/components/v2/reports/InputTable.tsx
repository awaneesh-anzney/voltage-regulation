"use client";

import type { ReportInputGroup } from "./reportTypes";

export function InputTable({
  sectionNumber,
  sectionTitle,
  groups,
}: {
  sectionNumber: string;
  sectionTitle: string;
  groups: ReportInputGroup[];
}) {
  return (
    <div className="mb-6">
      <h2 className="text-[14px] font-bold uppercase border-b border-black pb-1 mb-3 text-black">
        {sectionNumber}. {sectionTitle}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:grid-cols-2">
        {groups.map((grp) => (
          <div key={grp.groupTitle} className="calc-block">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-gray-800 mb-1.5">
              {grp.groupTitle}
            </h3>
            <table className="pdf-table">
              <thead>
                <tr>
                  <th style={{ width: "44%" }}>Parameter</th>
                  <th style={{ width: "16%" }}>Symbol</th>
                  <th style={{ width: "24%" }}>Value</th>
                  <th style={{ width: "16%" }}>Unit</th>
                </tr>
              </thead>
              <tbody>
                {grp.rows.map((row, idx) => (
                  <tr key={`${grp.groupTitle}-${idx}`}>
                    <td>
                      <div className="font-medium">{row.parameter}</div>
                      {row.notes && (
                        <div className="text-[9px] text-gray-600">{row.notes}</div>
                      )}
                    </td>
                    <td className="font-mono text-[10px]">{row.symbol}</td>
                    <td className="font-mono font-bold">{row.value}</td>
                    <td className="font-mono text-[10px]">{row.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}
