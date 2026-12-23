"use client";

import { useState, useMemo } from "react";
import {
  Settings2, AlertTriangle, CheckCircle2, XCircle,
  Layers, Compass, Activity, Sparkles, Check, RotateCcw,
  HelpCircle, ShieldCheck, Zap, FileText, GitCompareArrows, FileSpreadsheet,
  Link2, RefreshCw
} from "lucide-react";
import {
  calculateEarthmat,
  getEarthmatPreset,
  JOINT_TYPE_LIMITS_C,
  MATERIAL_DB,
  IEEE80_MATERIAL_DB,
  SURFACE_MATERIAL_DB,
  IEEE80_TABLE10_DF,
  type EarthmatInput,
  type EarthmatJointType,
  type EarthmatResult,
  type EarthmatFaultMode,
  type EarthmatPresetId,
} from "@/lib/earthmatEngine";
import { formatClauseDisplay } from "@/lib/clauseRegistry";
import { VerificationBadge } from "@/components/dashboard/sc-forces/VerificationBadge";
import { StaleWarning } from "@/components/v2/TrustWidgets";
import type { EarthmatFaultLinkStatus } from "@/lib/earthmatFaultLink";

export function getDefaultEarthmatInputs(): EarthmatInput {
  return getEarthmatPreset("33kv_substation", "physics");
}

