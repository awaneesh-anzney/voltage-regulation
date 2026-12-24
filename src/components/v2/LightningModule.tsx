"use client";

import { useState, useMemo } from "react";
import {
  CloudLightning, Settings2, AlertTriangle, CheckCircle2, XCircle,
  ShieldCheck, Activity, RotateCcw, ChevronDown, ChevronRight,
  Plus, Trash2, Building2, FileText, FileSpreadsheet, Layers, Link2
} from "lucide-react";
import {
  computeUnifiedLightningProtection,
  getDefaultLightningInput,
  IEC62305_LOCATION_CD,
  IEC62305_SURFACE_RT,
  IEC62305_FIRE_RP,
  IEC62305_FIRE_RF,
  IEC62305_LF_TABLE,
  IEC62305_LPS_CLASS_SPECS,
  type LightningUnifiedInput,
  type LightningCalcMode,
  type SwitchyardConductorTarget,
  type Ieee998TargetResult,
  type ShieldingSystemType,
  type LpsClass,
  type LocationFactorKey,
  type SurfaceFloorKey,
  type FireProvisionKey,
  type FireRiskKey,
  type BuildingStructureL1Key,
} from "@/lib/lightningProtectionEngine";
import { formatClauseDisplay } from "@/lib/clauseRegistry";
import { VerificationBadge } from "@/components/dashboard/sc-forces/VerificationBadge";

