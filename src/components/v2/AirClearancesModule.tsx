"use client";

import { useState, useMemo } from "react";
import {
  Maximize2, Settings2, AlertTriangle, CheckCircle2, XCircle,
  Zap, ShieldCheck, Activity, ArrowRight, RotateCcw,
  ChevronDown, ChevronRight, Mountain, FileText, FileSpreadsheet, Layers, HelpCircle
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend
} from "recharts";
import {
  computeUnifiedAirClearances,
  computeAltitudeSensitivityCurve,
  getDefaultAirClearancesInput,
  EN50341_GAP_CONFIGS,
  type AirClearancesUnifiedInput,
  type En50341GapConfig,
  type CalculationMode,
  type KaResolutionMode,
} from "@/lib/airClearancesEngine";
import { formatClauseDisplay } from "@/lib/clauseRegistry";
import { VerificationBadge } from "@/components/dashboard/sc-forces/VerificationBadge";

// ─── Shared Focus-Managed Number Input ───
function InputField({
  label, value, unit, onChange, step = 1, min, max, tooltip
}: {
  label: string;
  value: number;
  unit?: string;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  tooltip?: string;
}) {
  const [localValue, setLocalValue] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-1">
        <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider truncate" title={label}>
          {label}
        </label>
        {tooltip && (
          <span className="text-[10px] text-muted-foreground/70 shrink-0" title={tooltip}>
            <HelpCircle className="w-3 h-3 inline opacity-60" />
          </span>
        )}
      </div>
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
export function AirClearancesInspector({
  inputs,
  onUpdate,
}: {
  inputs: AirClearancesUnifiedInput;
  onUpdate: (next: AirClearancesUnifiedInput) => void;
}) {
  const { en50341, ieee1427 } = inputs;

  const updateEn = (partial: Partial<typeof en50341>) => {
    onUpdate({ ...inputs, en50341: { ...en50341, ...partial } });
  };
  const updateIeee = (partial: Partial<typeof ieee1427>) => {
    onUpdate({ ...inputs, ieee1427: { ...ieee1427, ...partial } });
  };
  const setModeBoth = (mode: CalculationMode) => {
    onUpdate({
      en50341: { ...en50341, calculationMode: mode },
      ieee1427: { ...ieee1427, calculationMode: mode },
    });
  };

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-border shrink-0 flex items-center justify-between">
        <div>
          <h3 className="text-[13px] font-bold text-foreground flex items-center gap-1.5">
            <Settings2 className="w-4 h-4 text-blue-400" />
            Clearance Parameters
          </h3>
          <p className="text-[10px] text-muted-foreground/80 mt-0.5">EN 50341-1 · IEEE 1427 · CEA</p>
        </div>
        <button
          onClick={() => onUpdate(getDefaultAirClearancesInput("400kv"))}
          title="Reset to 400 kV Switchyard Default"
          className="p-1.5 hover:bg-accent rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* Presets & Dual-Mode Switch */}
        <Section title="Benchmark Presets & Mode" accent="purple">
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Quick Voltage Preset
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "en_90kv", label: "90 kV E.4.1" },
                  { id: "ieee_230kv", label: "230 kV B" },
                  { id: "132kv", label: "132 kV" },
                  { id: "220kv", label: "220 kV" },
                  { id: "400kv", label: "400 kV" },
                  { id: "765kv", label: "765 kV" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onUpdate(getDefaultAirClearancesInput(p.id))}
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
                    heading: "Real Client & Engineering Design",
                    body: "Uses exact air density δ = exp(-A/8.6) and physical exponents m (e.g. 230 kV @ 2000 m gives S_LG = 1.53 m). Use this default mode for project design.",
                  },
                  {
                    id: "reproduction" as const,
                    label: "PDF Reproduction",
                    align: "right-0",
                    heading: "Manager PDF Benchmark Audit",
                    body: "Applies IEEE 1427 tutorial slide effective factors at 2000 m (0.820 P-G, 0.811 P-P) to reproduce printed values (1.69 m & ~1.98 m) with an Approximate audit warning.",
                  },
                ]
              ).map((m) => (
                <div key={m.id} className="relative group">
                  <button
                    type="button"
                    onClick={() => setModeBoth(m.id)}
                    title={`${m.heading}: ${m.body}`}
                    className={`w-full py-1.5 px-2.5 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                      ieee1427.calculationMode === m.id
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

        {/* BS EN 50341-1 Parameters */}
        <Section title="BS EN 50341-1 (Overhead)" accent="blue">
          <InputField label="Nominal System Voltage" value={en50341.nominalVoltageKv} unit="kV"
            onChange={(v) => updateEn({ nominalVoltageKv: v })} step={10} min={10} />
          <InputField label="Highest System Voltage (Us)" value={en50341.Us_kV} unit="kV"
            onChange={(v) => updateEn({ Us_kV: v, considerSlowFront: v > 245 ? true : en50341.considerSlowFront })} step={5} min={10} />
          <InputField label="Site Altitude (H)" value={en50341.altitudeM} unit="m"
            onChange={(v) => updateEn({ altitudeM: v })} step={100} min={0} max={5000} />

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Gap Configuration (Table E.4)
            </label>
            <select
              value={en50341.gapConfig}
              onChange={(e) => updateEn({ gapConfig: e.target.value as En50341GapConfig })}
              className="w-full bg-card border border-border rounded-lg px-2.5 py-1.5 text-[12px] font-mono text-foreground focus:outline-none focus:border-blue-500/40"
            >
              {Object.values(EN50341_GAP_CONFIGS).map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label} (Kg={g.Kg_sf.toFixed(2)})
                </option>
              ))}
            </select>
          </div>

          <InputField label="U90%_ff_is (Insulator LI)" value={en50341.U90_ff_is_kV} unit="kV"
            onChange={(v) => updateEn({ U90_ff_is_kV: v })} step={25} min={50} />
          <InputField label="Insulator Length d_is (Opt.)" value={en50341.insulatorStringLength_m ?? 0} unit="m"
            onChange={(v) => updateEn({ insulatorStringLength_m: v > 0 ? v : undefined })} step={0.1} min={0} />

          <div className="flex items-center justify-between py-1">
            <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Include Slow-Front
            </span>
            <button
              type="button"
              onClick={() => updateEn({ considerSlowFront: !en50341.considerSlowFront })}
              className={`px-2.5 py-1 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                en50341.considerSlowFront
                  ? "bg-teal-500/15 border-teal-500/40 text-teal-400"
                  : "bg-card border-border text-muted-foreground"
              }`}
            >
              {en50341.considerSlowFront ? "ENABLED" : "DISABLED"}
            </button>
          </div>

          {en50341.considerSlowFront && (
            <>
              <InputField label="Ue2%_sf (2% Slow-Front)" value={en50341.Ue2_sf_kV ?? 950} unit="kV"
                onChange={(v) => updateEn({ Ue2_sf_kV: v })} step={25} min={100} />
              <InputField label="Stat. Factor (Kcs)" value={en50341.Kcs ?? 1.05}
                onChange={(v) => updateEn({ Kcs: v })} step={0.01} min={1.0} max={1.3} />
            </>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Atmospheric Factor k_a Mode
            </label>
            <select
              value={en50341.kaMode}
              onChange={(e) => updateEn({ kaMode: e.target.value as KaResolutionMode })}
              className="w-full bg-card border border-border rounded-lg px-2.5 py-1.5 text-[12px] font-mono text-foreground"
            >
              <option value="table_e2_spot">Table E.2 Spot / Auto Fallback</option>
              <option value="iec60071_analytical">IEC 60071-2 Analytical</option>
              <option value="manual">Manual Override</option>
            </select>
          </div>

          {en50341.kaMode === "manual" && (
            <div className="grid grid-cols-2 gap-2">
              <InputField label="ka (FF P-E)" value={en50341.kaManual?.ff_pe ?? 0.946} step={0.005} min={0.5} max={1}
                onChange={(v) => updateEn({
                  kaManual: {
                    ff_pe: v,
                    ff_pp: en50341.kaManual?.ff_pp ?? 0.959,
                    sf: en50341.kaManual?.sf ?? 0.94,
                    pf: en50341.kaManual?.pf ?? 0.938,
                  }
                })} />
              <InputField label="ka (50Hz)" value={en50341.kaManual?.pf ?? 0.938} step={0.005} min={0.5} max={1}
                onChange={(v) => updateEn({
                  kaManual: {
                    ff_pe: en50341.kaManual?.ff_pe ?? 0.946,
                    ff_pp: en50341.kaManual?.ff_pp ?? 0.959,
                    sf: en50341.kaManual?.sf ?? 0.94,
                    pf: v,
                  }
                })} />
            </div>
          )}
        </Section>

        {/* IEEE 1427 Substation Parameters */}
        <Section title="IEEE 1427-2020 (Substation)" accent="teal">
          <InputField label="Nominal Bus Voltage" value={ieee1427.nominalVoltageKv} unit="kV"
            onChange={(v) => updateIeee({ nominalVoltageKv: v })} step={10} min={11} />
          <InputField label="Max System Voltage" value={ieee1427.maxVoltageKv} unit="kV"
            onChange={(v) => updateIeee({ maxVoltageKv: v })} step={5} min={11} />
          <InputField label="Substation Elevation (A)" value={ieee1427.altitudeM} unit="m"
            onChange={(v) => updateIeee({ altitudeM: v })} step={100} min={0} max={5000} />
          <InputField label="Selected BIL" value={ieee1427.selectedBIL_kV} unit="kV"
            onChange={(v) => updateIeee({ selectedBIL_kV: v })} step={50} min={100} />
          <InputField label="Arrester Discharge (Ed)" value={ieee1427.arresterDischargeVoltage_Ed_kV} unit="kV"
            onChange={(v) => updateIeee({ arresterDischargeVoltage_Ed_kV: v })} step={10} min={50} />
          <InputField label="Lines to Bus (n)" value={ieee1427.nLinesToBus}
            onChange={(v) => updateIeee({ nLinesToBus: Math.max(1, Math.round(v)) })} step={1} min={1} max={12} />

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Bundle Conductors / Phase
            </label>
            <select
              value={ieee1427.conductorsPerPhase}
              onChange={(e) => updateIeee({ conductorsPerPhase: Number(e.target.value) as 1 | 2 | 3 | 4 | 6 | 8 })}
              className="w-full bg-card border border-border rounded-lg px-2.5 py-1.5 text-[12px] font-mono text-foreground"
            >
              {[1, 2, 3, 4, 6, 8].map((n) => (
                <option key={n} value={n}>{n}-Conductor</option>
              ))}
            </select>
          </div>
        </Section>

        <Section title="Switching Surge & Gap (BSL)" accent="amber" defaultOpen={false}>
          <InputField label="Switching Surge E2" value={ieee1427.E2_pu} unit="pu"
            onChange={(v) => updateIeee({ E2_pu: v })} step={0.05} min={1.2} max={4.0} />
          <InputField label="Line V3 Withstand" value={ieee1427.lineWithstand_V3_pu} unit="pu"
            onChange={(v) => updateIeee({ lineWithstand_V3_pu: v })} step={0.05} min={1.2} max={4.0} />
          <InputField label="P-G Gap Factor (Kg)" value={ieee1427.gapFactor_Kg_pg}
            onChange={(v) => updateIeee({ gapFactor_Kg_pg: v })} step={0.05} min={1.0} max={1.8} />
          <InputField label="P-P V30 Withstand" value={ieee1427.V30_pp_pu} unit="pu"
            onChange={(v) => updateIeee({ V30_pp_pu: v })} step={0.1} min={1.5} max={5.0} />
          <InputField label="P-P Gap Factor (Kg)" value={ieee1427.gapFactor_Kg_pp}
            onChange={(v) => updateIeee({ gapFactor_Kg_pp: v })} step={0.05} min={1.0} max={1.8} />
          <InputField label="Altitude Exp m (P-G)" value={ieee1427.altitudeExponent_m_pg}
            onChange={(v) => updateIeee({ altitudeExponent_m_pg: v })} step={0.05} min={0.2} max={1.0} />
          <InputField label="Altitude Exp m (P-P)" value={ieee1427.altitudeExponent_m_pp}
            onChange={(v) => updateIeee({ altitudeExponent_m_pp: v })} step={0.05} min={0.2} max={1.0} />
        </Section>
      </div>
    </div>
  );
}

// ─── 2D SVG Gap Visualizer ───
function ClearanceEnvelopeSVG({
  Del_m,
  Dpp_m,
  Spg_m,
  Spp_m,
  ceaPg_m,
  ceaPp_m,
}: {
  Del_m: number;
  Dpp_m: number;
  Spg_m: number;
  Spp_m: number;
  ceaPg_m: number;
  ceaPp_m: number;
}) {
  return (
    <div className="bg-card border border-border rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Maximize2 className="w-4 h-4 text-blue-400" />
          <h3 className="text-[12px] font-bold text-foreground uppercase tracking-wider">
            2D Air-Gap Clearance Envelope (P-G &amp; P-P)
          </h3>
        </div>
        <span className="text-[11px] font-mono text-muted-foreground">
          Governing P-P: {Math.max(Dpp_m, Spp_m, ceaPp_m).toFixed(2)} m
        </span>
      </div>

      <svg viewBox="0 0 560 200" className="w-full h-auto bg-accent/10 rounded-xl border border-border/50">
        {/* Ground / Steel Structure Reference */}
        <line x1="20" y1="165" x2="540" y2="165" stroke="#64748b" strokeWidth="2" strokeDasharray="6,4" />
        <text x="28" y="182" fill="#94a3b8" fontSize="10" fontFamily="monospace">
          EARTHED TOWER / GANTRY STRUCTURE
        </text>

        {/* Phase A Conductor */}
        <circle cx="170" cy="80" r="14" fill="#3b82f6" fillOpacity="0.2" stroke="#3b82f6" strokeWidth="2" />
        <circle cx="170" cy="80" r="5" fill="#60a5fa" />
        <text x="170" y="54" textAnchor="middle" fill="#93c5fd" fontSize="11" fontFamily="monospace" fontWeight="bold">
          PHASE A
        </text>

        {/* Phase B Conductor */}
        <circle cx="390" cy="80" r="14" fill="#14b8a6" fillOpacity="0.2" stroke="#14b8a6" strokeWidth="2" />
        <circle cx="390" cy="80" r="5" fill="#2dd4bf" />
        <text x="390" y="54" textAnchor="middle" fill="#5eead4" fontSize="11" fontFamily="monospace" fontWeight="bold">
          PHASE B
        </text>

        {/* Phase-to-Phase Clearance Arrow */}
        <line x1="190" y1="80" x2="370" y2="80" stroke="#f59e0b" strokeWidth="2" />
        <polygon points="190,80 198,76 198,84" fill="#f59e0b" />
        <polygon points="370,80 362,76 362,84" fill="#f59e0b" />
        <rect x="220" y="64" width="120" height="32" rx="6" fill="#0f172a" fillOpacity="0.85" stroke="#f59e0b" strokeOpacity="0.5" />
        <text x="280" y="78" textAnchor="middle" fill="#fbbf24" fontSize="10" fontFamily="monospace" fontWeight="bold">
          Dpp={Dpp_m.toFixed(2)}m | Spp={Spp_m.toFixed(2)}m
        </text>
        <text x="280" y="90" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
          CEA Min: {ceaPp_m.toFixed(2)} m
        </text>

        {/* Phase-to-Earth Clearance Arrow */}
        <line x1="170" y1="98" x2="170" y2="161" stroke="#38bdf8" strokeWidth="2" />
        <polygon points="170,98 166,106 174,106" fill="#38bdf8" />
        <polygon points="170,161 166,153 174,153" fill="#38bdf8" />
        <rect x="182" y="114" width="160" height="32" rx="6" fill="#0f172a" fillOpacity="0.85" stroke="#38bdf8" strokeOpacity="0.5" />
        <text x="262" y="128" textAnchor="middle" fill="#38bdf8" fontSize="10" fontFamily="monospace" fontWeight="bold">
          Del={Del_m.toFixed(2)}m | Spg={Spg_m.toFixed(2)}m
        </text>
        <text x="262" y="140" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
          CEA P-E Min: {ceaPg_m.toFixed(2)} m
        </text>
      </svg>
    </div>
  );
}

// ─── Center Canvas Main Module ───
type CanvasTab = "en50341" | "ieee1427" | "benchmark" | "altitude" | "trace";

export function AirClearancesCanvas({
  inputs,
  onFeedToSCForces,
}: {
  inputs: AirClearancesUnifiedInput;
  onFeedToSCForces?: (data: {
    phaseToPhaseClearanceM: number;
    voltageKv: number;
    sourceLabel: string;
  }) => void;
}) {
  const [tab, setTab] = useState<CanvasTab>("en50341");
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const result = useMemo(() => computeUnifiedAirClearances(inputs), [inputs]);
  const altitudeCurve = useMemo(() => computeAltitudeSensitivityCurve(inputs, 3000, 250), [inputs]);

  const { en50341, ieee1427, ceaBenchmark, traceRows } = result;
  const allWarnings = [...en50341.warnings, ...ieee1427.warnings];

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const { downloadAirClearancesExcel } = await import("@/lib/export/airClearancesExcelExport");
      await downloadAirClearancesExcel(result);
    } catch (err) {
      console.error("Failed to export Air Clearances Excel:", err);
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
              <Maximize2 className="w-5 h-5 text-blue-500" />
              Air Clearances &amp; Insulation Coordination
            </h1>
            <VerificationBadge tag={result.overallWorstCaseVerification} />
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-accent border border-border text-muted-foreground">
              Mode: {ieee1427.inputs.calculationMode}
            </span>
          </div>
          <p className="text-[13px] text-muted-foreground mt-1">
            BS EN 50341-1:2012 Table E.5 · IEEE Std 1427-2020 Annex B · CEA Schedule-2 Benchmark
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onFeedToSCForces && (
            <button
              onClick={() =>
                onFeedToSCForces({
                  phaseToPhaseClearanceM: ceaBenchmark.recommendedDesignPhaseToPhase_m,
                  voltageKv: ieee1427.inputs.nominalVoltageKv,
                  sourceLabel: `Governing P-P (${ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2)} m @ ${ieee1427.inputs.altitudeM} m)`,
                })
              }
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-semibold text-blue-300 bg-blue-500/15 border border-blue-500/25 hover:bg-blue-500/25 transition-all cursor-pointer shrink-0"
            >
              <span>Use Clearance in SC Forces</span>
              <ArrowRight className="w-3.5 h-3.5" />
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

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>EN 50341 Gov. P-E / P-P</span>
            <VerificationBadge tag={en50341.worstCaseVerification} />
          </div>
          <div className="mt-2 font-mono font-bold text-lg text-blue-400">
            {en50341.governing.Del_m.toFixed(2)} m / {en50341.governing.Dpp_m.toFixed(2)} m
          </div>
          <div className="text-[10px] text-muted-foreground font-mono mt-1">
            Drivers: {en50341.governing.Del_driver} / {en50341.governing.Dpp_driver}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>IEEE 1427 Gov. P-G / P-P</span>
            <VerificationBadge tag={ieee1427.worstCaseVerification} />
          </div>
          <div className="mt-2 font-mono font-bold text-lg text-teal-400">
            {ieee1427.governing.Spg_m.toFixed(2)} m / {ieee1427.governing.Spp_m.toFixed(2)} m
          </div>
          <div className="text-[10px] text-muted-foreground font-mono mt-1">
            Drivers: {ieee1427.governing.Spg_driver} / {ieee1427.governing.Spp_driver} @ {ieee1427.inputs.altitudeM} m
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 ${
            ieee1427.insulation.isSelectedBILAdequate
              ? "border-emerald-500/30 bg-emerald-500/5"
              : "border-red-500/30 bg-red-500/5"
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>BIL Coordination Check</span>
            {ieee1427.insulation.isSelectedBILAdequate ? (
              <span className="text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> PASS
              </span>
            ) : (
              <span className="text-red-400 flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" /> LOW BIL
              </span>
            )}
          </div>
          <div className="mt-2 font-mono font-bold text-lg text-foreground">
            {ieee1427.insulation.selectedBIL_kV} kV
          </div>
          <div className="text-[10px] text-muted-foreground font-mono mt-1">
            Req Tx: {ieee1427.insulation.requiredBIL_transformer_kV.toFixed(0)} kV · Air:{" "}
            {ieee1427.insulation.requiredBIL_selfRestoring_kV.toFixed(0)} kV
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 ${
            ceaBenchmark.exceedsCeaSeaLevel
              ? "border-amber-500/30 bg-amber-500/5"
              : "border-emerald-500/30 bg-emerald-500/5"
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Recommended Design P-P</span>
            <ShieldCheck className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono font-bold text-lg text-amber-400">
            {ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2)} m
          </div>
          <div className="text-[10px] text-muted-foreground font-mono mt-1">
            CEA Statutory Min: {ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor.toFixed(2)} m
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
          { id: "en50341", label: "EN 50341 Table E.5", icon: Zap },
          { id: "ieee1427", label: "IEEE 1427 Annex B", icon: Activity },
          { id: "benchmark", label: "CEA Statutory Check", icon: ShieldCheck },
          { id: "altitude", label: "Altitude Curve", icon: Mountain },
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

      {/* TAB 1: BS EN 50341-1 */}
      {tab === "en50341" && (
        <div className="space-y-5">
          <ClearanceEnvelopeSVG
            Del_m={en50341.governing.Del_m}
            Dpp_m={en50341.governing.Dpp_m}
            Spg_m={ieee1427.governing.Spg_m}
            Spp_m={ieee1427.governing.Spp_m}
            ceaPg_m={ceaBenchmark.ceaSpec.phaseToEarth.conductorStructure}
            ceaPp_m={ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                Fast-Front Overvoltage (LI)
              </div>
              <div className="flex justify-between text-[12px] font-mono">
                <span className="text-muted-foreground">Del (Voltage):</span>
                <span className="font-bold">{en50341.fastFront.Del_voltage_m.toFixed(3)} m</span>
              </div>
              {en50341.fastFront.Del_string_m !== null && (
                <div className="flex justify-between text-[12px] font-mono">
                  <span className="text-muted-foreground">Del (String d_is):</span>
                  <span className="font-bold">{en50341.fastFront.Del_string_m.toFixed(3)} m</span>
                </div>
              )}
              <div className="flex justify-between text-[12px] font-mono">
                <span className="text-muted-foreground">Dpp (1.2× U90%):</span>
                <span className="font-bold text-blue-400">{en50341.fastFront.Dpp_m.toFixed(3)} m</span>
              </div>
              <div className="text-[10px] text-muted-foreground font-mono pt-1 border-t border-border">
                ka(pe)={en50341.atmosphericFactors.ff_pe.toFixed(3)} · ka(pp)={en50341.atmosphericFactors.ff_pp.toFixed(3)} · Kg_ff={en50341.gapFactors.Kg_ff.toFixed(3)}
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-teal-400">
                Slow-Front Overvoltage (SI)
              </div>
              {en50341.slowFront.applicable ? (
                <>
                  <div className="flex justify-between text-[12px] font-mono">
                    <span className="text-muted-foreground">Del (Slow-Front):</span>
                    <span className="font-bold">{en50341.slowFront.Del_m?.toFixed(3)} m</span>
                  </div>
                  <div className="flex justify-between text-[12px] font-mono">
                    <span className="text-muted-foreground">Dpp (1.4× Ue2%):</span>
                    <span className="font-bold text-teal-400">{en50341.slowFront.Dpp_m?.toFixed(3)} m</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground font-mono pt-1 border-t border-border">
                    Kcs={en50341.slowFront.Kcs.toFixed(2)} · ka(sf)={en50341.atmosphericFactors.sf.toFixed(3)} · Kg_sf={en50341.gapFactors.Kg_sf.toFixed(2)}
                  </div>
                </>
              ) : (
                <p className="text-[12px] text-muted-foreground leading-relaxed">
                  Not required in Range I ({en50341.inputs.Us_kV} kV ≤ 245 kV) per BS EN 50341-1 Section E.4.1. Enable toggle in Inspector to force evaluation.
                </p>
              )}
            </div>

            <div className="bg-card border border-border rounded-xl p-4 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Power Frequency (50 Hz)
              </div>
              <div className="flex justify-between text-[12px] font-mono">
                <span className="text-muted-foreground">D50Hz_p_e:</span>
                <span className="font-bold">{en50341.powerFrequency.D50Hz_pe_m.toFixed(3)} m</span>
              </div>
              <div className="flex justify-between text-[12px] font-mono">
                <span className="text-muted-foreground">D50Hz_p_p:</span>
                <span className="font-bold text-amber-400">{en50341.powerFrequency.D50Hz_pp_m.toFixed(3)} m</span>
              </div>
              <div className="text-[10px] text-muted-foreground font-mono pt-1 border-t border-border">
                ka(pf)={en50341.atmosphericFactors.pf.toFixed(3)} · Kg_pf={en50341.gapFactors.Kg_pf.toFixed(3)}
              </div>
            </div>
          </div>

          {/* All 4 Gap Geometries Matrix */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <h3 className="text-[13px] font-bold text-foreground flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-400" />
                Table E.4 Gap Configuration Comparison Matrix
              </h3>
              <span className="text-[11px] font-mono text-muted-foreground">Us = {en50341.inputs.Us_kV} kV @ {en50341.inputs.altitudeM} m</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] text-left">
                <thead className="bg-accent/30 text-muted-foreground uppercase text-[10px] font-bold">
                  <tr>
                    <th className="p-3">Gap Geometry</th>
                    <th className="p-3">Kg_sf</th>
                    <th className="p-3">Del (FF)</th>
                    <th className="p-3">Dpp (FF)</th>
                    <th className="p-3">D50Hz P-E</th>
                    <th className="p-3">D50Hz P-P</th>
                    <th className="p-3">Gov Del</th>
                    <th className="p-3">Gov Dpp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  {en50341.allGapConfigsMatrix.map((row) => {
                    const isSelected = row.config === en50341.inputs.gapConfig;
                    return (
                      <tr key={row.config} className={isSelected ? "bg-blue-500/10 font-bold" : ""}>
                        <td className="p-3 font-sans">{row.label}</td>
                        <td className="p-3">{row.Kg_sf.toFixed(2)}</td>
                        <td className="p-3">{row.Del_ff_m.toFixed(3)} m</td>
                        <td className="p-3">{row.Dpp_ff_m.toFixed(3)} m</td>
                        <td className="p-3">{row.D50Hz_pe_m.toFixed(3)} m</td>
                        <td className="p-3">{row.D50Hz_pp_m.toFixed(3)} m</td>
                        <td className="p-3 text-blue-400">{row.governingDel_m.toFixed(3)} m</td>
                        <td className="p-3 text-teal-400">{row.governingDpp_m.toFixed(3)} m</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: IEEE Std 1427-2020 Annex B */}
      {tab === "ieee1427" && (
        <div className="space-y-5">
          {/* Slide 26 style Summary Table */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <h3 className="text-[13px] font-bold text-foreground">
                IEEE Std 1427 Annex B — BIL vs BSL Minimum Clearances Summary
              </h3>
              <span className="text-[11px] font-mono text-muted-foreground">
                Site Elevation: {ieee1427.inputs.altitudeM} m (δ = {ieee1427.insulation.delta.toFixed(4)})
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] text-left">
                <thead className="bg-accent/30 text-muted-foreground uppercase text-[10px] font-bold">
                  <tr>
                    <th className="p-3">Clearance Basis</th>
                    <th className="p-3">Phase-to-Ground (m)</th>
                    <th className="p-3">Phase-to-Phase (m)</th>
                    <th className="p-3">Notes / Governing Condition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  <tr>
                    <td className="p-3 font-sans font-medium">BIL ({ieee1427.inputs.selectedBIL_kV} kV, Eq. 3)</td>
                    <td className="p-3 font-bold">{ieee1427.bilClearances.Sp_g_m.toFixed(2)} m</td>
                    <td className="p-3 font-bold">{ieee1427.bilClearances.Sp_p_m.toFixed(2)} m</td>
                    <td className="p-3 font-sans text-muted-foreground">Sp-g = BIL/526; Sp-p = 1.1 × Sp-g</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-sans font-medium">BSL — Sea Level</td>
                    <td className="p-3">{ieee1427.bslPhaseToGround.SLG_sea_m.toFixed(2)} m</td>
                    <td className="p-3">{ieee1427.bslPhaseToPhase.Spp_sea_m.toFixed(2)} m</td>
                    <td className="p-3 font-sans text-muted-foreground">
                      BSL P-G = {ieee1427.bslPhaseToGround.BSL_sea_kV.toFixed(0)} kV · BSL P-P ={" "}
                      {ieee1427.bslPhaseToPhase.BSLp_sea_kV.toFixed(0)} kV
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-sans font-medium">BSL — Site ({ieee1427.inputs.altitudeM} m)</td>
                    <td className="p-3 font-bold text-teal-400">{ieee1427.bslPhaseToGround.SLG_alt_m.toFixed(2)} m</td>
                    <td className="p-3 font-bold text-teal-400">{ieee1427.bslPhaseToPhase.Spp_alt_m.toFixed(2)} m</td>
                    <td className="p-3 font-sans text-muted-foreground">
                      BSL P-G = {ieee1427.bslPhaseToGround.BSL_alt_kV.toFixed(0)} kV · BSL P-P ={" "}
                      {ieee1427.bslPhaseToPhase.BSLp_alt_kV.toFixed(0)} kV
                    </td>
                  </tr>
                  <tr className="bg-blue-500/10 font-bold">
                    <td className="p-3 font-sans text-foreground">GOVERNING MINIMUM</td>
                    <td className="p-3 text-blue-400">{ieee1427.governing.Spg_m.toFixed(2)} m ({ieee1427.governing.Spg_driver})</td>
                    <td className="p-3 text-blue-400">{ieee1427.governing.Spp_m.toFixed(2)} m ({ieee1427.governing.Spp_driver})</td>
                    <td className="p-3 font-sans text-foreground">Max of BIL &amp; Site-Altitude BSL</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Surge Steepness & Insulation Coordination Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-card border border-border rounded-xl p-4 space-y-2.5">
              <h4 className="text-[12px] font-bold uppercase tracking-wider text-blue-400">
                Surge Travel &amp; Incoming Steepness
              </h4>
              <div className="space-y-1.5 text-[12px] font-mono">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Bundle Constant Ks (Table B.5):</span>
                  <span>{ieee1427.surgeSteepness.Ks}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">MTBS (Transformer / Bus):</span>
                  <span>{ieee1427.surgeSteepness.MTBS_transformer_yr} yr / {ieee1427.surgeSteepness.MTBS_equipment_yr} yr</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Min Distance dm (Tx / Bus):</span>
                  <span>{ieee1427.surgeSteepness.dm_transformer_km.toFixed(2)} km / {ieee1427.surgeSteepness.dm_equipment_km.toFixed(2)} km</span>
                </div>
                <div className="flex justify-between font-bold text-foreground pt-1 border-t border-border">
                  <span>Steepness S (Tx / Bus):</span>
                  <span>{ieee1427.surgeSteepness.S_transformer_kV_us} / {ieee1427.surgeSteepness.S_equipment_kV_us} kV/µs</span>
                </div>
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-4 space-y-2.5">
              <h4 className="text-[12px] font-bold uppercase tracking-wider text-teal-400">
                BIL Surge Voltages &amp; Crest Time
              </h4>
              <div className="space-y-1.5 text-[12px] font-mono">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Power Freq Bias V_PF (KPF={ieee1427.KPF}):</span>
                  <span>{ieee1427.VPF_kV.toFixed(2)} kV</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Transformer Crest Time t_T:</span>
                  <span>{ieee1427.insulation.tT_us.toFixed(3)} µs</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Incoming Crest Time t_crest:</span>
                  <span>{ieee1427.insulation.t_crest_us.toFixed(2)} µs</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Surge Et / Eb (excl. V_PF):</span>
                  <span>{ieee1427.insulation.Et_kV.toFixed(1)} kV / {ieee1427.insulation.Eb_kV.toFixed(1)} kV</span>
                </div>
                <div className="flex justify-between font-bold text-foreground pt-1 border-t border-border">
                  <span>Required BIL (Tx / Air):</span>
                  <span>{ieee1427.insulation.requiredBIL_transformer_kV.toFixed(1)} / {ieee1427.insulation.requiredBIL_selfRestoring_kV.toFixed(1)} kV</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CEA Benchmark */}
      {tab === "benchmark" && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h3 className="text-[13px] font-bold text-foreground">
              Statutory CEA Schedule-2 vs Altitude-Corrected Calculations
            </h3>
            <span className="text-[11px] font-mono text-muted-foreground">
              CEA Table Match: {ceaBenchmark.ceaSpec.label} ({ceaBenchmark.exactVoltageMatch ? "Exact" : "Nearest Fallback"})
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[12px] text-left">
              <thead className="bg-accent/30 text-muted-foreground uppercase text-[10px] font-bold">
                <tr>
                  <th className="p-3">Clearance Parameter</th>
                  <th className="p-3">CEA Schedule-2</th>
                  <th className="p-3">EN 50341-1</th>
                  <th className="p-3">IEEE 1427</th>
                  <th className="p-3">Recommended Design</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                <tr>
                  <td className="p-3 font-sans">Phase-to-Earth (Cond-Struct)</td>
                  <td className="p-3">{ceaBenchmark.ceaSpec.phaseToEarth.conductorStructure.toFixed(2)} m</td>
                  <td className="p-3">{en50341.governing.Del_m.toFixed(2)} m</td>
                  <td className="p-3">{ieee1427.governing.Spg_m.toFixed(2)} m</td>
                  <td className="p-3 font-bold text-blue-400">{ceaBenchmark.recommendedDesignPhaseToEarth_m.toFixed(2)} m</td>
                </tr>
                <tr>
                  <td className="p-3 font-sans">Phase-to-Phase (Cond-Cond)</td>
                  <td className="p-3">{ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor.toFixed(2)} m</td>
                  <td className="p-3">{en50341.governing.Dpp_m.toFixed(2)} m</td>
                  <td className="p-3">{ieee1427.governing.Spp_m.toFixed(2)} m</td>
                  <td className="p-3 font-bold text-teal-400">{ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2)} m</td>
                </tr>
                <tr>
                  <td className="p-3 font-sans">Safety Working / Sectional</td>
                  <td className="p-3 font-bold">{ceaBenchmark.ceaSpec.safetyWorkingClearanceM.toFixed(2)} m</td>
                  <td className="p-3 text-muted-foreground">—</td>
                  <td className="p-3 text-muted-foreground">—</td>
                  <td className="p-3">{ceaBenchmark.ceaSpec.safetyWorkingClearanceM.toFixed(2)} m</td>
                </tr>
                <tr>
                  <td className="p-3 font-sans">Live Conductor Ground Clearance</td>
                  <td className="p-3 font-bold">{ceaBenchmark.ceaSpec.groundClearanceM.toFixed(2)} m</td>
                  <td className="p-3 text-muted-foreground">—</td>
                  <td className="p-3 text-muted-foreground">—</td>
                  <td className="p-3">{ceaBenchmark.ceaSpec.groundClearanceM.toFixed(2)} m</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Altitude Sensitivity Curve */}
      {tab === "altitude" && (
        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[13px] font-bold text-foreground">
                Altitude Sensitivity Sweep (0 m – 3000 m)
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Required minimum air clearances increase at higher elevations due to reduced air density (ka / δ).
              </p>
            </div>
          </div>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={altitudeCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="altitudeM" tick={{ fontSize: 11 }} unit=" m" />
                <YAxis tick={{ fontSize: 11 }} unit=" m" />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "12px", color: "#f8fafc" }}
                />
                <Legend />
                <Line type="monotone" dataKey="en_Del_m" name="EN 50341 Del (m)" stroke="#3b82f6" strokeWidth={2} />
                <Line type="monotone" dataKey="en_Dpp_m" name="EN 50341 Dpp (m)" stroke="#14b8a6" strokeWidth={2} />
                <Line type="monotone" dataKey="ieee_Spg_m" name="IEEE 1427 Sp-g (m)" stroke="#f59e0b" strokeWidth={2} />
                <Line type="monotone" dataKey="ieee_Spp_m" name="IEEE 1427 Sp-p (m)" stroke="#a855f7" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* TAB 5: Equation Trace */}
      {tab === "trace" && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Full Standard Clause &amp; Verification Trace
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
                    {row.applicable && row.value !== null ? `${row.value.toFixed(3)} ${row.unit}` : "N/A"}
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
