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

      <div className="space-y-4">
        {groups.map((grp) => (
          <div key={grp.groupTitle} className="calc-block min-w-0 w-full">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-gray-800 mb-1.5">
              {grp.groupTitle}
            </h3>
            <table className="pdf-table">
              <colgroup>
                <col style={{ width: "42%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "30%" }} />
                <col style={{ width: "12%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Parameter</th>
                  <th>Symbol</th>
                  <th>Value</th>
                  <th>Unit</th>
                </tr>
              </thead>
              <tbody>
                {grp.rows.map((row, idx) => (
                  <tr key={`${grp.groupTitle}-${idx}`}>
                    <td className="break-words">
                      <div className="font-medium break-words">{row.parameter}</div>
                      {row.notes && (
                        <div className="text-[9px] text-gray-600 break-words">{row.notes}</div>
                      )}
                    </td>
                    <td className="font-mono text-[10px] break-words">{row.symbol}</td>
                    <td className="font-mono font-bold break-words">{row.value}</td>
                    <td className="font-mono text-[10px] break-words">{row.unit}</td>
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
