"use client";

import type { ReactNode } from "react";
import { useState } from "react";

export interface ReportHeaderMetaValues {
  projectName: string;
  docNumber: string;
  revision: string;
  preparedBy: string;
  checkedBy: string;
  approvedBy: string;
}

export function ReportShell({
  meta,
  onMetaChange,
  onBack,
  onExportExcel,
  isExportingExcel = false,
  printButtonClassName = "bg-blue-600 hover:bg-blue-700",
  children,
}: {
  meta: ReportHeaderMetaValues;
  onMetaChange: (patch: Partial<ReportHeaderMetaValues>) => void;
  onBack: () => void;
  onExportExcel?: () => Promise<void> | void;
  isExportingExcel?: boolean;
  printButtonClassName?: string;
  children: ReactNode;
}) {
  const [showMetaEditor, setShowMetaEditor] = useState(false);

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
          <div className="flex items-center gap-2">
            {onExportExcel && (
              <button
                type="button"
                onClick={() => void onExportExcel()}
                disabled={isExportingExcel}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-[12px] font-bold text-white hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                {isExportingExcel ? "Exporting..." : "Export Excel (.xlsx)"}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className={`px-4 py-1.5 rounded-lg text-[12px] font-bold text-white transition-colors cursor-pointer ${printButtonClassName}`}
            >
              Print / Save A4 PDF
            </button>
          </div>
        </div>

        {showMetaEditor && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-border text-[11px]">
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Project Name</label>
              <input
                type="text"
                value={meta.projectName}
                onChange={(e) => onMetaChange({ projectName: e.target.value })}
                className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
              />
            </div>
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Document No.</label>
              <input
                type="text"
                value={meta.docNumber}
                onChange={(e) => onMetaChange({ docNumber: e.target.value })}
                className="w-full bg-background border border-border rounded px-2 py-1 font-mono text-foreground"
              />
            </div>
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Revision</label>
              <input
                type="text"
                value={meta.revision}
                onChange={(e) => onMetaChange({ revision: e.target.value })}
                className="w-full bg-background border border-border rounded px-2 py-1 font-mono text-foreground"
              />
            </div>
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Prepared By</label>
              <input
                type="text"
                value={meta.preparedBy}
                onChange={(e) => onMetaChange({ preparedBy: e.target.value })}
                className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
              />
            </div>
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Checked By</label>
              <input
                type="text"
                value={meta.checkedBy}
                onChange={(e) => onMetaChange({ checkedBy: e.target.value })}
                className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
              />
            </div>
            <div>
              <label className="block text-muted-foreground font-semibold mb-1">Approved By</label>
              <input
                type="text"
                value={meta.approvedBy}
                onChange={(e) => onMetaChange({ approvedBy: e.target.value })}
                className="w-full bg-background border border-border rounded px-2 py-1 text-foreground"
              />
            </div>
          </div>
        )}
      </div>

      {/* Unified screen preview + A4 Portrait print styles with strict overflow/cutoff guard */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            #report-print-area, #report-print-area * {
              box-sizing: border-box;
            }
            #report-print-area .pdf-table,
            #report-print-area .pdf-trace-table {
              width: 100%;
              max-width: 100%;
              table-layout: fixed;
              border-collapse: collapse;
              margin-bottom: 12px;
            }
            #report-print-area .pdf-table th,
            #report-print-area .pdf-table td,
            #report-print-area .pdf-trace-table th,
            #report-print-area .pdf-trace-table td {
              border: 1px solid #111827;
              padding: 4px 6px;
              text-align: left;
              font-size: 10.5px;
              overflow-wrap: anywhere;
              word-break: break-word;
              vertical-align: top;
            }
            #report-print-area .pdf-table-compact th,
            #report-print-area .pdf-table-compact td {
              font-size: 8.5px;
              padding: 3px 4px;
            }
            #report-print-area .pdf-table th,
            #report-print-area .pdf-trace-table th {
              background: #f3f4f6;
              font-weight: 700;
            }
            @media print {
              body * { visibility: hidden; }
              #report-print-area, #report-print-area * { visibility: visible; }
              #report-print-area {
                position: relative !important;
                left: 0; top: 0;
                width: 100% !important;
                max-width: 100% !important;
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
              #report-print-area .pdf-table th,
              #report-print-area .pdf-trace-table th {
                background: #f3f4f6 !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              #report-print-area .pdf-trace-table { break-inside: auto; }
              #report-print-area .pdf-trace-table thead { display: table-header-group; }
              #report-print-area .pdf-trace-table tr { break-inside: avoid; page-break-inside: avoid; }
            }
          `,
        }}
      />

      {/* A4 Sheet Surface */}
      <div className="bg-muted/20 p-4 md:p-6 print:p-0 print:bg-white">
        <div
          id="report-print-area"
          className="bg-white text-black font-sans max-w-[960px] mx-auto p-6 md:p-8 border border-border shadow-sm print:border-none print:shadow-none print:max-w-none print:p-0 leading-snug"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
