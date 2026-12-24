"use client";

import type { ReportStepCalculation } from "./reportTypes";

const STATUS_BADGE: Record<NonNullable<ReportStepCalculation["status"]>, string> = {
  PASS: "bg-emerald-100 text-emerald-900 border-emerald-700",
  FAIL: "bg-red-100 text-red-900 border-red-700",
  CAUTION: "bg-amber-100 text-amber-900 border-amber-700",
  INFO: "bg-gray-100 text-gray-800 border-gray-500",
};

export function StepBlock({ step }: { step: ReportStepCalculation }) {
  return (
    <div className="calc-block border border-gray-800 rounded p-2.5 mb-2.5 bg-white text-black">
      <div className="flex items-start justify-between gap-2 border-b border-gray-300 pb-1.5 mb-1.5">
        <div className="flex items-center gap-2">
          <span className="inline-block px-1.5 py-0.5 bg-gray-900 text-white font-mono text-[10px] font-bold">
            {step.stepNumber}
          </span>
          <span className="text-[11.5px] font-bold text-black">{step.title}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {step.status && (
            <span
              className={`px-1.5 py-0.5 border text-[9px] font-bold uppercase ${STATUS_BADGE[step.status]}`}
            >
              {step.status}
            </span>
          )}
          <span className="px-1.5 py-0.5 border border-gray-400 bg-gray-100 text-[9px] font-mono text-gray-800">
            {step.verification}
          </span>
        </div>
      </div>

      <div className="space-y-1 text-[10.5px]">
        <div className="flex flex-wrap gap-x-2">
          <span className="font-semibold text-gray-700 min-w-[78px] shrink-0">Formula:</span>
          <span className="font-mono text-black min-w-0 flex-1 break-words">{step.formula}</span>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <span className="font-semibold text-gray-700 min-w-[78px] shrink-0">Substitution:</span>
          <span className="font-mono text-gray-900 min-w-0 flex-1 break-words">{step.substitution}</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-gray-200">
          <div className="flex items-baseline gap-2">
            <span className="font-semibold text-gray-700">{step.resultLabel}:</span>
            <span className="font-mono font-bold text-[12px] text-black">
              {step.resultValue} {step.unit}
            </span>
          </div>
          <span className="text-[9px] font-mono text-gray-600">
            Internal Ref: {step.refId}
          </span>
        </div>
        {step.notes && (
          <div className="text-[9.5px] italic text-gray-700 pt-0.5">{step.notes}</div>
        )}
      </div>
    </div>
  );
}
