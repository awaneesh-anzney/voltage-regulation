"use client";

import { useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import type { ClauseId } from "@/lib/clauseRegistry";
import { formatClauseDisplay } from "@/lib/clauseRegistry";

// ─── Stale Data Warning Banner ───
export function StaleWarning({ message, onRecalculate, onDismiss, actionLabel = "Recalculate" }: {
  message: string;
  onRecalculate: () => void;
  onDismiss: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-500/[0.06] border border-amber-500/20 animate-in slide-in-from-top-2 duration-300">
      <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-[12px] font-semibold text-amber-300">⚠️ Stale Results</div>
        <div className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">{message}</div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onRecalculate}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/25 hover:bg-amber-500/25 transition-all cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          {actionLabel}
        </button>
        <button
          onClick={onDismiss}
          className="px-2 py-1.5 rounded-lg text-[11px] text-muted-foreground hover:text-foreground hover:bg-accent/80 transition-all cursor-pointer"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}

// ─── IEC Reference Link (contextual) ───
export function IECRef({ clause, description }: { clause: ClauseId | string; description: string }) {
  const [showTip, setShowTip] = useState(false);

  return (
    <span className="relative inline-flex">
      <span
        className="text-[10px] text-muted-foreground/80 hover:text-blue-400 cursor-help transition-colors inline-flex items-center gap-0.5"
        onMouseEnter={() => setShowTip(true)}
        onMouseLeave={() => setShowTip(false)}
      >
        📎 {formatClauseDisplay(clause)}
      </span>
      {showTip && (
        <span className="absolute bottom-full left-0 mb-1 px-2.5 py-1.5 bg-popover border border-border rounded-lg shadow-xl text-[10px] text-foreground/90 whitespace-nowrap z-50 pointer-events-none">
          {description}
        </span>
      )}
    </span>
  );
}