// ─── Focus-Managed Number Input ───
function InputField({
  label, value, unit, onChange, step = 1, min, max
}: {
  label: string;
  value: number;
  unit?: string;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
}) {
  const [localValue, setLocalValue] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div className="space-y-1">
      <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider block truncate" title={label}>
        {label}
      </label>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          step={step}
          min={min}
          max={max}
          value={isFocused ? localValue : value}
          onFocus={() => { setIsFocused(true); setLocalValue(String(value)); }}
          onChange={(e) => {
            setLocalValue(e.target.value);
            const parsed = parseFloat(e.target.value);
            if (!isNaN(parsed)) onChange(parsed);
          }}
          onBlur={() => { setIsFocused(false); setLocalValue(String(value)); }}
          className="flex-1 min-w-0 bg-card border border-border rounded-lg px-2.5 py-1.5 text-[12px] font-mono text-foreground focus:outline-none focus:border-blue-500/40 transition-colors"
        />
        {unit && (
          <span className="text-[10px] font-semibold text-muted-foreground px-1.5 py-1 bg-accent/50 rounded border border-border/40 shrink-0">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

function Section({
  title, accent, defaultOpen = true, children
}: {
  title: string; accent: "blue" | "teal" | "amber" | "purple"; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const accentColors = {
    blue: "text-blue-400 bg-blue-500/8 border-blue-500/15",
    teal: "text-teal-400 bg-teal-500/8 border-teal-500/15",
    amber: "text-amber-400 bg-amber-500/8 border-amber-500/15",
    purple: "text-purple-400 bg-purple-500/8 border-purple-500/15",
  };
  return (
    <div className="border-b border-border last:border-0">
      <button
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center gap-2 px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer hover:bg-accent/30 ${accentColors[accent]}`}
      >
        {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        <span>{title}</span>
      </button>
      {open && <div className="px-4 pb-4 pt-2 space-y-3">{children}</div>}
    </div>
  );
}

// ─── Right Inspector Panel ───
export function LightningInspector({
  inputs,
  onUpdate,
}: {
  inputs: LightningUnifiedInput;
  onUpdate: (next: LightningUnifiedInput) => void;
}) {
  const { ieee998, iec62305 } = inputs;
  const [selectedTargetIdx, setSelectedTargetIdx] = useState(0);

  const safeIdx = Math.min(selectedTargetIdx, Math.max(0, ieee998.targets.length - 1));
  const activeTarget = ieee998.targets[safeIdx];

  const updateIeee = (partial: Partial<typeof ieee998>) => {
    onUpdate({ ...inputs, ieee998: { ...ieee998, ...partial } });
  };

  const updateIec = (partial: Partial<typeof iec62305>) => {
    onUpdate({ ...inputs, iec62305: { ...iec62305, ...partial } });
  };

  const updateTarget = (idx: number, partial: Partial<SwitchyardConductorTarget>) => {
    const nextTargets = ieee998.targets.map((t, i) => (i === idx ? { ...t, ...partial } : t));
    updateIeee({ targets: nextTargets });
  };

  const addTarget = () => {
    const newTarget: SwitchyardConductorTarget = {
      id: `target-${Date.now()}`,
      name: `Equipment / Bus ${ieee998.targets.length + 1}`,
      nSubConductors: 1,
      diameter_m: 0.12,
      subConductorSpacing_m: 0,
      heightAboveFgl_m: 10.0,
      actualShieldSpacing_m: 24.0,
    };
    updateIeee({ targets: [...ieee998.targets, newTarget] });
    setSelectedTargetIdx(ieee998.targets.length);
  };

  const removeTarget = (idx: number) => {
    if (ieee998.targets.length <= 1) return;
    const next = ieee998.targets.filter((_, i) => i !== idx);
    updateIeee({ targets: next });
    setSelectedTargetIdx(Math.max(0, idx - 1));
  };

  const setModeBoth = (mode: LightningCalcMode) => {
    onUpdate({
      ieee998: { ...ieee998, calculationMode: mode },
      iec62305: {
        ...iec62305,
        calculationMode: mode,
        structureTypeL1Key:
          mode === "reproduction" ? "power_supply_table_c8" : "industrial_commercial",
      },
    });
  };

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-border shrink-0 flex items-center justify-between">
        <div>
          <h3 className="text-[13px] font-bold text-foreground flex items-center gap-1.5">
            <Settings2 className="w-4 h-4 text-blue-400" />
            DSLP Parameters
          </h3>
          <p className="text-[10px] text-muted-foreground/80 mt-0.5">IEEE Std 998 · IEC 62305-2/3</p>
        </div>
        <button
          onClick={() => onUpdate(getDefaultLightningInput("400kv_gilgel"))}
          title="Reset to 400 kV Gilgel Gibe II Default"
          className="p-1.5 hover:bg-accent rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* Presets & Dual Mode */}
        <Section title="Benchmark Presets & Mode" accent="purple">
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Substation Preset
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "400kv_gilgel", label: "400 kV Yard" },
                  { id: "220kv_switchyard", label: "220 kV Yard" },
                  { id: "132kv_atl_ap", label: "132 kV ATL" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onUpdate(getDefaultLightningInput(p.id));
                    setSelectedTargetIdx(0);
                  }}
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
                    heading: "Strict Standard Engineering",
                    body: "Uses exact Eq. C.1 Newton/bisection root (0.193458 m), shield-wire sag subtraction, and strict IEC 62305-2 Table C.2 L1 loss factors (LF=0.02).",
                  },
                  {
                    id: "reproduction" as const,
                    label: "PDF Reproduction",
                    align: "right-0",
                    heading: "EPC Report Verification",
                    body: "Reproduces 400 kV Gilgel Gibe II exact Attachment-1 numbers (37.73 m, 58.12 m) and ATL AP 132 kV report (R1 = 3.9140e-6 using LF=0.10).",
                  },
                ]
              ).map((m) => (
                <div key={m.id} className="relative group">
                  <button
                    type="button"
                    onClick={() => setModeBoth(m.id)}
                    title={`${m.heading}: ${m.body}`}
                    className={`w-full py-1.5 px-2.5 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                      ieee998.calculationMode === m.id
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

        {/* IEEE 998 Switchyard System */}
        <Section title="Switchyard Shielding (IEEE 998)" accent="blue">
          <InputField label="System Voltage" value={ieee998.nominalVoltageKv} unit="kV"
            onChange={(v) => updateIeee({ nominalVoltageKv: v })} step={10} min={11} />
          <InputField label="Rated BIL (Vc)" value={ieee998.bil_kV} unit="kV"
            onChange={(v) => updateIeee({ bil_kV: v })} step={25} min={100} />
          <InputField label="Corona Gradient (E0)" value={ieee998.limitingCoronaGradient_kV_m} unit="kV/m"
            onChange={(v) => updateIeee({ limitingCoronaGradient_kV_m: v })} step={50} min={500} />

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Shielding System Type
            </label>
            <select
              value={ieee998.shieldingType}
              onChange={(e) => updateIeee({ shieldingType: e.target.value as ShieldingSystemType })}
              className="w-full bg-card border border-border rounded-lg px-2.5 py-1.5 text-[12px] font-mono text-foreground"
            >
              <option value="shield_wires">Shield Wires (k = 1.0)</option>
              <option value="lightning_masts">Lightning Masts (k = 1.2)</option>
            </select>
          </div>

          <InputField label="Shield Support Height (H)" value={ieee998.shieldHeight_m} unit="m"
            onChange={(v) => updateIeee({ shieldHeight_m: v })} step={0.25} min={3} />
          <InputField label="Mid-Span Shield Sag" value={ieee998.shieldMidSpanSag_m} unit="m"
            onChange={(v) => updateIeee({ shieldMidSpanSag_m: v })} step={0.1} min={0} />
        </Section>

        {/* Targets Inventory */}
        <Section title="Protected Conductors / Bays" accent="teal">
          <div className="flex items-center justify-between gap-2">
            <select
              value={safeIdx}
              onChange={(e) => setSelectedTargetIdx(Number(e.target.value))}
              className="flex-1 min-w-0 bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] font-mono text-foreground"
            >
              {ieee998.targets.map((t, i) => (
                <option key={t.id} value={i}>{t.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={addTarget}
              title="Add conductor / bay target"
              className="p-1.5 rounded-lg bg-teal-500/15 border border-teal-500/30 text-teal-400 hover:bg-teal-500/25 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            {ieee998.targets.length > 1 && (
              <button
                type="button"
                onClick={() => removeTarget(safeIdx)}
                title="Remove selected target"
                className="p-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {activeTarget && (
            <div className="space-y-2.5 pt-1">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  Target Label
                </label>
                <input
                  type="text"
                  value={activeTarget.name}
                  onChange={(e) => updateTarget(safeIdx, { name: e.target.value })}
                  className="w-full bg-card border border-border rounded-lg px-2.5 py-1.5 text-[12px] text-foreground"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                    Sub-Conductors
                  </label>
                  <select
                    value={activeTarget.nSubConductors}
                    onChange={(e) => {
                      const nextN = Number(e.target.value) as 1 | 2 | 3 | 4 | 6 | 8;
                      updateTarget(safeIdx, {
                        nSubConductors: nextN,
                        subConductorSpacing_m:
                          nextN > 1 && activeTarget.subConductorSpacing_m <= 0
                            ? 0.45
                            : activeTarget.subConductorSpacing_m,
                      });
                    }}
                    className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[12px] font-mono text-foreground"
                  >
                    {[1, 2, 3, 4, 6, 8].map((n) => (
                      <option key={n} value={n}>{n === 1 ? "Single (1)" : `${n}-Bundle`}</option>
                    ))}
                  </select>
                </div>
                <InputField label="Diameter (d/OD)" value={activeTarget.diameter_m} unit="m"
                  onChange={(v) => updateTarget(safeIdx, { diameter_m: v })} step={0.005} min={0.005} />
              </div>
              {activeTarget.nSubConductors > 1 && (
                <InputField label="Bundle Spacing (l)" value={activeTarget.subConductorSpacing_m} unit="m"
                  onChange={(v) => updateTarget(safeIdx, { subConductorSpacing_m: v })} step={0.05} min={0.1} />
              )}
              <InputField label="Object Height above FGL (A)" value={activeTarget.heightAboveFgl_m} unit="m"
                onChange={(v) => updateTarget(safeIdx, { heightAboveFgl_m: v })} step={0.25} min={1} />
              <InputField label="Actual Shield Separation (X)" value={activeTarget.actualShieldSpacing_m} unit="m"
                onChange={(v) => updateTarget(safeIdx, { actualShieldSpacing_m: v })} step={1} min={1} />
            </div>
          )}
        </Section>

        {/* Control Building IEC 62305-2 */}
        <Section title="Control Bldg Risk (IEC 62305-2)" accent="amber" defaultOpen={false}>
          <div className="grid grid-cols-3 gap-2">
            <InputField label="L" value={iec62305.length_m} unit="m"
              onChange={(v) => updateIec({ length_m: v })} step={1} min={1} />
            <InputField label="W" value={iec62305.width_m} unit="m"
              onChange={(v) => updateIec({ width_m: v })} step={0.5} min={1} />
            <InputField label="H" value={iec62305.height_m} unit="m"
              onChange={(v) => updateIec({ height_m: v })} step={0.5} min={1} />
          </div>
          <InputField label="Thunderstorm Days (Td)" value={iec62305.thunderstormDays_Td} unit="days/yr"
            onChange={(v) => updateIec({ thunderstormDays_Td: v })} step={1} min={0} />

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Location Factor (CD)</label>
            <select value={iec62305.locationKey} onChange={(e) => updateIec({ locationKey: e.target.value as LocationFactorKey })}
              className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground">
              {Object.entries(IEC62305_LOCATION_CD).map(([k, v]) => (
                <option key={k} value={k}>{v.label} ({v.Cd})</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Floor Surface (rt)</label>
            <select value={iec62305.surfaceKey} onChange={(e) => updateIec({ surfaceKey: e.target.value as SurfaceFloorKey })}
              className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground">
              {Object.entries(IEC62305_SURFACE_RT).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Fire Provisions (rp)</label>
            <select value={iec62305.fireProvisionKey} onChange={(e) => updateIec({ fireProvisionKey: e.target.value as FireProvisionKey })}
              className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground">
              {Object.entries(IEC62305_FIRE_RP).map(([k, v]) => (
                <option key={k} value={k}>{v.label} ({v.rp})</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Fire Risk (rf)</label>
            <select value={iec62305.fireRiskKey} onChange={(e) => updateIec({ fireRiskKey: e.target.value as FireRiskKey })}
              className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground">
              {Object.entries(IEC62305_FIRE_RF).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Structure Loss (LF)</label>
            <select value={iec62305.structureTypeL1Key} onChange={(e) => updateIec({ structureTypeL1Key: e.target.value as BuildingStructureL1Key })}
              className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground">
              {Object.entries(IEC62305_LF_TABLE).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Precautionary LPS Class</label>
            <select value={iec62305.precautionaryLpsClass} onChange={(e) => updateIec({ precautionaryLpsClass: e.target.value as LpsClass })}
              className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] font-mono text-foreground">
              {(["IV", "III", "II", "I"] as const).map((cls) => (
                <option key={cls} value={cls}>{IEC62305_LPS_CLASS_SPECS[cls].label}</option>
              ))}
            </select>
          </div>
        </Section>
      </div>
    </div>
  );
}

// ─── Interactive 2D Cross-Section Rolling Sphere SVG Visualizer ───
function RollingSphereSVG({
  targetResult,
  shieldingType,
}: {
  targetResult: Ieee998TargetResult;
  shieldingType: ShieldingSystemType;
}) {
  const { target, effectiveShieldHeight_m: H, S_strikeDistance_m: S, X_maxAllowableSpacing_m } = targetResult;
  const X = target.actualShieldSpacing_m;
  const A = target.heightAboveFgl_m;

  // Viewport geometry (SVG coords: width 640, height 290)
  const svgW = 640;
  const svgH = 290;
  const groundY = 250;
  const spanScaleX = Math.min(8.5, 420 / Math.max(X, X_maxAllowableSpacing_m, 20));
  const scaleY = Math.min(6.0, 170 / Math.max(H, A, 20));
  const scale = Math.min(spanScaleX, scaleY);

  const cx = svgW / 2;
  const leftX = cx - (X / 2) * scale;
  const rightX = cx + (X / 2) * scale;
  const shieldY = groundY - H * scale;
  const objY = groundY - A * scale;

  // Exact circle resting on both shield wires/masts
  const halfX = X / 2;
  const S_px = S * scale;
  const sphereCanSpan = halfX < S && H >= 0;
  const yCenterWorld = sphereCanSpan
    ? H + Math.sqrt(Math.max(0, S * S - halfX * halfX))
    : H + S;
  const sphereCenterY = groundY - yCenterWorld * scale;
  const sphereDipHeight_m = yCenterWorld - S;
  const verticalMargin_m = sphereDipHeight_m - A;

  return (
    <div className="bg-card border border-border rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <CloudLightning className="w-4 h-4 text-blue-400" />
          <h3 className="text-[12px] font-bold text-foreground uppercase tracking-wider">
            2D Rolling Sphere Cross-Section — {target.name}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono">
          <span className="text-muted-foreground">S = <strong className="text-blue-400">{S.toFixed(2)} m</strong></span>
          <span className="text-muted-foreground">X_actual = <strong className="text-foreground">{X.toFixed(1)} m</strong></span>
          <span className="text-muted-foreground">X_max = <strong className="text-teal-400">{X_maxAllowableSpacing_m.toFixed(2)} m</strong></span>
          <span className={`px-2 py-0.5 rounded font-bold ${targetResult.status === "PROTECTED" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
            {targetResult.status}
          </span>
        </div>
      </div>

      <div className="w-full overflow-hidden rounded-xl border border-border/50 bg-slate-950/60">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto select-none">
          <defs>
            <clipPath id="yardClip">
              <rect x="0" y="0" width={svgW} height={groundY} />
            </clipPath>
          </defs>

          {/* Ground Line */}
          <line x1="20" y1={groundY} x2={svgW - 20} y2={groundY} stroke="#64748b" strokeWidth="2" />
          <text x="28" y={groundY + 18} fill="#94a3b8" fontSize="10" fontFamily="monospace">
            FGL (0.00 m) · Shield Height H = {H.toFixed(2)} m · Sphere Dip = {sphereDipHeight_m.toFixed(2)} m
          </text>

          {/* Rolling Sphere Circle */}
          <g clipPath="url(#yardClip)">
            <circle
              cx={cx}
              cy={sphereCenterY}
              r={S_px}
              fill={targetResult.status === "PROTECTED" ? "rgba(59,130,246,0.08)" : "rgba(239,68,68,0.10)"}
              stroke={targetResult.status === "PROTECTED" ? "#3b82f6" : "#ef4444"}
              strokeWidth="1.75"
              strokeDasharray="6,4"
            />
          </g>

          {/* Left & Right Shield Towers / Masts */}
          {[leftX, rightX].map((xPos, i) => (
            <g key={i}>
              <line x1={xPos} y1={groundY} x2={xPos} y2={shieldY} stroke="#94a3b8" strokeWidth="2.5" />
              {shieldingType === "lightning_masts" ? (
                <polygon points={`${xPos},${shieldY - 8} ${xPos - 4},${shieldY + 2} ${xPos + 4},${shieldY + 2}`} fill="#38bdf8" />
              ) : (
                <circle cx={xPos} cy={shieldY} r="4.5" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
              )}
              <text x={xPos} y={shieldY - 11} textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
                {shieldingType === "lightning_masts" ? `MAST ${i + 1}` : `SW ${i + 1}`}
              </text>
            </g>
          ))}

          {/* Protected Equipment / Bus Target */}
          <line x1={cx} y1={groundY} x2={cx} y2={objY} stroke="#475569" strokeWidth="2" strokeDasharray="3,3" />
          <circle
            cx={cx}
            cy={objY}
            r="6"
            fill={targetResult.status === "PROTECTED" ? "#10b981" : "#ef4444"}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <text x={cx} y={objY + 18} textAnchor="middle" fill={targetResult.status === "PROTECTED" ? "#34d399" : "#f87171"} fontSize="10" fontFamily="monospace" fontWeight="bold">
            Bus A = {A.toFixed(2)} m ({verticalMargin_m >= 0 ? `+${verticalMargin_m.toFixed(2)} m clearance` : `${verticalMargin_m.toFixed(2)} m PENETRATED!`})
          </text>

          {/* Spacing Dimension X */}
          <line x1={leftX} y1={groundY + 28} x2={rightX} y2={groundY + 28} stroke="#f59e0b" strokeWidth="1.5" />
          <text x={cx} y={groundY + 24} textAnchor="middle" fill="#fbbf24" fontSize="10" fontFamily="monospace">
            X = {X.toFixed(1)} m (Max allowable: {X_maxAllowableSpacing_m.toFixed(2)} m)
          </text>
        </svg>
      </div>
    </div>
  );
}

// ─── Center Canvas Main Module ───
type CanvasTab = "switchyard" | "building" | "matrix" | "trace";

export function LightningCanvas({
  inputs,
  linkedBilKv,
  linkedVoltageKv,
  onSyncBilFromClearances,
}: {
  inputs: LightningUnifiedInput;
  linkedBilKv?: number;
  linkedVoltageKv?: number;
  onSyncBilFromClearances?: () => void;
}) {
  const [tab, setTab] = useState<CanvasTab>("switchyard");
  const [selectedVisualIdx, setSelectedVisualIdx] = useState(0);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const result = useMemo(() => computeUnifiedLightningProtection(inputs), [inputs]);
  const { ieee998, iec62305, traceRows } = result;
  const allWarnings = [...ieee998.warnings, ...iec62305.warnings];
  const safeVisualIdx = Math.min(selectedVisualIdx, Math.max(0, ieee998.targetResults.length - 1));
  const visualTargetResult = ieee998.targetResults[safeVisualIdx];

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const { downloadLightningExcel } = await import("@/lib/export/lightningExcelExport");
      await downloadLightningExcel(result);
    } catch (err) {
      console.error("Failed to export Lightning Excel:", err);
      alert("Failed to generate Excel workbook (.xlsx).");
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-2">
              <CloudLightning className="w-5 h-5 text-blue-500" />
              Direct Stroke Lightning Protection (DSLP)
            </h1>
            <VerificationBadge tag={result.overallWorstCaseVerification} />
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-accent border border-border text-muted-foreground">
              Mode: {ieee998.inputs.calculationMode}
            </span>
          </div>
          <p className="text-[13px] text-muted-foreground mt-1">
            IEEE Std 998-1996 Rolling Sphere Method (Switchyard) · IEC 62305-2/3 Risk &amp; LPS Sizing (Control Building)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onSyncBilFromClearances && linkedBilKv && (
            <button
              onClick={onSyncBilFromClearances}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12px] font-semibold text-teal-300 bg-teal-500/10 border border-teal-500/25 hover:bg-teal-500/20 transition-all cursor-pointer shrink-0"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Sync {linkedVoltageKv} kV / {linkedBilKv} kV BIL from Air Clearances</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleExportExcel()}
            disabled={isExportingExcel}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/40 text-emerald-400 text-[12px] font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{isExportingExcel ? "Exporting..." : "Export Excel (.xlsx)"}</span>
          </button>
        </div>
      </div>

      {/* Top 4 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Governing Sphere Radius (S)</span>
            <VerificationBadge tag={ieee998.worstCaseVerification} />
          </div>
          <div className="mt-2 font-mono font-bold text-lg text-blue-400">
            {ieee998.governingStrikeDistance_m.toFixed(2)} m
          </div>
          <div className="text-[10px] text-muted-foreground font-mono mt-1">
            BIL={ieee998.inputs.bil_kV} kV · k={ieee998.kFactorUsed.toFixed(1)} · H_eff={ieee998.effectiveShieldHeight_m.toFixed(2)} m
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 ${
            ieee998.allTargetsProtected
              ? "border-emerald-500/30 bg-emerald-500/5"
              : "border-red-500/30 bg-red-500/5"
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Switchyard Shielding</span>
            {ieee998.allTargetsProtected ? (
              <span className="text-emerald-400 flex items-center gap-1 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" /> PROTECTED
              </span>
            ) : (
              <span className="text-red-400 flex items-center gap-1 font-bold">
                <XCircle className="w-3.5 h-3.5" /> EXPOSED
              </span>
            )}
          </div>
          <div className="mt-2 font-mono font-bold text-lg text-foreground">
            {ieee998.targetResults.filter((t) => t.status === "PROTECTED").length} / {ieee998.targetResults.length} Safe
          </div>
          <div className="text-[10px] text-muted-foreground font-mono mt-1">
            {ieee998.inputs.shieldingType === "shield_wires" ? "Twin Shield Wires" : "Lightning Masts"}
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 ${
            !iec62305.isProtectionStrictlyRequired
              ? "border-emerald-500/30 bg-emerald-500/5"
              : "border-amber-500/30 bg-amber-500/5"
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Control Bldg Risk (R1)</span>
            <VerificationBadge tag={iec62305.worstCaseVerification} />
          </div>
          <div className="mt-2 font-mono font-bold text-lg text-teal-400">
            {iec62305.R1_unprotected.toExponential(3)}
          </div>
          <div className="text-[10px] text-muted-foreground font-mono mt-1">
            Tolerable RT = {iec62305.inputs.tolerableRisk_RT.toExponential(0)} (
            {iec62305.isProtectionStrictlyRequired ? "LPS Mandatory" : "R1 <= RT"})
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Building LPS Sizing</span>
            <Building2 className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-2 font-mono font-bold text-lg text-purple-400">
            Class {iec62305.appliedLpsClass} · {iec62305.minDownConductors} Down Cond.
          </div>
          <div className="text-[10px] text-muted-foreground font-mono mt-1">
            Perimeter {iec62305.perimeter_m.toFixed(1)} m @ {iec62305.downConductorSpacing_m ?? "—"} m spacing
          </div>
        </div>
      </div>

      {/* Warnings */}
      {allWarnings.length > 0 && (
        <div className="space-y-1.5">
          {allWarnings.map((w, i) => (
            <div
              key={i}
              className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-500/8 border border-amber-500/20 text-amber-300 text-[11px]"
            >
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex gap-1 bg-card p-1 rounded-xl border border-border w-full overflow-x-auto no-scrollbar">
        {[
          { id: "switchyard", label: "Switchyard Rolling Sphere (IEEE 998)", icon: CloudLightning },
          { id: "building", label: "Control Bldg Risk (IEC 62305)", icon: Building2 },
          { id: "matrix", label: "Equipment & Reach Matrix", icon: Layers },
          { id: "trace", label: "Equation Trace", icon: FileText },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as CanvasTab)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap ${
              tab === t.id
                ? "bg-white/[0.08] text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: IEEE 998 Rolling Sphere */}
      {tab === "switchyard" && (
        <div className="space-y-5">
          {ieee998.targetResults.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Visualize Target:
              </span>
              {ieee998.targetResults.map((tr, i) => (
                <button
                  key={tr.target.id}
                  onClick={() => setSelectedVisualIdx(i)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                    safeVisualIdx === i
                      ? "bg-blue-500/15 border-blue-500/40 text-blue-400 font-bold"
                      : "bg-card border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tr.target.name}
                </button>
              ))}
            </div>
          )}

          {visualTargetResult && (
            <RollingSphereSVG
              targetResult={visualTargetResult}
              shieldingType={ieee998.inputs.shieldingType}
            />
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ieee998.targetResults.map((tr) => (
              <div key={tr.target.id} className="bg-card border border-border rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <h4 className="text-[13px] font-bold text-foreground">{tr.target.name}</h4>
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                      tr.status === "PROTECTED" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                    }`}
                  >
                    {tr.status}
                  </span>
                </div>
                <div className="space-y-1.5 text-[12px] font-mono">
                  {tr.target.nSubConductors > 1 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Bundle Eq. Radius R0 (Eq. C.5):</span>
                      <span>{tr.R0_bundle_m.toFixed(6)} m</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Corona Radius Rc (Eq. C.1):</span>
                    <span>{tr.Rc_corona_m.toFixed(6)} m</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Surge Impedance Zs (Eq. C.7):</span>
                    <span>{tr.Zs_ohm.toFixed(2)} Ω</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Allowable Current Is (Eq. 5-2A):</span>
                    <span>{tr.Is_kA.toFixed(4)} kA</span>
                  </div>
                  <div className="flex justify-between text-blue-400 font-bold">
                    <span>Rolling Sphere Radius S (Eq. 5-1B):</span>
                    <span>{tr.S_strikeDistance_m.toFixed(3)} m</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-border">
                    <span className="text-muted-foreground">D = H - A / E = S - D / L:</span>
                    <span>{tr.D_verticalClearance_m.toFixed(2)} / {tr.E_sphereOffset_m.toFixed(2)} / {tr.L_halfSpan_m.toFixed(2)} m</span>
                  </div>
                  <div className="flex justify-between font-bold text-teal-400">
                    <span>Max Allowable X = 2L vs Actual:</span>
                    <span>{tr.X_maxAllowableSpacing_m.toFixed(2)} m vs {tr.target.actualShieldSpacing_m.toFixed(1)} m</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: IEC 62305 Control Building Risk */}
      {tab === "building" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-card border border-border rounded-xl p-4 space-y-2.5">
              <h4 className="text-[12px] font-bold uppercase tracking-wider text-blue-400">
                Collection Area &amp; Dangerous Events (Annex A)
              </h4>
              <div className="space-y-1.5 text-[12px] font-mono">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Dimensions (L × W × H):</span>
                  <span>{iec62305.inputs.length_m} × {iec62305.inputs.width_m} × {iec62305.inputs.height_m} m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Flash Density NG = 0.1×Td:</span>
                  <span>{iec62305.NG_perKm2Yr.toFixed(2)} /km²/yr</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Collection Area AD (Eq. A.2):</span>
                  <span>{iec62305.AD_m2.toFixed(2)} m² (≈ {iec62305.AD_rounded_m2})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Location Factor CD:</span>
                  <span>{iec62305.CD.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold pt-1 border-t border-border">
                  <span>Dangerous Events ND:</span>
                  <span>{iec62305.ND_perYr.toFixed(6)} /yr</span>
                </div>
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-4 space-y-2.5">
              <h4 className="text-[12px] font-bold uppercase tracking-wider text-teal-400">
                Risk Components R1 = RA + RB (Annex B &amp; C)
              </h4>
              <div className="space-y-1.5 text-[12px] font-mono">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Loss Factors LA / LB:</span>
                  <span>{iec62305.LA.toFixed(4)} / {iec62305.LB.toFixed(4)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Shock Risk RA (D1):</span>
                  <span>{iec62305.RA.toExponential(4)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Physical Risk RB (D2):</span>
                  <span>{iec62305.RB.toExponential(4)}</span>
                </div>
                <div className="flex justify-between font-bold text-foreground pt-1 border-t border-border">
                  <span>Total Risk R1 (No LPS):</span>
                  <span className={iec62305.isProtectionStrictlyRequired ? "text-red-400" : "text-emerald-400"}>
                    {iec62305.R1_unprotected.toExponential(4)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Tolerable Risk RT (Table 4):</span>
                  <span>{iec62305.inputs.tolerableRisk_RT.toExponential(1)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* IEC 62305-3 Class I-IV Table */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <h3 className="text-[13px] font-bold text-foreground flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-purple-400" />
                IEC 62305-3 LPS Class I–IV Air-Termination &amp; Down-Conductor Sizing
              </h3>
              <span className="text-[11px] font-mono text-muted-foreground">
                Applied: Class {iec62305.appliedLpsClass}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] text-left">
                <thead className="bg-accent/30 text-muted-foreground uppercase text-[10px] font-bold">
                  <tr>
                    <th className="p-3">LPS Class</th>
                    <th className="p-3">PB Factor</th>
                    <th className="p-3">Rolling Sphere (r)</th>
                    <th className="p-3">Mesh Size</th>
                    <th className="p-3">Down Cond. Spacing</th>
                    <th className="p-3">Req. Conductors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  {(["I", "II", "III", "IV"] as const).map((cls) => {
                    const spec = IEC62305_LPS_CLASS_SPECS[cls];
                    const reqCount = spec.downConductorSpacing_m
                      ? Math.ceil(iec62305.perimeter_m / spec.downConductorSpacing_m)
                      : 0;
                    const isApplied = cls === iec62305.appliedLpsClass;
                    return (
                      <tr key={cls} className={isApplied ? "bg-purple-500/10 font-bold" : ""}>
                        <td className="p-3 font-sans">{spec.label}</td>
                        <td className="p-3">{spec.PB}</td>
                        <td className="p-3">{spec.rollingSphereRadius_m} m</td>
                        <td className="p-3">{spec.meshSize_m} × {spec.meshSize_m} m</td>
                        <td className="p-3">{spec.downConductorSpacing_m} m</td>
                        <td className="p-3 text-purple-400">{reqCount} Nos.</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Equipment Matrix */}
      {tab === "matrix" && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h3 className="text-[13px] font-bold text-foreground">
              Switchyard Equipment Shielding &amp; Outer Reach Matrix
            </h3>
            <span className="text-[11px] font-mono text-muted-foreground">
              Effective H = {ieee998.effectiveShieldHeight_m.toFixed(2)} m
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[12px] text-left">
              <thead className="bg-accent/30 text-muted-foreground uppercase text-[10px] font-bold">
                <tr>
                  <th className="p-3">Target</th>
                  <th className="p-3">Height (A)</th>
                  <th className="p-3">Zs (Ω)</th>
                  <th className="p-3">Is (kA)</th>
                  <th className="p-3">Sphere S</th>
                  <th className="p-3">X_max</th>
                  <th className="p-3">Actual X</th>
                  <th className="p-3">Outer Reach</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {ieee998.targetResults.map((tr) => (
                  <tr key={tr.target.id}>
                    <td className="p-3 font-sans font-medium">{tr.target.name}</td>
                    <td className="p-3">{tr.target.heightAboveFgl_m.toFixed(2)} m</td>
                    <td className="p-3">{tr.Zs_ohm.toFixed(2)}</td>
                    <td className="p-3">{tr.Is_kA.toFixed(2)}</td>
                    <td className="p-3">{tr.S_strikeDistance_m.toFixed(2)} m</td>
                    <td className="p-3 font-bold text-blue-400">{tr.X_maxAllowableSpacing_m.toFixed(2)} m</td>
                    <td className="p-3">{tr.target.actualShieldSpacing_m.toFixed(1)} m</td>
                    <td className="p-3">{tr.outerReachAtObjectHeight_m.toFixed(2)} m</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          tr.status === "PROTECTED" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                        }`}
                      >
                        {tr.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Equation Trace */}
      {tab === "trace" && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-400" />
              Full DSLP Clause &amp; Verification Trace
            </span>
            <VerificationBadge tag={result.overallWorstCaseVerification} />
          </div>
          <div className="divide-y divide-border">
            {traceRows.map((row) => (
              <div key={row.key} className="px-4 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-foreground flex items-center gap-2">
                    <span>{row.name}</span>
                    <span className="text-[11px] font-mono text-muted-foreground">({row.symbol})</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-0.5 font-mono truncate">
                    {formatClauseDisplay(row.clauseRef)}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-[13px] font-bold text-foreground">
                    {row.applicable && row.value !== null
                      ? row.key === "iec62305_R1"
                        ? `${row.value.toExponential(3)} ${row.unit}`
                        : `${row.value.toFixed(3)} ${row.unit}`
                      : "N/A"}
                  </span>
                  <VerificationBadge tag={row.verification} applicable={row.applicable} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