// ─── Shared Focus-Managed Number Input ───
function InputField({
  label, value, unit, onChange, step = 1, min, max, tooltip, disabled = false, badge, linkedSourceBadge, onUnlink
}: {
  label: string;
  value: number;
  unit?: string;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  tooltip?: string;
  disabled?: boolean;
  badge?: string;
  linkedSourceBadge?: string;
  onUnlink?: () => void;
}) {
  const [localValue, setLocalValue] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-1">
        <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider truncate" title={label}>
          {label}
        </label>
        <div className="flex items-center gap-1 shrink-0">
          {badge && (
            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              {badge}
            </span>
          )}
          {tooltip && (
            <span className="text-[10px] text-muted-foreground/70 shrink-0" title={tooltip}>
              <HelpCircle className="w-3 h-3 inline opacity-60" />
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          step={step}
          min={min}
          max={max}
          disabled={disabled}
          value={isFocused ? localValue : value}
          onFocus={() => { if (!disabled) { setIsFocused(true); setLocalValue(String(value)); } }}
          onChange={(e) => {
            if (disabled) return;
            setLocalValue(e.target.value);
            const parsed = parseFloat(e.target.value);
            if (!isNaN(parsed)) onChange(parsed);
          }}
          onBlur={() => { setIsFocused(false); setLocalValue(String(value)); }}
          className={`flex-1 min-w-0 border border-border rounded-lg px-2.5 py-1.5 text-[12px] font-mono focus:outline-none transition-colors ${
            disabled
              ? "bg-muted/40 text-muted-foreground cursor-not-allowed opacity-75"
              : "bg-card text-foreground focus:border-blue-500/40"
          }`}
        />
        {unit && <span className="text-[10px] font-semibold text-muted-foreground px-1.5 py-1 bg-accent/50 rounded border border-border/40 shrink-0">{unit}</span>}
      </div>
      {linkedSourceBadge && (
        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          <span className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-teal-400 bg-teal-500/10 border border-teal-500/25 rounded px-1.5 py-0.5 truncate">
            <Link2 className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">{linkedSourceBadge}</span>
          </span>
          {onUnlink && (
            <button
              type="button"
              onClick={onUnlink}
              className="text-[9.5px] font-bold text-muted-foreground hover:text-foreground underline underline-offset-2 shrink-0 cursor-pointer"
            >
              Unlink
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Section({
  title, accent, defaultOpen = true, children
}: {
  title: string; accent: "blue" | "amber" | "teal" | "purple"; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const accentColors = {
    blue: "text-blue-400 bg-blue-500",
    amber: "text-amber-400 bg-amber-500",
    teal: "text-teal-400 bg-teal-500",
    purple: "text-purple-400 bg-purple-500",
  };

  return (
    <div className="border-b border-border last:border-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-accent/30 transition-colors text-left cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <div className={`w-1 h-3 rounded-full ${accentColors[accent].split(" ")[1]} opacity-70`} />
          <span className={`text-[11px] font-bold uppercase tracking-wider ${accentColors[accent].split(" ")[0]}`}>
            {title}
          </span>
        </div>
        <span className="text-xs text-muted-foreground/60">{open ? "−" : "+"}</span>
      </button>
      {open && <div className="px-4 pb-4 space-y-3">{children}</div>}
    </div>
  );
}

// ─── KPI Card ───
function KPI({
  label, value, unit, status, sublabel, margin
}: {
  label: string; value: string; unit: string; status?: "pass" | "fail" | "warn"; sublabel?: string; margin?: string;
}) {
  const statusColors = {
    pass: "border-emerald-500/30 bg-emerald-500/5",
    fail: "border-red-500/30 bg-red-500/5",
    warn: "border-amber-500/30 bg-amber-500/5",
  };

  return (
    <div className={`rounded-xl border p-4 transition-all duration-200 ${status ? statusColors[status] : "border-border bg-card"}`}>
      <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold flex items-center justify-between">
        <span>{label}</span>
        {status && (
          <span className={`flex items-center gap-1 text-[10px] font-semibold ${
            status === "pass" ? "text-emerald-400" : status === "fail" ? "text-red-400" : "text-amber-400"
          }`}>
            {status === "pass" ? <CheckCircle2 className="w-3.5 h-3.5" /> : status === "fail" ? <XCircle className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            {status === "pass" ? "Safe" : status === "fail" ? "Not Safe" : "Warning"}
          </span>
        )}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="text-[22px] font-mono font-bold text-foreground tracking-tight">{value}</span>
        <span className="text-[11px] text-muted-foreground font-mono">{unit}</span>
      </div>
      {sublabel && <div className="text-[10px] text-muted-foreground/80 mt-1 font-mono truncate">{sublabel}</div>}
      {margin && <div className={`text-[10px] font-mono mt-1 ${status === "fail" ? "text-red-400 font-semibold" : "text-emerald-400 font-medium"}`}>{margin}</div>}
    </div>
  );
}

// ─── 2D Switchyard SVG Visualizer ───
function Earthmat2DVisualizer({
  inputs, results
}: {
  inputs: EarthmatInput; results: EarthmatResult;
}) {
  const L = inputs.L;
  const B = inputs.B;
  const D = inputs.D;
  const nA = results.step4.nA;
  const nB = results.step4.nB;
  const Neb = inputs.Neb;
  const Leb = inputs.Leb;

  const svgWidth = 420;
  const svgHeight = 255;
  const pad = 40;
  const maxDim = Math.max(L, B, 1);
  const scale = (Math.min(svgWidth - 2 * pad, svgHeight - 2 * pad)) / maxDim;
  const gridW = L * scale;
  const gridH = B * scale;
  const startX = (svgWidth - gridW) / 2;
  const startY = (svgHeight - gridH) / 2;

  const xLines: number[] = [];
  for (let i = 0; i < nA; i++) {
    xLines.push(startX + (i * (gridW / (nA - 1 || 1))));
  }
  const yLines: number[] = [];
  for (let j = 0; j < nB; j++) {
    yLines.push(startY + (j * (gridH / (nB - 1 || 1))));
  }

  const rodPoints: { x: number; y: number }[] = [];
  if (Neb > 0) {
    rodPoints.push({ x: startX, y: startY });
    rodPoints.push({ x: startX + gridW, y: startY });
    rodPoints.push({ x: startX + gridW, y: startY + gridH });
    rodPoints.push({ x: startX, y: startY + gridH });

    const remaining = Math.max(0, Neb - 4);
    if (remaining > 0) {
      const perSide = Math.ceil(remaining / 4);
      for (let s = 1; s <= perSide && rodPoints.length < Neb; s++) {
        const frac = s / (perSide + 1);
        rodPoints.push({ x: startX + gridW * frac, y: startY });
        rodPoints.push({ x: startX + gridW, y: startY + gridH * frac });
        rodPoints.push({ x: startX + gridW * (1 - frac), y: startY + gridH });
        rodPoints.push({ x: startX, y: startY + gridH * (1 - frac) });
      }
    }
  }

  return (
    <div className="bg-card border border-border rounded-2xl p-4 relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-blue-400" />
          <h3 className="text-[12px] font-bold text-foreground uppercase tracking-wider">
            2D Switchyard Earthmat Layout ({L}m × {B}m, D = {D}m{results.step4.isIrregularArea ? `, A_eff = ${results.step4.A_area} m²` : ""})
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-0.5 bg-blue-400 inline-block" /> Grid Lc ({results.step4.Lc.toFixed(0)} m)
          </span>
          <span className="flex items-center gap-1">
            <span className={`w-2 h-2 rounded-full inline-block ${Leb > 0 ? "bg-emerald-400" : "bg-red-400"}`} />
            Rods ({Neb} × {Leb} m)
          </span>
        </div>
      </div>

      <div className="w-full flex justify-center items-center py-2 bg-accent/10 rounded-xl border border-border/50">
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full max-w-[520px] h-auto select-none">
          <defs>
            <linearGradient id="gridFill" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.10" />
            </linearGradient>
          </defs>

          <rect x={startX} y={startY} width={gridW} height={gridH} fill="url(#gridFill)" stroke="#3b82f6" strokeWidth="2" rx="4" />

          {xLines.map((x, i) => (
            <line
              key={`x-${i}`}
              x1={x}
              y1={startY}
              x2={x}
              y2={startY + gridH}
              stroke="#60a5fa"
              strokeWidth={i === 0 || i === xLines.length - 1 ? "1.5" : "0.7"}
              strokeOpacity={i === 0 || i === xLines.length - 1 ? 0.9 : 0.55}
            />
          ))}

          {yLines.map((y, j) => (
            <line
              key={`y-${j}`}
              x1={startX}
              y1={y}
              x2={startX + gridW}
              y2={y}
              stroke="#60a5fa"
              strokeWidth={j === 0 || j === yLines.length - 1 ? "1.5" : "0.7"}
              strokeOpacity={j === 0 || j === yLines.length - 1 ? 0.9 : 0.55}
            />
          ))}

          {rodPoints.slice(0, Neb).map((pt, k) => (
            <circle
              key={`rod-${k}`}
              cx={pt.x}
              cy={pt.y}
              r="3.8"
              fill={Leb > 0 ? "#10b981" : "#ef4444"}
              stroke="#ffffff"
              strokeWidth="1"
            />
          ))}

          <text x={startX + gridW / 2} y={startY - 12} textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="monospace">
            Lx = {L} m ({nA} lines @ {D} m)
          </text>
          <text
            x={startX - 14}
            y={startY + gridH / 2}
            textAnchor="middle"
            fill="#94a3b8"
            fontSize="11"
            fontFamily="monospace"
            transform={`rotate(-90 ${startX - 14} ${startY + gridH / 2})`}
          >
            Ly = {B} m ({nB} lines)
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-3 pt-3 border-t border-border text-[11px] font-mono text-muted-foreground">
        <div>Total (LT): <span className="text-foreground font-semibold">{results.step4.LT.toFixed(0)} m</span></div>
        <div>Grid (Lc): <span className="text-foreground font-semibold">{results.step4.Lc.toFixed(0)} m</span></div>
        <div>Rods (LR): <span className="text-foreground font-semibold">{results.step4.LR.toFixed(0)} m</span></div>
        <div>Perimeter: <span className="text-foreground font-semibold">{results.step4.Lp.toFixed(1)} m</span></div>
        <div>Diag (Dm): <span className="text-foreground font-semibold">{results.step4.Dm.toFixed(1)} m</span></div>
      </div>
    </div>
  );
}

// ─── Center Canvas Main Module ───
export function EarthmatCanvas({
  inputs,
  projectName,
  faultLinkStatus,
  staleFaultDismissed,
  onLinkFromFault,
  onUnlinkFault,
  onResyncFault,
  onDismissStaleFault,
  onUpdate,
  onApplyOptimization
}: {
  inputs: EarthmatInput;
  projectName?: string;
  faultLinkStatus?: EarthmatFaultLinkStatus;
  staleFaultDismissed?: boolean;
  onLinkFromFault?: () => void;
  onUnlinkFault?: () => void;
  onResyncFault?: () => void;
  onDismissStaleFault?: () => void;
  onUpdate?: (partial: Partial<EarthmatInput>) => void;
  onApplyOptimization?: (partial: Partial<EarthmatInput>) => void;
}) {
  const [activeTab, setActiveTab] = useState<"overview" | "steps" | "materials" | "trace">("overview");
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const weightKg: 50 | 70 = inputs.bodyWeight === 50 ? 50 : 70;
  const applyChange = onUpdate ?? onApplyOptimization;

  const results = useMemo(() => calculateEarthmat(inputs), [inputs]);
  const verdict = results.verdict;
  const activeDb = inputs.standardMode === "ieee80_2000" ? IEEE80_MATERIAL_DB : MATERIAL_DB;

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const { downloadEarthmatExcel } = await import("@/lib/export/earthmatExcelExport");
      await downloadEarthmatExcel(results, { projectName, faultLinkStatus });
    } catch (err) {
      console.error("Failed to export Earthmat Excel workbook:", err);
      alert("Failed to generate Excel workbook (.xlsx). Please check console details.");
    } finally {
      setIsExportingExcel(false);
    }
  };

  const isTouchSafe = weightKg === 70 ? verdict.touchSafe70 : verdict.touchSafe50;
  const isStepSafe = weightKg === 70 ? verdict.stepSafe70 : verdict.stepSafe50;
  const touchLimit = weightKg === 70 ? results.step3.Etouch70 : results.step3.Etouch50;
  const stepLimit = weightKg === 70 ? results.step3.Estep70 : results.step3.Estep50;
  const touchMargin = touchLimit - results.step8.Em;
  const stepMargin = stepLimit - results.step8.Es;

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto pb-24">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-card border border-border rounded-2xl p-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-2">
              <Compass className="w-5 h-5 text-blue-500" />
              Switchyard Earthmat &amp; Earthing Design
            </h1>
            <VerificationBadge tag={results.worstCaseVerification} />
            <span
              title="Phase 4 uses IEEE Std 80-2000 exact Eq. 79 decrement exp(-2*tf/tau) and exact Table-1 conductor properties when IEEE 80-2000 mode is active."
              className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/12 border border-blue-500/30 text-blue-400 cursor-help"
            >
              {results.step2.materialTableUsed === "IEEE80_2000"
                ? "Corrected from IEEE 80-2000 Eq. 79 / Table-1"
                : "Legacy Compatibility Mode"}
            </span>
          </div>
          <p className="text-[12.5px] text-muted-foreground">
            {inputs.Vs} kV Substation · ρ = {inputs.rho} Ω·m · ρs = {inputs.rho_s} Ω·m · Mode:{" "}
            <strong className="text-foreground">{inputs.reproductionMode ? "PDF Reproduction" : "Rigorous Physics"}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
          <div className="flex items-center gap-2 bg-accent/30 border border-border p-1 rounded-xl">
            <span className="text-[11px] text-muted-foreground font-semibold px-2">Weight:</span>
            {([50, 70] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => applyChange && applyChange({ bodyWeight: w })}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                  weightKg === w ? "bg-blue-500 text-white" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {w} kg ({w === 50 ? "0.116" : "0.157"})
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleExportExcel()}
            disabled={isExportingExcel}
            title="Download editable live-formula .xlsx workbook (protected formulas, unlocked blue inputs)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/40 text-emerald-400 text-[11.5px] font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{isExportingExcel ? "Exporting..." : "Export Excel (.xlsx)"}</span>
          </button>
        </div>
      </div>

      {/* Upstream Fault Stale Warning Banner */}
      {faultLinkStatus?.isStale && faultLinkStatus.staleMessage && !staleFaultDismissed && onResyncFault && onDismissStaleFault && (
        <StaleWarning
          message={faultLinkStatus.staleMessage}
          actionLabel="Re-sync"
          onRecalculate={onResyncFault}
          onDismiss={onDismissStaleFault}
        />
      )}

      {/* Fault Analysis Auto-Link Status Bar (3I0 & SLG X/R only; Sf strictly manual) */}
      {(faultLinkStatus?.isLinked || faultLinkStatus?.latestValues) && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border text-[11.5px] ${
            faultLinkStatus.isStale
              ? "bg-amber-500/8 border-amber-500/30"
              : faultLinkStatus.isLinked
              ? "bg-teal-500/8 border-teal-500/30"
              : "bg-card border-border"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Link2 className={`w-3.5 h-3.5 ${faultLinkStatus.isLinked ? "text-teal-400" : "text-muted-foreground"}`} />
            {faultLinkStatus.isLinked ? (
              <>
                <span className="font-bold text-teal-400">Linked from Fault Analysis</span>
                <span className="text-muted-foreground font-mono">
                  3I0 = {(inputs.I_3I0 ?? inputs.IF).toFixed(3)} kA · SLG X/R = {(inputs.X_over_R ?? 15).toFixed(2)} · S_f = {inputs.Sf.toFixed(2)} (Manual)
                </span>
                {faultLinkStatus.voltageMismatchNote && (
                  <span className="text-amber-400 font-semibold">{faultLinkStatus.voltageMismatchNote}</span>
                )}
              </>
            ) : (
              <span className="text-muted-foreground font-mono">
                Fault Analysis available: 3I0 = {faultLinkStatus.latestValues!.i3I0_kA.toFixed(3)} kA · SLG X/R = {faultLinkStatus.latestValues!.xr_slg.toFixed(2)} (S_f stays manual)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {faultLinkStatus.isLinked ? (
              <>
                {faultLinkStatus.isStale && onResyncFault && (
                  <button
                    type="button"
                    onClick={onResyncFault}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-[11px] font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Re-sync
                  </button>
                )}
                {onUnlinkFault && (
                  <button
                    type="button"
                    onClick={onUnlinkFault}
                    className="px-2.5 py-1 rounded-lg bg-card hover:bg-accent border border-border text-foreground text-[11px] font-semibold cursor-pointer"
                  >
                    Unlink
                  </button>
                )}
              </>
            ) : (
              onLinkFromFault && (
                <button
                  type="button"
                  onClick={onLinkFromFault}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/35 text-teal-300 text-[11px] font-bold cursor-pointer"
                >
                  <Link2 className="w-3 h-3" />
                  Link 3I0 &amp; SLG X/R from Fault
                </button>
              )
            )}
          </div>
        </div>
      )}

      {/* Top Level KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPI
          label="Mesh Touch Potential (Em)"
          value={results.step8.Em.toFixed(1)}
          unit="V"
          status={isTouchSafe ? "pass" : "fail"}
          sublabel={`Limit Etouch${weightKg} = ${touchLimit.toFixed(1)} V`}
          margin={touchMargin >= 0 ? `+${touchMargin.toFixed(1)} V margin` : `${touchMargin.toFixed(1)} V (Exceeded!)`}
        />
        <KPI
          label="Step Potential (Es)"
          value={results.step8.Es.toFixed(1)}
          unit="V"
          status={isStepSafe ? "pass" : "fail"}
          sublabel={`Limit Estep${weightKg} = ${stepLimit.toFixed(1)} V`}
          margin={stepMargin >= 0 ? `+${stepMargin.toFixed(1)} V margin` : `${stepMargin.toFixed(1)} V (Exceeded!)`}
        />
        <KPI
          label="Grid Resistance (Rg)"
          value={results.step5.Rg.toFixed(3)}
          unit="Ω"
          status={results.step5.isBelowTarget ? "pass" : "warn"}
          sublabel={`GPR = ${results.step7.GPR.toFixed(0)} V (IG = ${(results.step6.IG / 1000).toFixed(2)} kA)`}
          margin={`Sverak theoretical: ${results.step5.Rg_theoretical.toFixed(3)} Ω`}
        />
        <KPI
          label="Conductor Thermal Sizing (Eff.)"
          value={results.step2.effectiveArea_mm2.toFixed(1)}
          unit="mm²"
          status={results.step2.isConductorSafe ? "pass" : "fail"}
          sublabel={
            (inputs.corrosionAllowancePct ?? 0) > 0
              ? `Req = ${results.step2.A_req_mm2.toFixed(1)} mm² · Gross ${results.step2.A_selected_mm2.toFixed(0)} (-${inputs.corrosionAllowancePct}%)`
              : `Req A = ${results.step2.A_req_mm2.toFixed(1)} mm² · Tm=${results.step2.effectiveTm_C}°C`
          }
          margin={
            results.step2.isConductorSafe
              ? "Thermally adequate"
              : `Short by ${(results.step2.A_req_mm2 - results.step2.effectiveArea_mm2).toFixed(1)} mm²!`
          }
        />
      </div>

      {/* Fatal Validation Errors Banner (P2 Non-Throwing Guard) */}
      {verdict.hasFatalErrors && (
        <div className="bg-red-500/15 border border-red-500/40 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-red-400 font-bold text-[13px]">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>FATAL Validation Guard — Results Cannot Be Certified ({verdict.summaryStatus})</span>
          </div>
          {verdict.fatalErrors.map((err, i) => (
            <div key={i} className="text-[11.5px] text-red-300 pl-6">
              • {err}
            </div>
          ))}
        </div>
      )}

      {/* Warnings Strip */}
      {verdict.warnings.length > 0 && (
        <div className="bg-amber-500/8 border border-amber-500/25 rounded-xl p-3.5 space-y-1">
          {verdict.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 text-[11.5px] text-amber-300/90">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Auto-Optimization Banner */}
      {!verdict.overallSafe && results.recommendations && results.recommendations.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-red-400 font-bold text-[14px]">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>
                {!verdict.conductorSafe && isTouchSafe && isStepSafe
                  ? "Thermal Sizing Failed: Effective Conductor Area Below Required Minimum!"
                  : !verdict.conductorSafe
                  ? "Multiple Failures: Thermal Conductor Sizing & Mesh/Step Potential Exceeded!"
                  : "Safety Check Failed: Attainable Mesh/Step Potential Exceeds Tolerable Limit!"}
              </span>
            </div>
            <span className="text-[11px] font-mono font-bold bg-red-500/20 text-red-300 px-2.5 py-1 rounded-md">
              Design Iteration Required
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            {results.recommendations.map((rec, i) => (
              <div
                key={i}
                className="bg-card/80 border border-border hover:border-blue-500/40 rounded-xl p-3.5 flex flex-col justify-between space-y-3 transition-colors"
              >
                <div>
                  <div className="text-[11px] font-bold text-foreground flex items-center justify-between mb-1">
                    <span>Option {i + 1}: {rec.type.replace(/_/g, " ")}</span>
                    <span className="text-[10px] text-emerald-400 font-mono">
                      {rec.type === "INCREASE_CONDUCTOR" && rec.result.effectiveArea_mm2 !== undefined
                        ? `Eff ${rec.result.effectiveArea_mm2.toFixed(0)} mm²`
                        : `Em ≈ ${rec.result.Em.toFixed(0)} V`}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{rec.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onApplyOptimization && onApplyOptimization(rec.parameters)}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Apply Mitigation</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs Bar */}
      <div className="flex border-b border-border space-x-5 text-[13px] font-medium overflow-x-auto no-scrollbar">
        {(
          [
            { id: "overview", label: "Layout & Rod Comparison", icon: Compass },
            { id: "steps", label: "IEEE 80 Step Breakdown", icon: Activity },
            { id: "materials", label: "Standard Reference Tables", icon: Layers },
            { id: "trace", label: "Equation Verification Trace", icon: FileText },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`pb-3 font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === t.id ? "border-b-2 border-blue-500 text-blue-400" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview Visualizer & With/Without Rod Side-by-Side Comparison */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <Earthmat2DVisualizer inputs={inputs} results={results} />

          {/* With Rods vs Without Rods Matrix (Workbook p. 10 & p. 15) */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-[12px] font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <GitCompareArrows className="w-4 h-4 text-teal-400" />
                Grid Performance Comparison: Without Rods vs With Rods (50 kg &amp; 70 kg)
              </h3>
              <span className="text-[10.5px] font-mono text-muted-foreground">
                50 kg Etouch = {results.step3.Etouch50.toFixed(1)} V · 70 kg Etouch = {results.step3.Etouch70.toFixed(1)} V
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="bg-accent/40 text-muted-foreground text-[10px] uppercase tracking-wider">
                  <tr>
                    <th className="text-left p-3">Configuration</th>
                    <th className="text-right p-3">LT (m)</th>
                    <th className="text-right p-3">Rg (Ω)</th>
                    <th className="text-right p-3">Kii</th>
                    <th className="text-right p-3">Km</th>
                    <th className="text-right p-3">Em (V)</th>
                    <th className="text-right p-3">Es (V)</th>
                    <th className="text-center p-3">50 kg Verdict</th>
                    <th className="text-center p-3">70 kg Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  {[results.rodComparison.withoutRods, results.rodComparison.withRods].map((row, idx) => (
                    <tr key={idx}>
                      <td className="p-3 font-sans font-semibold text-foreground">{row.label}</td>
                      <td className="p-3 text-right">{row.LT_m.toFixed(0)}</td>
                      <td className="p-3 text-right">{row.Rg_ohm.toFixed(3)}</td>
                      <td className="p-3 text-right">{row.Kii.toFixed(3)}</td>
                      <td className="p-3 text-right">{row.Km.toFixed(4)}</td>
                      <td className="p-3 text-right font-bold">{row.Em_V.toFixed(2)}</td>
                      <td className="p-3 text-right">{row.Es_V.toFixed(2)}</td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${row.touchSafe50 && row.stepSafe50 ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
                          {row.touchSafe50 && row.stepSafe50 ? "PASS" : "MODIFY"}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${row.touchSafe70 && row.stepSafe70 ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
                          {row.touchSafe70 && row.stepSafe70 ? "PASS" : "MODIFY"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-card border border-border rounded-xl p-4 space-y-2.5">
              <h3 className="text-[13px] font-bold text-foreground flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                GPR &amp; Fault Current Breakdown
              </h3>
              <div className="space-y-1.5 text-[12px] font-mono">
                <div className="flex justify-between py-1 border-b border-border/60">
                  <span className="text-muted-foreground">Ground Potential Rise (GPR):</span>
                  <span className="text-foreground font-bold">{results.step7.GPR.toFixed(2)} V</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/60">
                  <span className="text-muted-foreground">GPR vs Etouch{weightKg} Screening:</span>
                  <span className={`font-bold ${(weightKg === 50 ? results.step7.isGprBelowEtouch50 : results.step7.isGprBelowEtouch70) ? "text-emerald-400" : "text-amber-400"}`}>
                    {(weightKg === 50 ? results.step7.isGprBelowEtouch50 : results.step7.isGprBelowEtouch70)
                      ? "SAFE (GPR < Etouch)"
                      : "CAUTION: Check Transferred Potentials"}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/60">
                  <span className="text-muted-foreground">Base Fault Current (3I0):</span>
                  <span className="text-foreground">{results.step6.baseCurrentUsed_A.toFixed(1)} A</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/60">
                  <span className="text-muted-foreground">Symmetrical Grid Current (Ig):</span>
                  <span className="text-foreground">{results.step6.Ig.toFixed(1)} A</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/60">
                  <span className="text-muted-foreground">Maximum Grid Current (IG):</span>
                  <span className="text-foreground font-bold">{results.step6.IG.toFixed(1)} A</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Decrement Factor (Df):</span>
                  <span className="text-foreground">{results.step6.Df.toFixed(4)} ({results.step6.dfFormulaUsed})</span>
                </div>
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-4 space-y-2.5">
              <h3 className="text-[13px] font-bold text-foreground flex items-center gap-2">
                <Zap className="w-4 h-4 text-blue-400" />
                Geometric &amp; Mesh Weighting Factors
              </h3>
              <div className="space-y-1.5 text-[12px] font-mono">
                <div className="flex justify-between py-1 border-b border-border/60">
                  <span className="text-muted-foreground">Sub-factors (na / nb / nc / nd):</span>
                  <span className="text-foreground">
                    {results.step8.na.toFixed(2)} / {results.step8.nb.toFixed(2)} / {results.step8.nc.toFixed(3)} / {results.step8.nd.toFixed(3)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/60">
                  <span className="text-muted-foreground">Composite Geometry Factor (n):</span>
                  <span className="text-foreground font-bold">{results.step8.n.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/60">
                  <span className="text-muted-foreground">Irregularity / Depth (Ki / Kh / Kii):</span>
                  <span className="text-foreground">{results.step8.Ki.toFixed(3)} / {results.step8.Kh.toFixed(3)} / {results.step8.Kii.toFixed(3)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/60">
                  <span className="text-muted-foreground">Mesh &amp; Step Factors (Km / Ks):</span>
                  <span className="text-foreground font-bold">{results.step8.Km.toFixed(4)} / {results.step8.Ks.toFixed(4)}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Effective Lengths (LM / LS):</span>
                  <span className="text-foreground">{results.step8.Lm.toFixed(2)} m / {results.step8.Ls.toFixed(2)} m</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Step-by-Step Breakdown */}
      {activeTab === "steps" && (
        <div className="space-y-4">
          {results.step1Fault && results.step1Fault.applicable && (
            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold text-[11px] font-mono">1</span>
                <h4 className="text-[13px] font-bold text-foreground">Sequence Fault Current &amp; Transformer Transfer</h4>
              </div>
              <ul className="space-y-1.5 pl-7 text-[12px] font-mono text-muted-foreground">
                <li className="list-disc">SLG Fault (3I0): I0 = {results.step1Fault.I0_lg_A.toFixed(2)} A, If = {results.step1Fault.If_lg_A.toFixed(2)} A (X/R = {results.step1Fault.XR_lg.toFixed(2)})</li>
                <li className="list-disc">DLG Fault (3I0): I0 = {results.step1Fault.I0_llg_A.toFixed(2)} A, If = {results.step1Fault.If_llg_A.toFixed(2)} A</li>
                {results.step1Fault.lvTransferApplicable && results.step1Fault.I0_lv_A !== null && (
                  <li className="list-disc">
                    LV Side Transferred Fault: R11 = {results.step1Fault.R11_ohm?.toFixed(3)} Ω, X11 = {results.step1Fault.X11_ohm?.toFixed(3)} Ω → I0 = {results.step1Fault.I0_lv_A.toFixed(2)} A, 3I0 = {results.step1Fault.If_lv_A?.toFixed(2)} A (X/R = {results.step1Fault.XR_lv?.toFixed(2)})
                  </li>
                )}
              </ul>
            </div>
          )}

          {[
            {
              num: 2,
              title: "Conductor Thermal Sizing & Value Engineering",
              details: [
                `Material: ${results.material.name} (${results.step2.materialTableUsed}) · K0 = ${results.step2.K0.toFixed(2)} °C, Effective Tm = ${results.step2.effectiveTm_C} °C (${results.step2.jointTypeUsed}), TCAP = ${results.step2.TCAP} J/(cm³·°C)`,
                `Required area: ${results.step2.Akcmil.toFixed(2)} kcmil (${results.step2.A_req_mm2.toFixed(2)} mm² / SI ${results.step2.A_req_mm2_si.toFixed(2)} mm²)`,
                `Selected area: ${results.step2.A_selected_mm2.toFixed(1)} mm² (Effective after corrosion: ${results.step2.effectiveArea_mm2.toFixed(1)} mm² → ${results.step2.isConductorSafe ? "SAFE" : "INADEQUATE"})`,
                ...(results.step2.valueEngineering
                  ? [`Value Engineering Check (Tm=${results.step2.valueEngineering.Tm_C}°C, Ta=${results.step2.valueEngineering.Ta_C}°C): Req = ${results.step2.valueEngineering.A_req_mm2.toFixed(2)} mm² (Ø ${results.step2.valueEngineering.d_calc_mm.toFixed(2)} mm vs selected ${results.step2.valueEngineering.d_selected_mm.toFixed(1)} mm)`]
                  : []),
              ],
            },
            {
              num: 3,
              title: "Surface Reflection Factor & Tolerable Potentials",
              details: [
                `Reflection K = ${results.step3.reflectionK.toFixed(3)}, Derating Cs = ${results.step3.Cs.toFixed(4)} (Hs = ${inputs.Hs} m, ρ = ${inputs.rho} Ω·m, ρs = ${inputs.rho_s} Ω·m)`,
                `50 kg criteria: Etouch50 = ${results.step3.Etouch50.toFixed(2)} V, Estep50 = ${results.step3.Estep50.toFixed(2)} V`,
                `70 kg criteria: Etouch70 = ${results.step3.Etouch70.toFixed(2)} V, Estep70 = ${results.step3.Estep70.toFixed(2)} V`,
              ],
            },
            {
              num: 5,
              title: "Grid Geometry, Resistance (Rg) & Maximum Grid Current (IG)",
              details: [
                `Span: Lx = ${inputs.L} m × Ly = ${inputs.B} m (Enclosed Area A = ${results.step4.A_area} m²${results.step4.isIrregularArea ? ", Irregular/L-Grid" : ""})`,
                `Conductors: Lc = ${results.step4.Lc} m + Rods LR = ${results.step4.LR} m → LT = ${results.step4.LT} m`,
                `Sverak Grid Resistance Rg = ${results.step5.Rg.toFixed(3)} Ω (Theoretical ${results.step5.Rg_theoretical.toFixed(3)} Ω)`,
                `Grid Current IG = ${results.step6.IG.toFixed(1)} A · GPR = ${results.step7.GPR.toFixed(2)} V`,
              ],
            },
            {
              num: 8,
              title: "Mesh (Em) & Step (Es) Voltages Verification",
              details: [
                `Geometry: na=${results.step8.na.toFixed(2)}, nb=${results.step8.nb.toFixed(2)}, nc=${results.step8.nc.toFixed(3)}, nd=${results.step8.nd.toFixed(3)} → n = ${results.step8.n.toFixed(2)}, Ki = ${results.step8.Ki.toFixed(3)}`,
                `Mesh Em = ${results.step8.Em.toFixed(2)} V (No Rods: ${results.rodComparison.withoutRods.Em_V.toFixed(2)} V · With Rods: ${results.rodComparison.withRods.Em_V.toFixed(2)} V)`,
                `Step Es = ${results.step8.Es.toFixed(2)} V (Ls = ${results.step8.Ls.toFixed(2)} m)`,
              ],
            },
          ].map((s) => (
            <div key={s.num} className="bg-card border border-border rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold text-[11px] font-mono">
                  {s.num}
                </span>
                <h4 className="text-[13px] font-bold text-foreground">{s.title}</h4>
              </div>
              <ul className="space-y-1.5 pl-7 text-[12px] font-mono text-muted-foreground">
                {s.details.map((d, idx) => (
                  <li key={idx} className="list-disc">{d}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Reference Tables (Conductor Materials, Surface Rock, Decrement Df) */}
      {activeTab === "materials" && (
        <div className="space-y-5">
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-[13px] font-bold text-foreground">
                  Conductor Materials ({results.step2.materialTableUsed === "IEEE80_2000" ? "IEEE Std 80-2000 Standard Values" : "Legacy Compatibility Values"})
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">All 13 IEEE 80 conductor constants including Kf</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] text-left">
                <thead className="bg-accent/30 text-muted-foreground uppercase text-[10px] font-bold">
                  <tr>
                    <th className="p-3">Material</th>
                    <th className="p-3 text-right">Cond (%)</th>
                    <th className="p-3 text-right">αr (1/°C)</th>
                    <th className="p-3 text-right">ρr (µΩ·cm)</th>
                    <th className="p-3 text-right">Tm (°C)</th>
                    <th className="p-3 text-right">K0 (°C)</th>
                    <th className="p-3 text-right">TCAP</th>
                    <th className="p-3 text-right">Kf</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  {Object.entries(activeDb).map(([key, mat]) => {
                    const isSelected = key === inputs.materialKey;
                    return (
                      <tr key={key} className={isSelected ? "bg-blue-500/10 text-foreground font-bold" : "text-muted-foreground hover:bg-accent/20"}>
                        <td className="p-3 flex items-center gap-1.5 font-sans">
                          {isSelected && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                          <span>{mat.name}</span>
                        </td>
                        <td className="p-3 text-right">{mat.conductivityPct?.toFixed(1) ?? "—"}</td>
                        <td className="p-3 text-right">{mat.alpha_r}</td>
                        <td className="p-3 text-right">{mat.rho_r}</td>
                        <td className="p-3 text-right">{mat.Tm}</td>
                        <td className="p-3 text-right">{mat.K0}</td>
                        <td className="p-3 text-right">{mat.TCAP}</td>
                        <td className="p-3 text-right">{mat.Kf?.toFixed(2) ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="p-3.5 border-b border-border">
                <h3 className="text-[12.5px] font-bold text-foreground">Substation Surface Layer Resistivities (Dry &amp; Wet)</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead className="bg-accent/30 text-muted-foreground uppercase text-[10px]">
                    <tr>
                      <th className="p-2.5 text-left">Surface Material</th>
                      <th className="p-2.5 text-right">Wet Design</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono">
                    {Object.values(SURFACE_MATERIAL_DB).filter((s) => s.key !== "CUSTOM").map((s) => (
                      <tr key={s.key} className={inputs.surfaceMaterialKey === s.key ? "bg-teal-500/10 text-teal-300 font-bold" : "text-muted-foreground"}>
                        <td className="p-2.5 font-sans">{s.label}</td>
                        <td className="p-2.5 text-right">{s.wetDesign_ohm_m} Ω·m</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="p-3.5 border-b border-border">
                <h3 className="text-[12.5px] font-bold text-foreground">Typical Fault Duration &amp; Decrement Factor Df (60 Hz)</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] font-mono">
                  <thead className="bg-accent/30 text-muted-foreground uppercase text-[10px]">
                    <tr>
                      <th className="p-2.5 text-right">tf (s)</th>
                      <th className="p-2.5 text-right">Cycles</th>
                      <th className="p-2.5 text-right">X/R=10</th>
                      <th className="p-2.5 text-right">X/R=20</th>
                      <th className="p-2.5 text-right">X/R=30</th>
                      <th className="p-2.5 text-right">X/R=40</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-muted-foreground">
                    {IEEE80_TABLE10_DF.map((row) => (
                      <tr key={row.tf_s}>
                        <td className="p-2.5 text-right text-foreground">{row.tf_s}</td>
                        <td className="p-2.5 text-right">{row.cycles60Hz}</td>
                        <td className="p-2.5 text-right">{row.xr10.toFixed(3)}</td>
                        <td className="p-2.5 text-right">{row.xr20.toFixed(3)}</td>
                        <td className="p-2.5 text-right">{row.xr30.toFixed(3)}</td>
                        <td className="p-2.5 text-right">{row.xr40.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Clause Verification Trace */}
      {activeTab === "trace" && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Full IEEE Std 80-2000 Clause &amp; Verification Trace
            </span>
            <VerificationBadge tag={results.worstCaseVerification} />
          </div>
          <div className="divide-y divide-border">
            {results.traceRows.map((row) => (
              <div key={row.key} className="px-4 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-foreground flex items-center gap-2 flex-wrap">
                    <span>{row.name}</span>
                    <span className="text-[11px] font-mono text-muted-foreground">({row.symbol})</span>
                  </div>
                  <div className="text-[10.5px] text-muted-foreground mt-0.5 font-mono truncate">
                    {formatClauseDisplay(row.clauseRef)}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[12.5px] font-bold font-mono text-foreground">
                    {row.applicable && row.value !== null ? `${row.value} ${row.unit}` : "N/A"}
                  </span>
                  <VerificationBadge tag={row.verification} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Right Inspector Panel ───
export function EarthmatInspector({
  inputs,
  faultLinkStatus,
  onLinkFromFault,
  onUnlinkFault,
  onUpdate
}: {
  inputs: EarthmatInput;
  faultLinkStatus?: EarthmatFaultLinkStatus;
  onLinkFromFault?: () => void;
  onUnlinkFault?: () => void;
  onUpdate: (partial: Partial<EarthmatInput>) => void;
}) {
  const activeDb = inputs.standardMode === "ieee80_2000" ? IEEE80_MATERIAL_DB : MATERIAL_DB;
  const currentMode: "physics" | "reproduction" = inputs.reproductionMode ? "reproduction" : "physics";
  const faultMode = inputs.faultSource?.faultMode ?? "manual";
  const isSequenceLinked = faultMode !== "manual" && Boolean(inputs.faultSource?.applyCalculatedToGrid);
  const isUpstreamFaultLinked = Boolean(faultLinkStatus?.isLinked);
  const seqPreview = useMemo(
    () => (isSequenceLinked ? calculateEarthmat(inputs) : null),
    [inputs, isSequenceLinked]
  );

  const applyPreset = (id: EarthmatPresetId) => {
    if (isUpstreamFaultLinked) onUnlinkFault?.();
    onUpdate(getEarthmatPreset(id, currentMode));
  };

  const setSolverMode = (mode: "physics" | "reproduction") => {
    const isRepro = mode === "reproduction";
    const isExcelBench =
      Math.abs(inputs.L - 111.85) < 0.1 && Math.abs(inputs.B - 82.5) < 0.1;
    if (isExcelBench) {
      onUpdate(getEarthmatPreset(inputs.bodyWeight === 50 ? "ieee80_excel_50kg" : "ieee80_excel_70kg", mode));
      return;
    }
    onUpdate({
      standardMode: "ieee80_2000",
      reproductionMode: isRepro,
      overrideRg: undefined,
      overrideKm: undefined,
      overrideKmWithRods: undefined,
      overrideKmWithoutRods: undefined,
    });
  };

  const updateFaultSource = (partial: Partial<NonNullable<EarthmatInput["faultSource"]>>) => {
    const current = inputs.faultSource ?? {
      faultMode: "manual" as EarthmatFaultMode,
      lineToLineVoltage_V: inputs.Vs * 1000,
      Rf_ohm: 0,
      R1_ohm: 4.0,
      R2_ohm: 4.0,
      R0_ohm: 10.0,
      X1_ohm: 10.0,
      X2_ohm: 10.0,
      X0_ohm: 40.0,
      enableLvSideTransfer: false,
      hvSideVoltage_V: inputs.Vs * 1000,
      lvSideVoltage_V: 3450,
      RT_ohm: 0.034,
      XT_ohm: 1.014,
      applyCalculatedToGrid: false,
    };
    onUpdate({ faultSource: { ...current, ...partial } });
  };

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-border shrink-0 flex items-center justify-between">
        <div>
          <h3 className="text-[13px] font-bold text-foreground flex items-center gap-1.5">
            <Settings2 className="w-4 h-4 text-blue-400" />
            Earthmat Parameters
          </h3>
          <p className="text-[10px] text-muted-foreground/80 mt-0.5">IEEE Std 80-2000 · CBIP 223</p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (isUpstreamFaultLinked) onUnlinkFault?.();
            onUpdate(getDefaultEarthmatInputs());
          }}
          title="Reset to 33 kV Substation Default (IEEE 80-2000)"
          className="p-1.5 hover:bg-accent rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* Presets & Solver Audit Mode */}
        <Section title="Benchmark Presets & Mode" accent="purple">
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Substation Preset
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "33kv_substation", label: "33 kV" },
                  { id: "132kv_substation", label: "132 kV" },
                  { id: "220kv_substation", label: "220 kV" },
                  { id: "400kv_substation", label: "400 kV" },
                  { id: "ieee80_excel_50kg", label: "Excel 50kg" },
                  { id: "ieee80_excel_70kg", label: "Excel 70kg" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className="px-2 py-1.5 rounded-lg text-[10px] font-bold border border-border bg-card hover:bg-accent hover:border-blue-500/40 text-foreground transition-colors cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Solver Audit Mode
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  {
                    id: "physics" as const,
                    label: "Rigorous Physics",
                    align: "left-0",
                    heading: "Strict IEEE Std 80-2000 Mode",
                    body: "Uses corrected Eq. 79 decrement exp(-2*tf/tau), exact Table-1 conductor constants (CCS 40/30/20, Al grades), and full complex symmetrical-component DLG current.",
                  },
                  {
                    id: "reproduction" as const,
                    label: "PDF Reproduction",
                    align: "right-0",
                    heading: "Excel Workbook Verification",
                    body: "Reproduces the 19-page IEEE 80 Excel workbook outputs (50 kg pp. 8–10 & 70 kg pp. 12–19: Em 1021.50 V / 631.08 V, Rg 0.52 ohm) with explicit APPROXIMATE tags.",
                  },
                ]
              ).map((m) => (
                <div key={m.id} className="relative group">
                  <button
                    type="button"
                    onClick={() => setSolverMode(m.id)}
                    title={`${m.heading}: ${m.body}`}
                    className={`w-full py-1.5 px-2.5 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                      currentMode === m.id
                        ? "bg-blue-500/15 border-blue-500/50 text-blue-400"
                        : "bg-card border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {m.label}
                  </button>
                  <div
                    role="tooltip"
                    className={`absolute ${m.align} top-full mt-1.5 w-60 p-2.5 rounded-xl bg-popover border border-border shadow-xl z-50 pointer-events-none opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-all duration-150`}
                  >
                    <div className="text-[11px] font-bold text-foreground mb-1">{m.heading}</div>
                    <div className="text-[10px] text-muted-foreground leading-relaxed">{m.body}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Section>

        {/* Section 1: System & Fault Current */}
        <Section title="System & Fault Current" accent="blue">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Fault Calculation Method
            </label>
            <select
              value={faultMode}
              onChange={(e) => updateFaultSource({ faultMode: e.target.value as EarthmatFaultMode })}
              className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
            >
              <option value="manual">Direct Input (IF / 3I0)</option>
              <option value="sequence_lg">Sequence Impedances (L-G Fault)</option>
              <option value="sequence_llg">Sequence Impedances (L-L-G Fault)</option>
            </select>
          </div>

          {faultMode !== "manual" && inputs.faultSource && (
            <div className="p-2.5 rounded-lg bg-accent/25 border border-border/60 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <InputField label="V_L-L" value={inputs.faultSource.lineToLineVoltage_V} unit="V"
                  onChange={(v) => updateFaultSource({ lineToLineVoltage_V: v })} step={1000} min={1000} />
                <InputField label="Fault Rf" value={inputs.faultSource.Rf_ohm} unit="Ω"
                  onChange={(v) => updateFaultSource({ Rf_ohm: v })} step={0.5} min={0} />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <InputField label="R1" value={inputs.faultSource.R1_ohm} unit="Ω"
                  onChange={(v) => updateFaultSource({ R1_ohm: v })} step={0.5} min={0} />
                <InputField label="R2" value={inputs.faultSource.R2_ohm} unit="Ω"
                  onChange={(v) => updateFaultSource({ R2_ohm: v })} step={0.5} min={0} />
                <InputField label="R0" value={inputs.faultSource.R0_ohm} unit="Ω"
                  onChange={(v) => updateFaultSource({ R0_ohm: v })} step={1} min={0} />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <InputField label="X1" value={inputs.faultSource.X1_ohm} unit="Ω"
                  onChange={(v) => updateFaultSource({ X1_ohm: v })} step={1} min={0} />
                <InputField label="X2" value={inputs.faultSource.X2_ohm} unit="Ω"
                  onChange={(v) => updateFaultSource({ X2_ohm: v })} step={1} min={0} />
                <InputField label="X0" value={inputs.faultSource.X0_ohm} unit="Ω"
                  onChange={(v) => updateFaultSource({ X0_ohm: v })} step={2} min={0} />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[10.5px] text-muted-foreground font-semibold">Auto-Feed to Grid Sizing</span>
                <button
                  type="button"
                  onClick={() => updateFaultSource({ applyCalculatedToGrid: !inputs.faultSource?.applyCalculatedToGrid })}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                    inputs.faultSource.applyCalculatedToGrid
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                      : "bg-card border-border text-muted-foreground"
                  }`}
                >
                  {inputs.faultSource.applyCalculatedToGrid ? "LINKED" : "INFO ONLY"}
                </button>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-border/40">
                <span className="text-[10.5px] text-muted-foreground font-semibold">Delta-Wye TX Transfer (HV→LV)</span>
                <button
                  type="button"
                  onClick={() => updateFaultSource({ enableLvSideTransfer: !inputs.faultSource?.enableLvSideTransfer })}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                    inputs.faultSource.enableLvSideTransfer
                      ? "bg-blue-500/15 border-blue-500/40 text-blue-400"
                      : "bg-card border-border text-muted-foreground"
                  }`}
                >
                  {inputs.faultSource.enableLvSideTransfer ? "ENABLED" : "OFF"}
                </button>
              </div>

              {inputs.faultSource.enableLvSideTransfer && (
                <div className="space-y-1.5 pt-1">
                  <div className="grid grid-cols-2 gap-1.5">
                    <InputField label="HV Side V (Source)" value={inputs.faultSource.hvSideVoltage_V ?? inputs.faultSource.txSecondaryVoltage_V ?? inputs.Vs * 1000} unit="V"
                      onChange={(v) => updateFaultSource({ hvSideVoltage_V: v })} step={1000} min={1000} />
                    <InputField label="LV Side V (Transferred)" value={inputs.faultSource.lvSideVoltage_V ?? inputs.faultSource.txPrimaryVoltage_V ?? 3450} unit="V"
                      onChange={(v) => updateFaultSource({ lvSideVoltage_V: v })} step={100} min={200} />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <InputField label="TX R_T" value={inputs.faultSource.RT_ohm ?? 0.034} unit="Ω"
                      onChange={(v) => updateFaultSource({ RT_ohm: v })} step={0.005} min={0} />
                    <InputField label="TX X_T" value={inputs.faultSource.XT_ohm ?? 1.014} unit="Ω"
                      onChange={(v) => updateFaultSource({ XT_ohm: v })} step={0.05} min={0.001} />
                  </div>
                </div>
              )}
            </div>
          )}

          {!isUpstreamFaultLinked && (
            <button
              type="button"
              onClick={onLinkFromFault}
              disabled={!faultLinkStatus?.latestValues || !onLinkFromFault}
              title={
                faultLinkStatus?.latestValues
                  ? `Import SLG 3I0 = ${faultLinkStatus.latestValues.i3I0_kA.toFixed(3)} kA and SLG X/R = ${faultLinkStatus.latestValues.xr_slg.toFixed(2)} (Sf remains manual)`
                  : "Run Fault Analysis first to link 3I0 and SLG X/R"
              }
              className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[10.5px] font-bold border border-teal-500/35 bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Link2 className="w-3 h-3" />
              <span>
                {faultLinkStatus?.latestValues
                  ? `Link 3I0 (${faultLinkStatus.latestValues.i3I0_kA.toFixed(2)} kA) & X/R from Fault`
                  : "Run Fault Analysis to Link 3I0 & X/R"}
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <InputField label="System Voltage" value={inputs.Vs} unit="kV" onChange={(v) => onUpdate({ Vs: v })} step={11} min={1} />
            <InputField label="Ambient Temp (Ta)" value={inputs.Ta} unit="°C" onChange={(v) => onUpdate({ Ta: v })} step={5} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <InputField
              label="Sizing Fault (IF)"
              value={isSequenceLinked && seqPreview ? Number((seqPreview.step6.baseCurrentUsed_A / 1000).toFixed(3)) : inputs.IF}
              unit="kA"
              disabled={isSequenceLinked}
              badge={isSequenceLinked ? "Seq" : undefined}
              onChange={(v) => onUpdate({ IF: v, baseFaultCurrent_A: undefined })}
              step={0.5}
              min={0.1}
            />
            <InputField
              label="Grid Base 3I0"
              value={isSequenceLinked && seqPreview ? Number((seqPreview.step6.baseCurrentUsed_A / 1000).toFixed(3)) : (inputs.I_3I0 ?? inputs.IF)}
              unit="kA"
              disabled={isSequenceLinked || isUpstreamFaultLinked}
              badge={isSequenceLinked ? "Seq" : undefined}
              linkedSourceBadge={isUpstreamFaultLinked ? "Linked from Fault Analysis" : undefined}
              onUnlink={isUpstreamFaultLinked ? onUnlinkFault : undefined}
              onChange={(v) => onUpdate({ I_3I0: v, baseFaultCurrent_A: undefined })}
              step={0.5}
              min={0.1}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <InputField label="Sizing Time (tc)" value={inputs.tc} unit="s" onChange={(v) => onUpdate({ tc: v })} step={0.1} min={0.05} />
            <InputField label="Shock Time (ts)" value={inputs.ts} unit="s" onChange={(v) => onUpdate({ ts: v })} step={0.1} min={0.05} />
          </div>
        </Section>

        {/* Section 2: Switchyard & Surface Material */}
        <Section title="Switchyard, Irregular Grid & Soil" accent="teal">
          <div className="grid grid-cols-2 gap-2">
            <InputField label="Length Lx (L)" value={inputs.L} unit="m" onChange={(v) => onUpdate({ L: v })} step={5} min={2} />
            <InputField label="Breadth Ly (B)" value={inputs.B} unit="m" onChange={(v) => onUpdate({ B: v })} step={5} min={2} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <InputField label="Override Area A" value={inputs.areaOverride_m2 ?? 0} unit="m²"
              tooltip="Enter non-zero actual enclosed area if L-shaped/cutout plot; 0 uses L × B"
              onChange={(v) => onUpdate({ areaOverride_m2: v > 0 ? v : undefined })} step={50} min={0} />
            <InputField label="Override Lc" value={inputs.LcOverride_m ?? 0} unit="m"
              tooltip="Enter non-zero horizontal buried length Lc if grid is partial/non-uniform; 0 auto-calculates"
              onChange={(v) => onUpdate({ LcOverride_m: v > 0 ? v : undefined })} step={50} min={0} />
          </div>
          <InputField label="Max Diagonal Dm Override" value={inputs.Dm_override_m ?? 0} unit="m"
            tooltip="Enter non-zero max distance Dm between grid corners for L-shaped plots; 0 uses sqrt(Lx² + Ly²)"
            onChange={(v) => onUpdate({ Dm_override_m: v > 0 ? v : undefined })} step={5} min={0} />

          <InputField label="Soil Resistivity (ρ)" value={inputs.rho} unit="Ω·m" onChange={(v) => onUpdate({ rho: v })} step={20} min={1} />

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Surface Material Preset
            </label>
            <select
              value={inputs.surfaceMaterialKey ?? "CUSTOM"}
              onChange={(e) => {
                const key = e.target.value;
                const spec = SURFACE_MATERIAL_DB[key];
                onUpdate({
                  surfaceMaterialKey: key,
                  rho_s: key !== "CUSTOM" && spec ? spec.wetDesign_ohm_m : inputs.rho_s,
                });
              }}
              className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
            >
              {Object.values(SURFACE_MATERIAL_DB).map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label} ({s.wetDesign_ohm_m} Ω·m)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <InputField label="Surface ρs (Wet)" value={inputs.rho_s} unit="Ω·m"
              onChange={(v) => onUpdate({ rho_s: v, surfaceMaterialKey: "CUSTOM" })} step={100} min={1} />
            <InputField label="Layer Depth (Hs)" value={inputs.Hs} unit="m"
              onChange={(v) => onUpdate({ Hs: v })} step={0.02} min={0} />
          </div>
        </Section>

        {/* Section 3: Conductor & Material */}
        <Section title="Conductor & Grid Spacing" accent="amber">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Conductor Material (IEEE 80)
            </label>
            <select
              value={inputs.materialKey}
              onChange={(e) => onUpdate({ materialKey: e.target.value as keyof typeof MATERIAL_DB })}
              className="w-full bg-card border border-border rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-foreground"
            >
              {Object.entries(activeDb).map(([k, m]) => (
                <option key={k} value={k}>{m.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-1">
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Joint Type Limit (Tm Cap)
              </label>
              {(inputs.jointType ?? "material_default") !== "material_default" && (
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300">
                  Unverified
                </span>
              )}
            </div>
            <select
              value={inputs.jointType ?? "material_default"}
              onChange={(e) => onUpdate({ jointType: e.target.value as EarthmatJointType })}
              className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
            >
              {(Object.keys(JOINT_TYPE_LIMITS_C) as EarthmatJointType[]).map((jt) => (
                <option key={jt} value={jt}>{JOINT_TYPE_LIMITS_C[jt].label}</option>
              ))}
            </select>
            {inputs.jointType === "custom" && (
              <InputField
                label="Custom Joint Tm"
                value={inputs.customJointTm_C ?? 250}
                unit="°C"
                onChange={(v) => onUpdate({ customJointTm_C: v })}
                step={25}
                min={60}
                max={1510}
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdate({ conductorShape: "flat" })}
              className={`py-1.5 px-3 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                inputs.conductorShape === "flat" ? "bg-blue-500/20 border-blue-500/50 text-blue-400" : "bg-card border-border text-muted-foreground"
              }`}
            >
              Flat Strip
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ conductorShape: "round" })}
              className={`py-1.5 px-3 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                inputs.conductorShape === "round" ? "bg-blue-500/20 border-blue-500/50 text-blue-400" : "bg-card border-border text-muted-foreground"
              }`}
            >
              Round Rod
            </button>
          </div>

          {inputs.conductorShape === "flat" ? (
            <div className="grid grid-cols-2 gap-2">
              <InputField label="Width" value={inputs.conductorWidth || 16} unit="mm" onChange={(v) => onUpdate({ conductorWidth: v })} step={1} min={1} />
              <InputField label="Thickness" value={inputs.conductorThickness || 4} unit="mm" onChange={(v) => onUpdate({ conductorThickness: v })} step={0.5} min={1} />
            </div>
          ) : (
            <InputField label="Diameter" value={inputs.conductorDiameter || 10} unit="mm" onChange={(v) => onUpdate({ conductorDiameter: v })} step={1} min={2} />
          )}

          <div className="grid grid-cols-2 gap-2">
            <InputField label="Burial Depth (h)" value={inputs.h} unit="m" onChange={(v) => onUpdate({ h: v })} step={0.05} min={0.1} />
            <InputField label="Mesh Spacing (D)" value={inputs.D} unit="m" onChange={(v) => onUpdate({ D: v })} step={0.5} min={0.5} />
          </div>
          <InputField label="Corrosion Allowance" value={inputs.corrosionAllowancePct ?? 0} unit="%"
            onChange={(v) => onUpdate({ corrosionAllowancePct: v })} step={5} min={0} max={50} />

          {/* Value Engineering Metric Thermal Override */}
          <div className="p-2.5 rounded-lg bg-accent/20 border border-border/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] text-muted-foreground font-semibold">Value Engineering SI Check</span>
              <button
                type="button"
                onClick={() =>
                  onUpdate({
                    valueEngineering: inputs.valueEngineering
                      ? { ...inputs.valueEngineering, enabled: !inputs.valueEngineering.enabled }
                      : {
                          enabled: true,
                          Tm_C: 620,
                          Ta_C: 50,
                          alpha_r: 0.00423,
                          rho_r: 15.0,
                          K0_C: 216,
                          TCAP: 3.75,
                          selectedDiameter_m: (inputs.conductorDiameter || 40) / 1000,
                        },
                  })
                }
                className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                  inputs.valueEngineering?.enabled
                    ? "bg-blue-500/15 border-blue-500/40 text-blue-400"
                    : "bg-card border-border text-muted-foreground"
                }`}
              >
                {inputs.valueEngineering?.enabled ? "ENABLED" : "OFF"}
              </button>
            </div>
            {inputs.valueEngineering?.enabled && (
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <InputField
                  label="VE Tm"
                  value={inputs.valueEngineering.Tm_C}
                  unit="°C"
                  onChange={(v) => onUpdate({ valueEngineering: { ...inputs.valueEngineering!, Tm_C: v } })}
                  step={20}
                  min={100}
                />
                <InputField
                  label="VE Ta"
                  value={inputs.valueEngineering.Ta_C}
                  unit="°C"
                  onChange={(v) => onUpdate({ valueEngineering: { ...inputs.valueEngineering!, Ta_C: v } })}
                  step={5}
                  min={0}
                />
                <InputField
                  label="VE TCAP"
                  value={inputs.valueEngineering.TCAP}
                  unit="J/cm³"
                  onChange={(v) => onUpdate({ valueEngineering: { ...inputs.valueEngineering!, TCAP: v } })}
                  step={0.1}
                  min={0.5}
                />
                <InputField
                  label="VE Sel Ø"
                  value={Number((inputs.valueEngineering.selectedDiameter_m * 1000).toFixed(1))}
                  unit="mm"
                  onChange={(v) => onUpdate({ valueEngineering: { ...inputs.valueEngineering!, selectedDiameter_m: v / 1000 } })}
                  step={1}
                  min={4}
                />
              </div>
            )}
          </div>
        </Section>

        {/* Section 4: Earth Bore Rods, Growth (Cp) & Grid Current */}
        <Section
          key={isUpstreamFaultLinked ? "sec4-fault-linked" : "sec4-default"}
          title="Earth Rods, Growth (Cp) & Df"
          accent="purple"
          defaultOpen={isUpstreamFaultLinked}
        >
          <div className="grid grid-cols-2 gap-2">
            <InputField label="Rod Count (Neb)" value={inputs.Neb} unit="Nos" onChange={(v) => onUpdate({ Neb: v })} step={4} min={0} />
            <InputField label="Rod Length (Leb)" value={inputs.Leb} unit="m" onChange={(v) => onUpdate({ Leb: v })} step={0.5} min={0} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <InputField label="Split Factor (Sf)" value={inputs.Sf} unit="" onChange={(v) => onUpdate({ Sf: v })} step={0.05} min={0.05} max={1.0} />
            <InputField
              label="Growth Factor (Cp)"
              value={inputs.Cp ?? 1.0}
              unit=""
              tooltip="Future expansion / corrective multiplier on grid current: IG = Cp × Df × Sf × 3I0"
              onChange={(v) => onUpdate({ Cp: v })}
              step={0.05}
              min={0.5}
              max={2.0}
            />
          </div>
          <InputField
            label="X/R Ratio"
            value={isSequenceLinked && seqPreview?.step1Fault ? Number((seqPreview.step1Fault.lvTransferApplicable && seqPreview.step1Fault.XR_lv !== null ? seqPreview.step1Fault.XR_lv : faultMode === "sequence_llg" ? seqPreview.step1Fault.XR_llg : seqPreview.step1Fault.XR_lg).toFixed(2)) : (inputs.X_over_R ?? 15)}
            unit=""
            disabled={isSequenceLinked || isUpstreamFaultLinked}
            badge={isSequenceLinked ? "Seq" : undefined}
            linkedSourceBadge={isUpstreamFaultLinked ? "Linked from Fault Analysis" : undefined}
            onUnlink={isUpstreamFaultLinked ? onUnlinkFault : undefined}
            onChange={(v) => onUpdate({ X_over_R: v })}
            step={1}
            min={1}
          />
          <div className="grid grid-cols-2 gap-2 items-end">
            <InputField label="Fault Time (tf)" value={inputs.tf} unit="s" onChange={(v) => onUpdate({ tf: v })} step={0.05} min={0.01} />
            <div className="grid grid-cols-2 gap-1">
              {([50, 60] as const).map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => onUpdate({ frequency: hz })}
                  className={`py-1.5 text-[11px] font-mono font-bold rounded-lg border cursor-pointer ${
                    (inputs.frequency ?? 50) === hz
                      ? "bg-blue-500/15 border-blue-500/50 text-blue-400"
                      : "bg-card border-border text-muted-foreground"
                  }`}
                >
                  {hz}Hz
                </button>
              ))}
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}
