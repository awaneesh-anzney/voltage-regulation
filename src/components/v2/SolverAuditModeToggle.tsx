"use client";

import { useId } from "react";

export interface SolverAuditModeOption<T extends string> {
  id: T;
  label: string;
  align: "left-0" | "right-0";
  heading: string;
  body: string;
}

const ACTIVE_ACCENT_CLASSES: Record<"blue" | "teal", string> = {
  blue: "bg-blue-500/15 border-blue-500/50 text-blue-400 focus-visible:ring-blue-500/40",
  teal: "bg-teal-500/15 border-teal-500/50 text-teal-400 focus-visible:ring-teal-500/40",
};

/**
 * Shared two-mode solver toggle ("Rigorous Physics" vs "PDF Reproduction").
 * Tooltips open strictly on pointer hover (`group-hover`), never on click/focus,
 * preventing a clicked button from pinning its tooltip open over the sibling card.
 */
export function SolverAuditModeToggle<T extends string>({
  activeMode,
  onChange,
  options,
  accent = "blue",
}: {
  activeMode: T;
  onChange: (mode: T) => void;
  options: readonly SolverAuditModeOption<T>[];
  accent?: "blue" | "teal";
}) {
  const baseId = useId();
  const activeClass = ACTIVE_ACCENT_CLASSES[accent];

  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
        Solver Audit Mode
      </label>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map((m) => {
          const tooltipId = `${baseId}-${m.id}`;
          return (
            <div key={m.id} className="relative group">
              <button
                type="button"
                aria-pressed={activeMode === m.id}
                aria-describedby={tooltipId}
                onClick={() => onChange(m.id)}
                className={`w-full py-1.5 px-2.5 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                  activeMode === m.id
                    ? activeClass
                    : "bg-card border-border text-muted-foreground hover:text-foreground focus-visible:ring-border"
                }`}
              >
                {m.label}
              </button>
              <div
                id={tooltipId}
                role="tooltip"
                className={`absolute ${m.align} top-full mt-1.5 w-60 p-2.5 rounded-xl bg-popover border border-border shadow-xl z-50 pointer-events-none opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-opacity duration-150`}
              >
                <div className="text-[11px] font-bold text-foreground mb-1">{m.heading}</div>
                <div className="text-[10px] text-muted-foreground leading-relaxed">{m.body}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
