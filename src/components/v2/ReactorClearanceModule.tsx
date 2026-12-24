"use client";

import { useState, useMemo } from "react";
import {
  Magnet, Settings2, AlertTriangle, CheckCircle2, XCircle,
  ShieldCheck, Activity, RotateCcw, ChevronDown, ChevronRight,
  FileText, FileSpreadsheet, Layers, Zap, HelpCircle, Flame, Cable
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend
} from "recharts";
import {
  computeReactorFieldSweep,
  computeFlagLossThicknessSweep,
  getDefaultReactorInput,
  getPresetReactorEddyBenchmark,
  getPresetReactorTcrCaseStudy,
  REACTOR_PLATE_MATERIALS,
  TERMINAL_TEMP_LIMITS_C,
  type ReactorClearanceInput,
  type ReactorClearanceResult,
  type ReactorCalcMode,
  type ReactorType,
  type PlateMaterialKey,
  type TerminalPlating,
  type LeadRoutingType,
  type SupportGroundingType,
  type RebarMitigationType,
  type FenceMitigationType,
} from "@/lib/reactorClearanceEngine";
import {
  REACTOR_CLEARANCES_REGISTRY,
  REACTOR_CLEARANCES_CLAUSE_META,
} from "@/lib/registries/reactorClearancesRegistry";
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
          className="flex-1 min-w-0 bg-card border border-border rounded-lg px-2.5 py-1.5 text-[12px] font-mono text-foreground focus:outline-none focus:border-teal-500/40 transition-colors"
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
        type="button"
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
export function ReactorClearanceInspector({
  inputs,
  onUpdate,
}: {
  inputs: ReactorClearanceInput;
  onUpdate: (next: ReactorClearanceInput) => void;
}) {
  const update = (partial: Partial<ReactorClearanceInput>) => {
    onUpdate({ ...inputs, ...partial });
  };

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-3 border-b border-border shrink-0 flex items-center justify-between">
        <div>
          <h3 className="text-[13px] font-bold text-foreground flex items-center gap-1.5">
            <Settings2 className="w-4 h-4 text-teal-400" />
            Air-Core Reactor Design
          </h3>
          <p className="text-[10px] text-muted-foreground/80 mt-0.5">
            Trench Magnetic &amp; Thermal · IEEE C57.16 · CEA
          </p>
        </div>
        <button
          type="button"
          onClick={() => onUpdate(getDefaultReactorInput("400kv_shunt"))}
          title="Reset to 400 kV Shunt Reactor Default"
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
              Reactor Preset
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onUpdate(getDefaultReactorInput("400kv_shunt"))}
                className="px-2 py-1.5 rounded-lg text-[10px] font-bold border border-border bg-card hover:bg-accent hover:border-teal-500/40 text-foreground transition-colors cursor-pointer"
              >
                400 kV Shunt
              </button>
              <button
                type="button"
                onClick={() => onUpdate(getPresetReactorTcrCaseStudy(inputs.calculationMode))}
                className="px-2 py-1.5 rounded-lg text-[10px] font-bold border border-border bg-card hover:bg-accent hover:border-teal-500/40 text-foreground transition-colors cursor-pointer"
              >
                TCR Case Study
              </button>
              <button
                type="button"
                onClick={() => onUpdate(getPresetReactorEddyBenchmark(inputs.calculationMode))}
                className="px-2 py-1.5 rounded-lg text-[10px] font-bold border border-border bg-card hover:bg-accent hover:border-teal-500/40 text-foreground transition-colors cursor-pointer"
              >
                Eddy Study
              </button>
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
                    id: "physics" as const satisfies ReactorCalcMode,
                    label: "Rigorous Physics",
                    align: "left-0",
                    heading: "First-Principles Electromagnetic Model",
                    body: "Computes two-wire rectangular loop inductance and Faraday EMF directly from cable spacing and OD; enforces strict dipole far-field bounds (Lw < 3D and r > 3D).",
                  },
                  {
                    id: "reproduction" as const satisfies ReactorCalcMode,
                    label: "PDF Reproduction",
                    align: "right-0",
                    heading: "Trench Paper Benchmark Verification",
                    body: "Reproduces exact SVC/TCR mock-up heat-run induced currents (4523 A tangential loop vs 23.5 A radial) alongside all worked thin-plate and MC1/MC2 checks.",
                  },
                ]
              ).map((m) => (
                <div key={m.id} className="relative group">
                  <button
                    type="button"
                    onClick={() => update({ calculationMode: m.id })}
                    title={`${m.heading}: ${m.body}`}
                    className={`w-full py-1.5 px-2.5 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                      inputs.calculationMode === m.id
                        ? "bg-teal-500/15 border-teal-500/50 text-teal-400"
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

        {/* Coil Geometry & Ratings */}
        <Section title="Reactor Ratings & Coil Geometry" accent="teal">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Application Type
              </label>
              <select
                value={inputs.reactorType}
                onChange={(e) => update({ reactorType: e.target.value as ReactorType })}
                className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
              >
                <option value="shunt">Shunt Reactor</option>
                <option value="series_current_limiting">Current Limiting</option>
                <option value="filter">Harmonic Filter</option>
                <option value="dc_smoothing">DC Smoothing</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Frequency
              </label>
              <div className="grid grid-cols-2 gap-1">
                {([50, 60] as const).map((hz) => (
                  <button
                    key={hz}
                    type="button"
                    onClick={() => update({ frequency_Hz: hz })}
                    className={`py-1.5 text-[11px] font-mono font-bold rounded-lg border cursor-pointer ${
                      inputs.frequency_Hz === hz
                        ? "bg-teal-500/15 border-teal-500/50 text-teal-400"
                        : "bg-card border-border text-muted-foreground"
                    }`}
                  >
                    {hz} Hz
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <InputField label="System Voltage" value={inputs.nominalVoltageKv} unit="kV"
              onChange={(v) => update({ nominalVoltageKv: v })} step={11} min={11} />
            <InputField label="Rated Current (I)" value={inputs.ratedCurrent_A} unit="A"
              onChange={(v) => update({ ratedCurrent_A: v })} step={50} min={10} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <InputField label="Inductance (L)" value={inputs.inductance_mH} unit="mH"
              onChange={(v) => update({ inductance_mH: v })} step={5} min={0.5} />
            <InputField label="Winding Turns (n)" value={inputs.turns_n} unit="turns"
              onChange={(v) => update({ turns_n: v })} step={5} min={1} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <InputField label="OD" value={inputs.outerDiameter_m} unit="m"
              onChange={(v) => update({ outerDiameter_m: v })} step={0.05} min={0.3} />
            <InputField label="ID" value={inputs.innerDiameter_m} unit="m"
              onChange={(v) => update({ innerDiameter_m: v })} step={0.05} min={0.1} />
            <InputField label="Length Lw" value={inputs.windingLength_m} unit="m"
              onChange={(v) => update({ windingLength_m: v })} step={0.05} min={0.2} />
          </div>
        </Section>

        {/* Stray Field & Site Clearances */}
        <Section title="Clearances & Stray Field Point" accent="blue">
          <div className="grid grid-cols-2 gap-2">
            <InputField
              label="Field Query Surface Dist"
              value={inputs.fieldCheckSurfaceDistance_m}
              unit="m"
              tooltip="Radial/slanted distance from outer winding surface; center radius r = OD/2 + offset"
              onChange={(v) => update({ fieldCheckSurfaceDistance_m: v })}
              step={0.1}
              min={0.05}
            />
            <InputField
              label="Angle Theta (θ)"
              value={inputs.fieldAngleTheta_deg}
              unit="deg"
              tooltip="0 deg = lateral midplane f(theta)=0.5; 90 deg = vertical coil axis"
              onChange={(v) => update({ fieldAngleTheta_deg: v })}
              step={15}
              min={0}
              max={90}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <InputField label="Radial Non-Loop Provided" value={inputs.actualRadialNonLoop_m} unit="m"
              onChange={(v) => update({ actualRadialNonLoop_m: v })} step={0.1} min={0.1} />
            <InputField label="Radial Loop Provided" value={inputs.actualRadialLoop_m} unit="m"
              onChange={(v) => update({ actualRadialLoop_m: v })} step={0.1} min={0.1} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <InputField label="Vertical Below Provided" value={inputs.actualVerticalBelow_m} unit="m"
              onChange={(v) => update({ actualVerticalBelow_m: v })} step={0.1} min={0.1} />
            <InputField label="Vertical Above Provided" value={inputs.actualVerticalAbove_m} unit="m"
              onChange={(v) => update({ actualVerticalAbove_m: v })} step={0.1} min={0.1} />
          </div>

          <div className="grid grid-cols-2 gap-2 items-end">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Perimeter Status
              </label>
              <button
                type="button"
                onClick={() => update({ isFenced: !inputs.isFenced })}
                className={`w-full py-1.5 px-2 text-[11px] font-bold rounded-lg border cursor-pointer transition-colors ${
                  inputs.isFenced
                    ? "bg-blue-500/15 border-blue-500/40 text-blue-400"
                    : "bg-amber-500/15 border-amber-500/40 text-amber-400"
                }`}
              >
                {inputs.isFenced ? "Fenced Compound" : "Unfenced (Open)"}
              </button>
            </div>
            <InputField label="Live Base Elevation" value={inputs.baseInsulatorBottomHeight_m} unit="m"
              tooltip="Minimum 2.60 m (8 ft 6 in) required when reactor is unfenced"
              onChange={(v) => update({ baseInsulatorBottomHeight_m: v })} step={0.1} min={0.5} />
          </div>
        </Section>

        {/* Plate Eddy Losses & Loop Study */}
        <Section title="Eddy Heating & Closed-Loop Study" accent="amber" defaultOpen={false}>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Nearby Conductive Member Material
            </label>
            <select
              value={inputs.plateMaterial}
              onChange={(e) => update({ plateMaterial: e.target.value as PlateMaterialKey })}
              className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
            >
              {Object.values(REACTOR_PLATE_MATERIALS).map((mat) => (
                <option key={mat.key} value={mat.key}>{mat.label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <InputField label="Thickness d" value={inputs.plateThickness_mm} unit="mm"
              onChange={(v) => update({ plateThickness_mm: v })} step={1} min={1} />
            <InputField label="Height h" value={inputs.plateHeight_mm} unit="mm"
              onChange={(v) => update({ plateHeight_mm: v })} step={10} min={10} />
            <InputField label="Peak Field" value={inputs.eddyFieldPeak_mT} unit="mT"
              onChange={(v) => update({ eddyFieldPeak_mT: v })} step={5} min={1} />
          </div>

          <div className="pt-2 border-t border-border/50 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              Parallel-Lead Rectangular Loop Parameters
            </div>
            <div className="grid grid-cols-2 gap-2">
              <InputField label="Radial Field B_r" value={inputs.loopRadialField_mT_rms} unit="mT"
                onChange={(v) => update({ loopRadialField_mT_rms: v })} step={1} min={0} />
              <InputField label="Run Length" value={inputs.loopLength_m} unit="m"
                onChange={(v) => update({ loopLength_m: v })} step={0.1} min={0.1} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <InputField label="Spacing" value={inputs.loopCableSpacing_m} unit="m"
                onChange={(v) => update({ loopCableSpacing_m: v })} step={0.02} min={0.02} />
              <InputField label="Cable OD" value={inputs.loopCableOD_mm} unit="mm"
                onChange={(v) => update({ loopCableOD_mm: v })} step={1} min={5} />
              <InputField label="R_dc" value={inputs.loopCableDcRes_mOhm_km} unit="mΩ/km"
                onChange={(v) => update({ loopCableDcRes_mOhm_km: v })} step={1} min={1} />
            </div>
          </div>
        </Section>

        {/* Terminal, Leads & Grounding */}
        <Section title="Terminals, Leads & Grounding" accent="purple" defaultOpen={false}>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Terminal Plating
              </label>
              <select
                value={inputs.terminalPlating}
                onChange={(e) => update({ terminalPlating: e.target.value as TerminalPlating })}
                className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
              >
                {Object.entries(TERMINAL_TEMP_LIMITS_C).map(([k, v]) => (
                  <option key={k} value={k}>
                    {k === "bare" ? "Bare" : k === "tin" ? "Tin" : "Ni / Ag"} ({v.maxTemp_C}°C)
                  </option>
                ))}
              </select>
            </div>
            <InputField label="Ambient Temp" value={inputs.ambientTemp_C} unit="°C"
              onChange={(v) => update({ ambientTemp_C: v })} step={5} min={0} max={60} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <InputField label="Flag Thickness" value={inputs.connectorFlagThickness_mm} unit="mm"
              tooltip="Recommended <= 12 mm (1/2 in) vertical in-plane to minimize flag eddy + I2R loss"
              onChange={(v) => update({ connectorFlagThickness_mm: v })} step={1} min={3} />
            <InputField label="Joint Offset" value={inputs.jointOffsetFromWinding_mm} unit="mm"
              tooltip="Keep bolted/crimped cable transition >= 200 mm (8 in) from winding outer surface"
              onChange={(v) => update({ jointOffsetFromWinding_mm: v })} step={25} min={0} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Flag Plane
              </label>
              <button
                type="button"
                onClick={() => update({ connectorVerticalInPlane: !inputs.connectorVerticalInPlane })}
                className={`w-full py-1.5 px-2 text-[10px] font-bold rounded-lg border cursor-pointer ${
                  inputs.connectorVerticalInPlane
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                    : "bg-red-500/15 border-red-500/40 text-red-400"
                }`}
              >
                {inputs.connectorVerticalInPlane ? "Vertical In-Plane" : "90° Out-of-Plane"}
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Lead Routing
              </label>
              <select
                value={inputs.leadRouting}
                onChange={(e) => update({ leadRouting: e.target.value as LeadRoutingType })}
                className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
              >
                <option value="radial_axial_stack">Radial + Axial Stack</option>
                <option value="tangential_loop">Tangential Parallel Loop</option>
                <option value="opposite_sides">Opposite-Sides Flag</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Last-10-ft Medium
              </label>
              <select
                value={inputs.connectionMedium}
                onChange={(e) => update({ connectionMedium: e.target.value as "cable" | "busbar" })}
                className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
              >
                <option value="cable">Stranded Cable (MCM)</option>
                <option value="busbar">Rigid Busbar (mm²)</option>
              </select>
            </div>
            {inputs.connectionMedium === "cable" ? (
              <InputField label="Provided Cable" value={inputs.providedCableTotal_MCM} unit="MCM"
                onChange={(v) => update({ providedCableTotal_MCM: v })} step={250} min={100} />
            ) : (
              <InputField label="Busbar Area" value={inputs.providedBusbarArea_mm2} unit="mm²"
                onChange={(v) => update({ providedBusbarArea_mm2: v })} step={100} min={100} />
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-border/50">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Insulator Base Grounding
              </label>
              <select
                value={inputs.supportGrounding}
                onChange={(e) => update({ supportGrounding: e.target.value as SupportGroundingType })}
                className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
              >
                <option value="single_point_star">Single-Point Star Grounding</option>
                <option value="daisy_chain_open">Open Daisy-Chain (Unclosed)</option>
                <option value="closed_ring">Closed Grounding Ring (Loop Hazard)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Foundation Rebar Mitigation
              </label>
              <select
                value={inputs.rebarMitigation}
                onChange={(e) => update({ rebarMitigation: e.target.value as RebarMitigationType })}
                className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
              >
                <option value="mc2_clearance">Elevated Above MC2 Clearance</option>
                <option value="rubber_hose_isolated">Rubber-Hose Isolated Crossovers</option>
                <option value="fiberglass_mesh">Non-Metallic Fiberglass Mesh</option>
                <option value="al_shield_plate">Aluminum Eddy Shield Plate</option>
                <option value="unmitigated_steel_grid">Unmitigated Wire-Tied Rebar Grid</option>
              </select>
            </div>
            {inputs.isFenced && (
              <div className="space-y-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                    Perimeter Fence Mitigation
                  </label>
                  <select
                    value={inputs.fenceMitigation}
                    onChange={(e) => update({ fenceMitigation: e.target.value as FenceMitigationType })}
                    className="w-full bg-card border border-border rounded-lg px-2 py-1.5 text-[11px] text-foreground"
                  >
                    <option value="sectionalized_5_15m_isolated">Sectionalized Single-Point Grounded</option>
                    <option value="non_metallic">Non-Metallic (FRP / Polymer) Fence</option>
                    <option value="continuous_grounded_loop">Continuous Multi-Point Grounded Metallic</option>
                  </select>
                </div>
                {inputs.fenceMitigation === "sectionalized_5_15m_isolated" && (
                  <InputField label="Panel Ground Interval" value={inputs.fenceGroundInterval_m} unit="m"
                    onChange={(v) => update({ fenceGroundInterval_m: v })} step={1} min={2} max={30} />
                )}
              </div>
            )}
          </div>
        </Section>
      </div>
    </div>
  );
}

// ─── 2D Reactor Elevation & Magnetic Clearance Envelope SVG ───
function ReactorClearanceSvg({
  inputs,
  result,
}: {
  inputs: ReactorClearanceInput;
  result: ReactorClearanceResult;
}) {
  const { outerDiameter_m: OD, innerDiameter_m: ID, windingLength_m: Lw, actualRadialLoop_m } = inputs;
  const { MC1_m, MC2_m, ventilation_1_5T_m, electricalPg_m } = result.clearances;
  const maxSpanRight = Math.max(MC2_m, actualRadialLoop_m, electricalPg_m, 2.5);
  const totalHalfWidth_m = OD / 2 + maxSpanRight + 0.8;
  const totalHeight_m = inputs.baseInsulatorBottomHeight_m + Lw + Math.max(MC2_m, 1.5) + 0.8;

  const svgW = 700;
  const svgH = 330;
  const groundY = svgH - 36;
  const cx = svgW / 2;

  const scaleX = 295 / totalHalfWidth_m;
  const scaleY = (groundY - 24) / totalHeight_m;
  const scale = Math.min(scaleX, scaleY);

  const odPx = OD * scale;
  const idPx = Math.min(ID, OD * 0.9) * scale;
  const lwPx = Lw * scale;
  const basePx = inputs.baseInsulatorBottomHeight_m * scale;
  const coilBottomY = groundY - basePx;
  const coilTopY = coilBottomY - lwPx;

  const mc1Px = MC1_m * scale;
  const mc2Px = MC2_m * scale;
  const ventPx = ventilation_1_5T_m * scale;
  const elecPx = electricalPg_m * scale;

  return (
    <div className="bg-card border border-border rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Magnet className="w-4 h-4 text-teal-400" />
          <h3 className="text-[12px] font-bold text-foreground uppercase tracking-wider">
            2D Reactor Elevation &amp; Magnetic Clearance Zones (MC1 / MC2 / 1.5T)
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
          <span className="text-muted-foreground">MC1 = <strong className="text-amber-400">{MC1_m.toFixed(2)} m</strong></span>
          <span className="text-muted-foreground">MC2 = <strong className="text-teal-400">{MC2_m.toFixed(2)} m</strong></span>
          <span className="text-muted-foreground">Vent 1.5T = <strong className="text-blue-400">{ventilation_1_5T_m.toFixed(2)} m</strong></span>
        </div>
      </div>

      <div className="w-full overflow-hidden rounded-xl border border-border/50 bg-slate-950/70">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto select-none">
          {/* Ground & Rebar slab */}
          <line x1="20" y1={groundY} x2={svgW - 20} y2={groundY} stroke="#64748b" strokeWidth="2" />
          <line x1={cx - odPx / 2 - mc2Px - 16} y1={groundY + 7} x2={cx + odPx / 2 + mc2Px + 16} y2={groundY + 7}
            stroke="#475569" strokeWidth="2" strokeDasharray="6,4" />
          <text x="26" y={groundY + 24} fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
            Grade Level / Foundation Rebar (Check vertical clearance &gt;= {result.clearances.governingVerticalBelow_m.toFixed(2)} m)
          </text>

          {/* MC2 Closed-Loop Boundary Box */}
          <rect
            x={cx - odPx / 2 - mc2Px}
            y={Math.max(12, coilTopY - mc2Px)}
            width={odPx + 2 * mc2Px}
            height={Math.min(groundY, coilBottomY + mc2Px) - Math.max(12, coilTopY - mc2Px)}
            rx="10"
            fill="rgba(20, 184, 166, 0.06)"
            stroke="#14b8a6"
            strokeWidth="1.5"
            strokeDasharray="6,4"
          />
          <text x={cx + odPx / 2 + mc2Px - 6} y={Math.max(24, coilTopY - mc2Px + 14)} textAnchor="end"
            fill="#2dd4bf" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
            MC2 = {MC2_m.toFixed(2)} m (Closed Loops)
          </text>

          {/* MC1 Open Metal Boundary Box */}
          <rect
            x={cx - odPx / 2 - mc1Px}
            y={Math.max(16, coilTopY - mc1Px)}
            width={odPx + 2 * mc1Px}
            height={Math.min(groundY, coilBottomY + mc1Px) - Math.max(16, coilTopY - mc1Px)}
            rx="6"
            fill="rgba(245, 158, 11, 0.06)"
            stroke="#f59e0b"
            strokeWidth="1.25"
            strokeDasharray="4,3"
          />
          <text x={cx - odPx / 2 - mc1Px + 6} y={Math.max(28, coilTopY - mc1Px + 13)} textAnchor="start"
            fill="#fbbf24" fontSize="9.5" fontFamily="monospace" fontWeight="bold">
            MC1 = {MC1_m.toFixed(2)} m (Open Metal)
          </text>

          {/* Electrical P-G Envelope */}
          <line
            x1={cx + odPx / 2 + elecPx}
            y1={coilTopY}
            x2={cx + odPx / 2 + elecPx}
            y2={coilBottomY}
            stroke="#a855f7"
            strokeWidth="2"
            strokeDasharray="3,3"
          />
          <text x={cx + odPx / 2 + elecPx + 5} y={coilTopY + lwPx / 2}
            fill="#c084fc" fontSize="9" fontFamily="monospace">
            P-G {electricalPg_m.toFixed(2)} m
          </text>

          {/* Support Insulators & Single-Point Stand */}
          {[-0.36, 0.36].map((frac, idx) => {
            const xPos = cx + frac * odPx;
            return (
              <g key={idx}>
                <rect x={xPos - 4} y={coilBottomY} width="8" height={basePx * 0.45} fill="#64748b" />
                <line x1={xPos} y1={coilBottomY + basePx * 0.45} x2={xPos} y2={groundY} stroke="#94a3b8" strokeWidth="3" />
              </g>
            );
          })}

          {/* Bottom Ventilation Clearance 1.5T indicator */}
          <line x1={cx - idPx / 2} y1={coilBottomY} x2={cx - idPx / 2} y2={Math.min(groundY - 4, coilBottomY + ventPx)}
            stroke="#38bdf8" strokeWidth="1.5" />
          <text x={cx} y={Math.min(groundY - 6, coilBottomY + Math.min(ventPx, basePx * 0.5))}
            textAnchor="middle" fill="#38bdf8" fontSize="9" fontFamily="monospace">
            1.5T vent ({ventilation_1_5T_m.toFixed(2)} m) · Base {inputs.baseInsulatorBottomHeight_m.toFixed(2)} m
          </text>

          {/* Reactor Hollow Cylinder Cross-Section */}
          <rect
            x={cx - odPx / 2}
            y={coilTopY}
            width={odPx}
            height={lwPx}
            fill="rgba(56, 189, 248, 0.22)"
            stroke="#38bdf8"
            strokeWidth="2"
          />
          {/* Inner Air Duct */}
          <rect
            x={cx - idPx / 2}
            y={coilTopY + 1}
            width={idPx}
            height={Math.max(4, lwPx - 2)}
            fill="#020617"
            stroke="#334155"
            strokeWidth="1"
            strokeDasharray="2,2"
          />
          {/* Top & Bottom Spiders */}
          <line x1={cx - odPx / 2 - 4} y1={coilTopY} x2={cx + odPx / 2 + 4} y2={coilTopY} stroke="#e2e8f0" strokeWidth="3" />
          <line x1={cx - odPx / 2 - 4} y1={coilBottomY} x2={cx + odPx / 2 + 4} y2={coilBottomY} stroke="#e2e8f0" strokeWidth="3" />

          <text x={cx} y={coilTopY + lwPx / 2 - 4} textAnchor="middle" fill="#f8fafc" fontSize="10" fontFamily="monospace" fontWeight="bold">
            OD {OD.toFixed(2)} m
          </text>
          <text x={cx} y={coilTopY + lwPx / 2 + 10} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
            ID {ID.toFixed(2)} m · Lw {Lw.toFixed(2)} m
          </text>
        </svg>
      </div>
    </div>
  );
}

// ─── Main Canvas Component ───
export function ReactorClearanceCanvas({
  inputs,
  result,
}: {
  inputs: ReactorClearanceInput;
  result: ReactorClearanceResult;
}) {
  const [tab, setTab] = useState<"overview" | "charts" | "checklist" | "trace">("overview");
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const { downloadReactorExcel } = await import("@/lib/export/reactorExcelExport");
      await downloadReactorExcel(result);
    } catch (err) {
      console.error("Failed to export Reactor Excel:", err);
      alert("Failed to generate Excel workbook (.xlsx).");
    } finally {
      setIsExportingExcel(false);
    }
  };

  const fieldSweep = useMemo(() => computeReactorFieldSweep(inputs, 22), [inputs]);
  const flagSweep = useMemo(() => computeFlagLossThicknessSweep(inputs), [inputs]);
  const optimalFlagPoint = useMemo(
    () => flagSweep.reduce((best, p) => (p.totalLoss_W < best.totalLoss_W ? p : best), flagSweep[0]),
    [flagSweep]
  );

  const statusTone =
    result.overallStatus === "PASS"
      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
      : result.overallStatus === "WARNING"
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : "bg-red-500/15 text-red-400 border-red-500/30";

  const selectedLimit = TERMINAL_TEMP_LIMITS_C[inputs.terminalPlating];

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* Top Status & Standard Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card border border-border rounded-2xl p-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-[16px] font-bold text-foreground">
              Air-Core Reactor Clearances, Eddy Losses &amp; Support Grounding
            </h2>
            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusTone}`}>
              OVERALL: {result.overallStatus}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-accent/60 text-muted-foreground border border-border">
              {inputs.calculationMode === "reproduction" ? "PDF REPRODUCTION" : "RIGOROUS PHYSICS"}
            </span>
          </div>
          <p className="text-[12px] text-muted-foreground mt-1">
            {inputs.nominalVoltageKv} kV · {inputs.frequency_Hz} Hz · {inputs.ratedCurrent_A} A ·{" "}
            X = {result.reactance_ohm.toFixed(2)} Ω ({result.reactivePower_Mvar_singlePhase.toFixed(2)} Mvar/ph)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <VerificationBadge tag={result.worstCaseVerification} />
          <button
            type="button"
            onClick={() => void handleExportExcel()}
            disabled={isExportingExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/40 text-emerald-400 text-[11.5px] font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{isExportingExcel ? "Exporting..." : "Export Excel (.xlsx)"}</span>
          </button>
        </div>
      </div>

      {/* Near-Field Dipole Guard Banner */}
      {!result.strayField.isFarFieldValid && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-[12px] text-amber-900 dark:text-amber-200/90 leading-relaxed">
            <strong className="text-amber-950 dark:text-amber-300">NEAR_FIELD_APPROXIMATION Guard Active:</strong>{" "}
            Current query center radius ratio <code className="font-mono">r/D = {result.strayField.rOverD.toFixed(2)}</code> and{" "}
            <code className="font-mono">Lw/D = {result.strayField.LwOverD.toFixed(2)}</code>. Dipole loop equation requires{" "}
            <code className="font-mono">Lw &lt; 3D</code> and <code className="font-mono">r &gt; 3D</code>; treat near-field{" "}
            <code className="font-mono">|B|</code> values as indicative until confirmed by manufacturer FEM analysis.
          </div>
        </div>
      )}

      {/* Warnings Strip */}
      {result.warnings.length > 0 && (
        <div className="bg-red-500/8 border border-red-500/25 rounded-xl p-3.5 space-y-1.5">
          {result.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 text-[11.5px] text-red-300/90">
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-card border border-border rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Governing Loop Clearance
            </span>
            <ShieldCheck className={`w-4 h-4 ${result.clearances.radialLoopOk ? "text-emerald-400" : "text-red-400"}`} />
          </div>
          <div className="text-[22px] font-bold font-mono text-foreground">
            {result.clearances.governingRadialLoop_m.toFixed(2)} m
          </div>
          <div className="text-[10.5px] text-muted-foreground font-mono">
            MC1: {result.clearances.MC1_m.toFixed(2)} m · MC2: {result.clearances.MC2_m.toFixed(2)} m
          </div>
          <div className="text-[10px] text-teal-400 font-semibold">
            Driver: {result.clearances.governingDriver} · Provided {inputs.actualRadialLoop_m.toFixed(2)} m
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Stray Magnetic Flux |B|
            </span>
            <Magnet className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-[22px] font-bold font-mono text-foreground">
            {result.strayField.B_rms_mT.toFixed(2)} mT
          </div>
          <div className="text-[10.5px] text-muted-foreground font-mono">
            @ MC1: {result.strayField.B_at_MC1_mT.toFixed(1)} mT · @ MC2: {result.strayField.B_at_MC2_mT.toFixed(1)} mT
          </div>
          <div className={`text-[10px] font-semibold ${result.strayField.isFarFieldValid ? "text-emerald-400" : "text-amber-400"}`}>
            {result.strayField.dipoleValidityStatus}
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Thin-Plate Eddy Loss (p)
            </span>
            <Flame className={`w-4 h-4 ${result.eddyLoss.isFerromagnetic ? "text-red-400" : "text-amber-400"}`} />
          </div>
          <div className="text-[22px] font-bold font-mono text-foreground">
            {result.eddyLoss.specificEddyLoss_W_m.toFixed(1)} W/m
          </div>
          <div className="text-[10.5px] text-muted-foreground font-mono">
            Skin δ = {result.eddyLoss.skinDepth_mm.toFixed(1)} mm · γ = {result.eddyLoss.gamma.toFixed(2)}
          </div>
          <div className={`text-[10px] font-semibold ${result.eddyLoss.isThinPlateValid && !result.eddyLoss.isFerromagnetic ? "text-emerald-400" : "text-amber-400"}`}>
            {result.eddyLoss.isFerromagnetic
              ? "Ferromagnetic Material!"
              : result.eddyLoss.isThinPlateValid
              ? "Thin-Plate d < δ Valid"
              : "Thick Plate (d >= δ)"}
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Induced Loop Current
            </span>
            <Zap className={`w-4 h-4 ${result.connection.isLeadRoutingOk ? "text-emerald-400" : "text-red-400"}`} />
          </div>
          <div className="text-[22px] font-bold font-mono text-foreground">
            {result.loopCurrent.effectiveCurrentForSelectedRouting_A_rms.toFixed(1)} A
          </div>
          <div className="text-[10.5px] text-muted-foreground font-mono">
            EMF: {result.loopCurrent.inducedEmf_V_rms.toFixed(2)} V · 2f: {result.loopCurrent.mechanicalVibrationFreq_Hz} Hz
          </div>
          <div className={`text-[10px] font-semibold ${result.connection.isLeadRoutingOk ? "text-emerald-400" : "text-red-400"}`}>
            {inputs.leadRouting === "radial_axial_stack"
              ? "Radial Routing (Low Loop)"
              : inputs.leadRouting === "tangential_loop"
              ? "Tangential Loop Hazard!"
              : "Opposite-Sides +25% Temp"}
          </div>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex items-center gap-1.5 border-b border-border pb-2 overflow-x-auto">
        {(
          [
            { id: "overview", label: "Clearance Geometry & Matrix", icon: Layers },
            { id: "charts", label: "Field Decay & Flag Loss Curves", icon: Activity },
            { id: "checklist", label: "Terminal & Grounding Audit", icon: Cable },
            { id: "trace", label: "Equation Verification Trace", icon: FileText },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer shrink-0 ${
                active
                  ? "bg-teal-500/15 text-teal-400 border border-teal-500/30"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview SVG + Compliance Matrix */}
      {tab === "overview" && (
        <div className="space-y-5">
          <ReactorClearanceSvg inputs={inputs} result={result} />

          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Site Clearance Envelope Check ({result.clearances.ceaSpec.systemVoltageKv} kV Class)
              </span>
              <span className="text-[11px] font-mono text-muted-foreground">
                Governing Driver: <strong className="text-teal-400">{result.clearances.governingDriver}</strong>
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="bg-accent/40 text-muted-foreground text-[10px] uppercase tracking-wider">
                  <tr>
                    <th className="text-left p-3">Zone / Axis</th>
                    <th className="text-right p-3">Magnetic / Vent Req.</th>
                    <th className="text-right p-3">CEA Electrical P-G</th>
                    <th className="text-right p-3">Governing Required</th>
                    <th className="text-right p-3">Site Provided</th>
                    <th className="text-center p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  <tr>
                    <td className="p-3 font-sans font-medium text-foreground">Radial to Open Metal (MC1)</td>
                    <td className="p-3 text-right">{result.clearances.MC1_m.toFixed(2)} m</td>
                    <td className="p-3 text-right">{result.clearances.electricalPg_m.toFixed(2)} m</td>
                    <td className="p-3 text-right font-bold">{result.clearances.governingRadialNonLoop_m.toFixed(2)} m</td>
                    <td className="p-3 text-right">{inputs.actualRadialNonLoop_m.toFixed(2)} m</td>
                    <td className="p-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${result.clearances.radialNonLoopOk ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
                        {result.clearances.radialNonLoopOk ? "PASS" : "FAIL"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-sans font-medium text-foreground">Radial to Closed Loops (MC2)</td>
                    <td className="p-3 text-right">{result.clearances.MC2_m.toFixed(2)} m</td>
                    <td className="p-3 text-right">{result.clearances.electricalPg_m.toFixed(2)} m</td>
                    <td className="p-3 text-right font-bold">{result.clearances.governingRadialLoop_m.toFixed(2)} m</td>
                    <td className="p-3 text-right">{inputs.actualRadialLoop_m.toFixed(2)} m</td>
                    <td className="p-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${result.clearances.radialLoopOk ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
                        {result.clearances.radialLoopOk ? "PASS" : "FAIL"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-sans font-medium text-foreground">Vertical Below Coil (Rebar / Vent 1.5T)</td>
                    <td className="p-3 text-right">{Math.max(result.clearances.MC2_m, result.clearances.ventilation_1_5T_m).toFixed(2)} m</td>
                    <td className="p-3 text-right">{result.clearances.ceaSpec.groundClearanceM.toFixed(2)} m</td>
                    <td className="p-3 text-right font-bold">{result.clearances.governingVerticalBelow_m.toFixed(2)} m</td>
                    <td className="p-3 text-right">{inputs.actualVerticalBelow_m.toFixed(2)} m</td>
                    <td className="p-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${result.clearances.verticalBelowOk ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
                        {result.clearances.verticalBelowOk ? "PASS" : "FAIL"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-sans font-medium text-foreground">Vertical Above Coil (Overhead Loop MC2)</td>
                    <td className="p-3 text-right">{result.clearances.MC2_m.toFixed(2)} m</td>
                    <td className="p-3 text-right">—</td>
                    <td className="p-3 text-right font-bold">{result.clearances.MC2_m.toFixed(2)} m</td>
                    <td className="p-3 text-right">{inputs.actualVerticalAbove_m.toFixed(2)} m</td>
                    <td className="p-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${result.clearances.verticalAboveOk ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
                        {result.clearances.verticalAboveOk ? "PASS" : "FAIL"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-sans font-medium text-foreground">Personnel Live Base Height</td>
                    <td className="p-3 text-right">{inputs.isFenced ? "Fenced" : `${result.clearances.unfencedMinBaseHeight_m.toFixed(2)} m`}</td>
                    <td className="p-3 text-right">{result.clearances.ceaSpec.groundClearanceM.toFixed(2)} m</td>
                    <td className="p-3 text-right font-bold">{inputs.isFenced ? "Fenced OK" : `${result.clearances.unfencedMinBaseHeight_m.toFixed(2)} m`}</td>
                    <td className="p-3 text-right">{inputs.baseInsulatorBottomHeight_m.toFixed(2)} m</td>
                    <td className="p-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${result.clearances.personnelElevationOk ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
                        {result.clearances.personnelElevationOk ? "PASS" : "FAIL"}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Field Decay & Flag Loss Charts */}
      {tab === "charts" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Stray Magnetic Field Decay 1/r^3 */}
            <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
              <div>
                <h3 className="text-[13px] font-bold text-foreground">
                  Stray Magnetic Flux Decay (|B| proportional to 1/r³)
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Lateral flux density vs radial distance from outer winding surface (θ = {inputs.fieldAngleTheta_deg}°).
                </p>
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={fieldSweep}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="surfaceDistance_m" tick={{ fontSize: 10 }} unit=" m" />
                    <YAxis tick={{ fontSize: 10 }} unit=" mT" />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "11px", color: "#f8fafc" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Line type="monotone" dataKey="B_rms_mT" name="Stray |B| (mT rms)" stroke="#14b8a6" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Connector Flag Thickness Loss Optimization */}
            <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-bold text-foreground">
                    Connector Flag Loss Optimization ({inputs.frequency_Hz} Hz)
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    I²R conduction vs eddy heating across aluminum flag thickness; optimum at{" "}
                    <strong className="text-teal-400">{optimalFlagPoint.thickness_mm} mm</strong> ({optimalFlagPoint.totalLoss_W.toFixed(1)} W).
                  </p>
                </div>
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={flagSweep}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="thickness_mm" tick={{ fontSize: 10 }} unit=" mm" />
                    <YAxis tick={{ fontSize: 10 }} unit=" W" />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "11px", color: "#f8fafc" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Line type="monotone" dataKey="i2rLoss_W" name="I²R Loss (W)" stroke="#3b82f6" strokeWidth={1.75} />
                    <Line type="monotone" dataKey="eddyLoss_W" name="Eddy Loss (W)" stroke="#f59e0b" strokeWidth={1.75} />
                    <Line type="monotone" dataKey="totalLoss_W" name="Total Flag Loss (W)" stroke="#14b8a6" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* TCR Experimental Heat-Run Comparison Card */}
          <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[13px] font-bold text-foreground">
                  SVC / TCR Cable Routing Comparison (Trench Heat-Run Benchmark at 30.5 mT rms)
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Analytical loop current (two-wire rectangular model):{" "}
                  <strong className="font-mono text-foreground">{result.loopCurrent.analyticalLoopCurrent_A_rms.toFixed(1)} A rms</strong>
                </p>
              </div>
              <VerificationBadge tag={REACTOR_CLEARANCES_CLAUSE_META[REACTOR_CLEARANCES_REGISTRY.reactorLoopInductanceModel].verification} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12px]">
              <div className="p-3 rounded-xl bg-red-500/8 border border-red-500/25 space-y-1">
                <div className="font-bold text-red-400">Tangential Clamped Loop (Flawed Practice)</div>
                <div className="font-mono text-[11px] text-muted-foreground">
                  Top Cable: 4523 A induced (209 K rise, 30 min) · Bottom Cable: 4406 A induced (225 K rise)
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/8 border border-emerald-500/25 space-y-1">
                <div className="font-bold text-emerald-400">Radial + Axially Stacked Routing (Recommended)</div>
                <div className="font-mono text-[11px] text-muted-foreground">
                  Top Cable: 23.5 A (19 K rise, 90 min) · Middle: 5.8 A (16 K) · Bottom: 35.3 A (19 K)
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Terminal, Leads & Grounding Checklist */}
      {tab === "checklist" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h3 className="text-[13px] font-bold text-foreground">Terminal &amp; Last-10-ft Connection Audit</h3>
              <span className="text-[11px] font-mono text-teal-400">
                Limit: {selectedLimit.maxTemp_C}°C ({selectedLimit.maxRise_C} K rise @ 40°C)
              </span>
            </div>
            {[
              {
                label: inputs.connectionMedium === "cable"
                  ? `Heat-Sink Cable Sizing (>= ${result.connection.requiredCable_MCM.toFixed(0)} MCM / ${result.connection.requiredCable_mm2.toFixed(0)} mm²)`
                  : `Heat-Sink Busbar Area (>= ${result.connection.requiredBusbar_mm2.toFixed(0)} mm² @ 0.775 A/mm²)`,
                detail: inputs.connectionMedium === "cable"
                  ? `Provided: ${inputs.providedCableTotal_MCM} MCM`
                  : `Provided: ${inputs.providedBusbarArea_mm2} mm²`,
                ok: result.connection.isAmpacityHeatSinkOk,
              },
              {
                label: "Connector Flag Thickness (<= 12 mm recommended)",
                detail: `Provided: ${inputs.connectorFlagThickness_mm} mm (Optimal ≈ ${result.connection.estimatedFlagOptimalThickness_mm} mm)`,
                ok: result.connection.isFlagThicknessOk,
              },
              {
                label: "Vertical In-Plane Connector Flag Orientation",
                detail: inputs.connectorVerticalInPlane ? "In-plane vertical" : "90° out-of-plane (+45–50 W eddy penalty)",
                ok: result.connection.isOrientationOk,
              },
              {
                label: "Crimp / Transition Joint Offset (>= 200 mm / 8 in from winding)",
                detail: `Provided offset: ${inputs.jointOffsetFromWinding_mm} mm (stray field < 50% beyond 200 mm)`,
                ok: result.connection.isJointOffsetOk,
              },
              {
                label: "Radial Exit & Axial Stacking of Parallel Leads",
                detail: `Selected: ${inputs.leadRouting}`,
                ok: result.connection.isLeadRoutingOk,
              },
            ].map((item, idx) => (
              <div key={idx} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-accent/25 border border-border/50">
                {item.ok
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  : <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
                <div className="text-[12px]">
                  <div className="font-semibold text-foreground">{item.label}</div>
                  <div className="text-[11px] font-mono text-muted-foreground mt-0.5">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h3 className="text-[13px] font-bold text-foreground">Support, Foundation Rebar &amp; Fence Audit</h3>
              <span className={`text-[11px] font-bold ${result.grounding.overallChecklistPass ? "text-emerald-400" : "text-red-400"}`}>
                {result.grounding.overallChecklistPass ? "COMPLIANT" : "ACTION REQUIRED"}
              </span>
            </div>
            {[
              {
                label: "Insulator Support Base Grounding (Single-Point / Open Daisy-Chain)",
                detail: `Selected: ${inputs.supportGrounding}`,
                ok: result.grounding.isSupportGroundingOk,
              },
              {
                label: "Foundation Rebar Closed-Loop Mitigation",
                detail: `Selected: ${inputs.rebarMitigation} (Req vertical clearance ${result.clearances.governingVerticalBelow_m.toFixed(2)} m)`,
                ok: result.grounding.isRebarMitigationOk,
              },
              {
                label: inputs.isFenced
                  ? "Perimeter Fence Sectionalization & Single-Point Grounding"
                  : "Unfenced Personnel Live-Part Elevation (>= 2.60 m)",
                detail: inputs.isFenced
                  ? `${inputs.fenceMitigation}${inputs.fenceMitigation === "sectionalized_5_15m_isolated" ? ` (${inputs.fenceGroundInterval_m} m panel spacing)` : ""}`
                  : `Live base height: ${inputs.baseInsulatorBottomHeight_m.toFixed(2)} m`,
                ok: inputs.isFenced ? result.grounding.isFenceMitigationOk : result.clearances.personnelElevationOk,
              },
              {
                label: "Conductive Plate Non-Ferromagnetic Check",
                detail: `Material: ${REACTOR_PLATE_MATERIALS[inputs.plateMaterial].label}`,
                ok: !result.eddyLoss.isFerromagnetic,
              },
            ].map((item, idx) => (
              <div key={idx} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-accent/25 border border-border/50">
                {item.ok
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  : <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
                <div className="text-[12px]">
                  <div className="font-semibold text-foreground">{item.label}</div>
                  <div className="text-[11px] font-mono text-muted-foreground mt-0.5">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Clause Trace */}
      {tab === "trace" && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Full Trench / IEEE C57.16 / CEA Equation &amp; Clause Trace
            </span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
          <VerificationBadge tag={result.worstCaseVerification} />
          <button
            type="button"
            onClick={() => void handleExportExcel()}
            disabled={isExportingExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/40 text-emerald-400 text-[11.5px] font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{isExportingExcel ? "Exporting..." : "Export Excel (.xlsx)"}</span>
          </button>
        </div>
          </div>
          <div className="divide-y divide-border">
            {result.traceRows.map((row) => (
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
