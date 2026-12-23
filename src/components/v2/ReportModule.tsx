"use client";

import { useState } from "react";
import { Download, FileText, FileJson, Activity, ShieldAlert, Cable, Database, Maximize2, CloudLightning, Magnet, Compass } from "lucide-react";
import type { ProjectState } from "@/lib/workspaceTypes";
import type { SCInputs, SCResults } from "@/lib/scForcesEngine";
import type { FaultInput, FaultResults } from "@/lib/faultSolver";
import type { SagTensionInputs, SagTensionResults } from "@/lib/sagTensionEngine";
import type { AirClearancesUnifiedResult } from "@/lib/airClearancesEngine";
import type { LightningUnifiedResult } from "@/lib/lightningProtectionEngine";
import type { ReactorClearanceResult } from "@/lib/reactorClearanceEngine";
import type { EarthmatResult } from "@/lib/earthmatEngine";
import { VerificationBadge } from "@/components/dashboard/sc-forces/VerificationBadge";
import { formatClauseDisplay } from "@/lib/clauseRegistry";

interface ReportModuleProps {
  project: ProjectState;
  scResults: SCResults | null;
  faultResults: FaultResults | null;
  sagResults: SagTensionResults | null;
  airClearancesResults?: AirClearancesUnifiedResult | null;
  lightningResults?: LightningUnifiedResult | null;
  reactorResults?: ReactorClearanceResult | null;
  earthmatResults?: EarthmatResult | null;
  initialReport?: "dashboard" | "scforces" | "fault" | "sagtension" | "airclearances" | "lightning" | "reactorclearances" | "earthmat";
}

export function ReportModule({ project, scResults, faultResults, sagResults, airClearancesResults, lightningResults, reactorResults, earthmatResults, initialReport = "dashboard" }: ReportModuleProps) {
  const [activeReport, setActiveReport] = useState<"dashboard" | "scforces" | "fault" | "sagtension" | "airclearances" | "lightning" | "reactorclearances" | "earthmat">(initialReport);

  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(project, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `gridintel_project_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handlePrintSCForces = () => {
    if (scResults) {
      setActiveReport("scforces");
      setTimeout(() => {
        window.print();
      }, 500);
    } else {
      alert("No SC Forces results available to print.");
    }
  };

  const handlePrintFault = () => {
    if (faultResults) {
      setActiveReport("fault");
      setTimeout(() => {
        window.print();
      }, 500);
    } else {
      alert("No Fault Analysis results available to print.");
    }
  };

  const handlePrintSagTension = () => {
    if (sagResults) {
      setActiveReport("sagtension");
      setTimeout(() => {
        window.print();
      }, 500);
    } else {
      alert("No Sag-Tension results available to print.");
    }
  };

  const handlePrintAirClearances = () => {
    if (airClearancesResults) {
      setActiveReport("airclearances");
      setTimeout(() => {
        window.print();
      }, 500);
    } else {
      alert("No Air Clearances results available to print.");
    }
  };

  const handlePrintLightning = () => {
    if (lightningResults) {
      setActiveReport("lightning");
      setTimeout(() => {
        window.print();
      }, 500);
    } else {
      alert("No Lightning Protection results available to print.");
    }
  };

  const handlePrintReactor = () => {
    if (reactorResults) {
      setActiveReport("reactorclearances");
      setTimeout(() => {
        window.print();
      }, 500);
    } else {
      alert("No Air-Core Reactor results available to print.");
    }
  };

  const handlePrintEarthmat = () => {
    if (earthmatResults) {
      setActiveReport("earthmat");
      setTimeout(() => {
        window.print();
      }, 500);
    } else {
      alert("No Earthmat Design results available to print.");
    }
  };

  if (activeReport === "scforces" && scResults) {
    return <SCForcesReportTemplate inputs={project.scInputs} results={scResults} onBack={() => setActiveReport("dashboard")} />;
  }
  if (activeReport === "fault" && faultResults) {
    return <FaultReportTemplate inputs={project.faultInputs} results={faultResults} onBack={() => setActiveReport("dashboard")} />;
  }
  if (activeReport === "sagtension" && sagResults) {
    return <SagTensionReportTemplate inputs={project.sagInputs} results={sagResults} onBack={() => setActiveReport("dashboard")} />;
  }
  if (activeReport === "airclearances" && airClearancesResults) {
    return <AirClearancesReportTemplate results={airClearancesResults} onBack={() => setActiveReport("dashboard")} />;
  }
  if (activeReport === "lightning" && lightningResults) {
    return <LightningReportTemplate results={lightningResults} onBack={() => setActiveReport("dashboard")} />;
  }
  if (activeReport === "reactorclearances" && reactorResults) {
    return <ReactorReportTemplate results={reactorResults} onBack={() => setActiveReport("dashboard")} />;
  }
  if (activeReport === "earthmat" && earthmatResults) {
    return <EarthmatReportTemplate results={earthmatResults} onBack={() => setActiveReport("dashboard")} />;
  }

  return (
    <div className="p-6 max-w-5xl mx-auto pb-20 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-2">
          <Download className="w-5 h-5 text-blue-500" />
          Report Builder & Export
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1.5 max-w-2xl">
          Generate formal engineering documents for individual modules or export the complete project database.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Full Project Dump */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Project Database Dump</h3>
              <p className="text-[11px] text-muted-foreground">JSON Format</p>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground/80 flex-1 mb-6">
            Export all parameters, history states, and module configurations across the entire GridIntel project. Useful for automation or transferring states.
          </p>
          <button 
            onClick={handleExportJSON}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-500 text-white font-bold text-[13px] hover:bg-blue-600 transition-colors cursor-pointer"
          >
            <FileJson className="w-4 h-4" />
            Download Full Project JSON
          </button>
        </div>

        {/* SC Forces Report */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5 text-emerald-500" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">SC Forces (IEC 60865-1)</h3>
              <p className="text-[11px] text-muted-foreground">A4 PDF Report</p>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground/80 flex-1 mb-6">
            Generate a formal 7-page engineering document detailing short-circuit mechanical forces, air clearances, and full equation tracing.
          </p>
          <button 
            onClick={handlePrintSCForces}
            disabled={!scResults}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-white font-bold text-[13px] hover:bg-emerald-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-4 h-4" />
            {scResults ? "Generate & Print PDF" : "Missing Calculations"}
          </button>
        </div>

        {/* Fault Analysis Report */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Fault Analysis (IEC 60909)</h3>
                <p className="text-[11px] text-muted-foreground">A4 PDF Report</p>
              </div>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground/80 flex-1 mb-6">
            Detailed symmetrical and asymmetrical fault current calculations, sequence networks, and equipment ratings.
          </p>
          <button 
            onClick={handlePrintFault}
            disabled={!faultResults}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-[13px] hover:bg-amber-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-4 h-4" />
            {faultResults ? "Generate & Print PDF" : "Missing Calculations"}
          </button>
        </div>

        {/* Sag-Tension Report */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-500/10 border border-teal-500/30 flex items-center justify-center shrink-0">
                <Cable className="w-5 h-5 text-teal-500" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Sag-Tension Profile</h3>
                <p className="text-[11px] text-muted-foreground">A4 PDF Report</p>
              </div>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground/80 flex-1 mb-6">
            Stringing charts, tension profiles under various weather conditions (wind, ice), and safety clearances.
          </p>
          <button 
            onClick={handlePrintSagTension}
            disabled={!sagResults}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500 text-white font-bold text-[13px] hover:bg-teal-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-4 h-4" />
            {sagResults ? "Generate & Print PDF" : "Missing Calculations"}
          </button>
        </div>

        {/* Air Clearances Report */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-center justify-center shrink-0">
                <Maximize2 className="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Air Clearances &amp; Insulation</h3>
                <p className="text-[11px] text-muted-foreground">A4 PDF Report</p>
              </div>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground/80 flex-1 mb-6">
            BS EN 50341-1 Table E.5, IEEE Std 1427-2020 Annex B BIL/BSL summary, and CEA Schedule-2 benchmark report.
          </p>
          <button
            onClick={handlePrintAirClearances}
            disabled={!airClearancesResults}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-500 text-white font-bold text-[13px] hover:bg-purple-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-4 h-4" />
            {airClearancesResults ? "Generate & Print PDF" : "Missing Calculations"}
          </button>
        </div>

        {/* DSLP Lightning Protection Report */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center shrink-0">
                <CloudLightning className="w-5 h-5 text-cyan-500" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Lightning Protection (DSLP)</h3>
                <p className="text-[11px] text-muted-foreground">A4 PDF Report</p>
              </div>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground/80 flex-1 mb-6">
            Switchyard Direct Stroke Lightning Protection (IEEE 998 Rolling Sphere) &amp; Control Building Risk Assessment (IEC 62305-2).
          </p>
          <button
            onClick={handlePrintLightning}
            disabled={!lightningResults}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 text-white font-bold text-[13px] hover:bg-cyan-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-4 h-4" />
            {lightningResults ? "Generate & Print PDF" : "Missing Calculations"}
          </button>
        </div>

        {/* Air-Core Reactors Report */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-500/10 border border-teal-500/30 flex items-center justify-center shrink-0">
                <Magnet className="w-5 h-5 text-teal-500" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Air-Core Reactors</h3>
                <p className="text-[11px] text-muted-foreground">A4 PDF Report</p>
              </div>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground/80 flex-1 mb-6">
            Magnetic Clearances (MC1 / MC2), Thin-Plate Eddy Losses, Terminal Heat-Sink Sizing &amp; Support Grounding Audit.
          </p>
          <button
            onClick={handlePrintReactor}
            disabled={!reactorResults}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 text-white font-bold text-[13px] hover:bg-teal-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-4 h-4" />
            {reactorResults ? "Generate & Print PDF" : "Missing Calculations"}
          </button>
        </div>

        {/* Earthmat Design Report */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Earthmat &amp; Grounding</h3>
                <p className="text-[11px] text-muted-foreground">A4 PDF Report</p>
              </div>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground/80 flex-1 mb-6">
            IEEE Std 80-2000 Switchyard Grounding: Fault Transfer, Conductor Sizing, Sverak Rg, GPR, 50/70 kg Step &amp; Touch Limits.
          </p>
          <button
            onClick={handlePrintEarthmat}
            disabled={!earthmatResults}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-[13px] hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileText className="w-4 h-4" />
            {earthmatResults ? "Generate & Print PDF" : "Missing Calculations"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── SC Forces PDF Print Template ───
// This component re-uses the V1 print styles but is integrated into V2.

function SCForcesReportTemplate({ inputs, results, onBack }: { inputs: SCInputs, results: SCResults, onBack: () => void }) {
  const {
    lc, ns, lv, mpc, Fst, k, Fprime, r, delta1_deg, fes, T, Tres, N, zeta,
    ratio, deltaend_deg, deltam_deg, phi, psi, Ftd1, epsilonela, epsilonth,
    CD, CF, fed, delta1_dropper_deg, delta_eff_deg, phi1, psi1, Ftd2, Ftd,
    Ffd, bh, amin, Fpi, Fmax
  } = results;

  const calculationSteps = [
    { num: 1, param: "Effective conductor length", html: "l<sub>c</sub> = l − 2l<sub>i</sub> − D<sub>g</sub>", val: `${lc.toFixed(3)} m`, ref: "Eq. 1" },
    { num: 2, param: "Number of spacers", html: "n<sub>s</sub> = l<sub>c</sub>/l<sub>s</sub>", val: `${ns}`, ref: "-" },
    { num: 3, param: "Dropper cord length", html: "l<sub>v</sub> = mean(√(h²+w²), h+w)", val: `${lv.toFixed(3)} m`, ref: "-" },
    { num: 4, param: "Conductor mass/unit length", html: "m'<sub>c</sub> = m<sub>c</sub> + ...", val: `${mpc.toFixed(3)} kg/m`, ref: "Eq. 5" },
    { num: 5, param: "Static tensile force", html: "F<sub>st</sub> = F<sub>st,kg</sub> × g", val: `${(Fst/1000).toFixed(3)} kN`, ref: "-" },
    { num: 6, param: "Peak SC factor", html: "k = 1.02+0.98·e<sup>-3/(X/R)</sup>", val: `${k.toFixed(3)}`, ref: "IEC 60909" },
    { num: 7, param: "EM force/unit length", html: "F' = (μ₀/2π)·0.75·(I²/a)·(l<sub>c</sub>/l)", val: `${Fprime.toFixed(3)} N/m`, ref: "Eq. 19a" },
    { num: 8, param: "Load parameter", html: "r = F'/(n<sub>c</sub>·m'<sub>c</sub>·g)", val: `${r.toFixed(3)}`, ref: "Eq. 21" },
    { num: 9, param: "Direction of resultant", html: "δ₁ = atan(r)", val: `${delta1_deg.toFixed(3)}°`, ref: "-" },
    { num: 10, param: "Equivalent static sag", html: "f<sub>es</sub> = (n<sub>c</sub>·m'<sub>c</sub>·g·l²)/(8·F<sub>st</sub>)", val: `${fes.toFixed(3)} m`, ref: "Eq. 22" },
    { num: 11, param: "Period of oscillation", html: "T = 2π·√(0.8·f<sub>es</sub>/g)", val: `${T.toFixed(3)} s`, ref: "Eq. 23" },
    { num: 12, param: "Period during SC", html: "T<sub>res</sub> = T / [⁴√(1+r²) × ...]", val: `${Tres.toFixed(3)} s`, ref: "Eq. 24" },
    { num: 13, param: "Stiffness norm", html: "N = 1/(S·l) + 1/(n<sub>c</sub>·E<sub>eff</sub>·A<sub>s</sub>)", val: `${N.toExponential(3)} 1/N`, ref: "Eq. 25" },
    { num: 14, param: "Stress factor", html: "ζ = (n<sub>c</sub>·m'<sub>c</sub>·g·l)²/(24·N·F<sub>st</sub>³)", val: `${zeta.toFixed(3)}`, ref: "Eq. 28" },
    { num: 15, param: "T<sub>k1</sub>/T<sub>res</sub> ratio", html: "ratio = T<sub>k1,eff</sub> / T<sub>res</sub>", val: `${ratio.toFixed(3)}`, ref: "-" },
    { num: 16, param: "Swing angle at end", html: "δ<sub>end</sub>", val: `${deltaend_deg.toFixed(3)}°`, ref: "Eq. 29" },
    { num: 17, param: "Max swing angle", html: "δ<sub>m</sub>", val: `${deltam_deg.toFixed(3)}°`, ref: "Eq. 31" },
    { num: 18, param: "Load parameter (no dropper)", html: "φ", val: `${phi.toFixed(3)}`, ref: "Eq. 32" },
    { num: 19, param: "Dynamic factor", html: "ψ", val: `${psi.toFixed(3)}`, ref: "Eq. 33" },
    { num: 20, param: "Tensile force (no dropper)", html: "F<sub>td1</sub> = F<sub>st</sub>·(1+φ·ψ)", val: `${(Ftd1/1000).toFixed(3)} kN`, ref: "Eq. 42a" },
    { num: 21, param: "Elastic expansion", html: "ε<sub>ela</sub> = N·(F<sub>td1</sub>−F<sub>st</sub>)", val: `${epsilonela.toExponential(3)}`, ref: "Eq. 34" },
    { num: 22, param: "Thermal expansion", html: "ε<sub>th</sub>", val: `${epsilonth.toExponential(3)}`, ref: "Eq. 35" },
    { num: 23, param: "CD factor", html: "C<sub>D</sub>", val: `${CD.toFixed(3)}`, ref: "Eq. 36" },
    { num: 24, param: "CF factor", html: "C<sub>F</sub>", val: `${CF.toFixed(3)}`, ref: "Eq. 37" },
    { num: 25, param: "Dynamic sag", html: "f<sub>ed</sub> = C<sub>F</sub>·C<sub>D</sub>·f<sub>es</sub>", val: `${fed.toFixed(3)} m`, ref: "Eq. 38" },
    { num: 26, param: "Dropper-limited swing angle", html: "δ<sub>dropper</sub>", val: `${delta1_dropper_deg.toFixed(3)}°`, ref: "Eq. 39" },
    { num: 27, param: "Effective swing angle", html: "δ = min(δ<sub>dropper</sub>, δ<sub>m</sub>)", val: `${delta_eff_deg.toFixed(3)}°`, ref: "-" },
    { num: 28, param: "Modified load parameter", html: "φ₁", val: `${phi1.toFixed(3)}`, ref: "Eq. 41" },
    { num: 29, param: "Modified dynamic factor", html: "ψ₁", val: `${psi1.toFixed(3)}`, ref: "Eq. 42" },
    { num: 30, param: "Tensile force (with dropper)", html: "F<sub>td2</sub> = F<sub>st</sub>·(1+φ₁·ψ₁)", val: `${(Ftd2/1000).toFixed(3)} kN`, ref: "Eq. 42" },
    { num: 31, param: "Design tensile force", html: "F<sub>td</sub> = max(F<sub>td1</sub>, F<sub>td2</sub>)", val: `${(Ftd/1000).toFixed(3)} kN`, ref: "-" },
    { num: 32, param: "Drop force", html: "F<sub>fd</sub>", val: `${(Ffd/1000).toFixed(3)} kN`, ref: "Eq. 43" },
    { num: 33, param: "Horizontal displacement", html: "b<sub>h</sub>", val: `${bh.toFixed(3)} m`, ref: "Eq. 46" },
    { num: 34, param: "Min air clearance", html: "a<sub>min</sub>", val: `${amin.toFixed(3)} m`, ref: "Eq. 48" },
    { num: 35, param: "Pinch force", html: "F<sub>pi</sub>", val: `${(Fpi/1000).toFixed(3)} kN`, ref: "Eq. 62" },
    { num: 36, param: "Max design force", html: "max(F<sub>td</sub>, F<sub>fd</sub>, F<sub>pi</sub>)", val: `${(Fmax/1000).toFixed(3)} kN`, ref: "-" },
  ];

  return (
    <div className="w-full h-full relative">
      {/* Non-print toolbar */}
      <div className="absolute top-4 right-4 flex items-center gap-3 print:hidden z-10">
        <button onClick={onBack} className="px-4 py-2 rounded-lg bg-card border border-border text-[12px] font-bold text-foreground hover:bg-accent transition-colors">
          Back to Dashboard
        </button>
        <button onClick={() => window.print()} className="px-4 py-2 rounded-lg bg-emerald-500 text-[12px] font-bold text-white hover:bg-emerald-600 transition-colors">
          Print PDF Again
        </button>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * {
            visibility: hidden;
          }
          #report-print-area, #report-print-area * {
            visibility: visible;
          }
          #report-print-area {
            position: relative !important;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            color: black !important;
          }
          html, body, main, section, div {
            height: auto !important;
            min-height: auto !important;
            max-height: none !important;
            overflow: visible !important;
          }
          @page {
            size: A4 landscape;
            margin: 12mm 15mm;
          }
          /* Prevent breaking inside content blocks */
          .pdf-table, .calc-block, .result-block {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          /* Allow natural flow — no forced page-breaks */
          .pdf-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
          }
          .pdf-table th, .pdf-table td {
            border: 1px solid #000;
            padding: 5px 10px;
            font-size: 12px;
          }
          .pdf-table th {
            text-align: left;
            font-weight: bold;
          }
          .pdf-table tr td:nth-child(2) {
            text-align: left;
            width: 120px;
          }
          .pdf-table tr td:nth-child(3) {
            width: 60px;
          }
          .pdf-trace-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
            break-inside: auto;
          }
          .pdf-trace-table thead {
            display: table-header-group;
          }
          .pdf-trace-table tr {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .pdf-trace-table th, .pdf-trace-table td {
            border: 1px solid #000;
            padding: 3px 6px;
            font-size: 10px;
          }
          .pdf-trace-table th {
            text-align: left;
            font-weight: bold;
            background-color: #f3f4f6 !important;
            -webkit-print-color-adjust: exact;
            color-adjust: exact;
          }
          .calc-block {
            margin-bottom: 12px;
            font-size: 12px;
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .calc-title {
            font-weight: bold;
            margin-bottom: 6px;
          }
          .calc-eq {
            margin-bottom: 3px;
            padding-left: 16px;
            font-family: monospace;
          }
          /* Orphan/widow protection */
          p, li, .calc-block {
            orphans: 3;
            widows: 3;
          }
        }
      `}} />

      {/* PDF Layout — Landscape A4 optimized */}
      <div className="bg-card p-12 max-w-[1100px] mx-auto min-h-screen border-x border-b border-border shadow-sm print:border-none print:shadow-none print:max-w-none print:p-0">
        <div id="report-print-area" className="bg-white text-black font-sans w-full max-w-[1100px] mx-auto print:max-w-none">
          
          {/* TITLE */}
          <div className="text-center mb-8 pt-8 print:pt-0">
            <p className="text-sm">Short Circuit Forces Calculation</p>
            <p className="text-sm">As per IEC 60865-1 & IEC 61936-1</p>
            <div className="border-b-2 border-black my-4"></div>
            <h1 className="text-xl font-bold mt-6 mb-4 uppercase">SHORT CIRCUIT FORCES CALCULATION REPORT</h1>
            <p className="text-sm mb-8">Date: {new Date().toLocaleDateString('en-GB')}</p>
          </div>

          <h2 className="text-lg font-bold mb-4 uppercase">1. INPUT PARAMETERS</h2>
          
          {/* Input tables in linear layout for robust printing */}
          <div className="space-y-6">
            <div className="break-inside-avoid">
              <p className="mb-2 text-sm font-semibold">1.1 Basic System Parameters:</p>
              <table className="pdf-table" style={{ maxWidth: '70%' }}>
                <thead>
                  <tr><th>Parameter</th><th>Value</th><th>Unit</th></tr>
                </thead>
                <tbody>
                  <tr><td>Short Circuit Current (I<sub>k3</sub>)</td><td>{inputs.ik3}</td><td>A</td></tr>
                  <tr><td>System X/R Ratio</td><td>{inputs.xr}</td><td>-</td></tr>
                  <tr><td>Duration for SC (T<sub>k1</sub>)</td><td>{inputs.tk1}</td><td>s</td></tr>
                  <tr><td>System Voltage (Vsys)</td><td>{inputs.vsys}</td><td>V</td></tr>
                  <tr><td>System Frequency (f)</td><td>{inputs.freq || 50}</td><td>Hz</td></tr>
                  <tr><td>Distance between Support (l)</td><td>{inputs.lspan}</td><td>m</td></tr>
                  <tr><td>Insulator String Length (l<sub>i</sub>)</td><td>{inputs.li}</td><td>m</td></tr>
                  <tr><td>Girder Width (D<sub>g</sub>)</td><td>{inputs.dg}</td><td>m</td></tr>
                  <tr><td>Phase Spacing (a<sub>ph</sub>)</td><td>{inputs.aph}</td><td>m</td></tr>
                  <tr><td>Min. Phase to Phase Clearance (Cl<sub>ph-ph</sub>)</td><td>{inputs.clph}</td><td>m</td></tr>
                  <tr><td>Stringing Height (H)</td><td>{inputs.H}</td><td>m</td></tr>
                  <tr><td>Static Tension per Phase (F<sub>st</sub>)</td><td>{inputs.fst_kg}</td><td>kg</td></tr>
                </tbody>
              </table>
            </div>

            <div className="break-inside-avoid">
              <p className="mb-2 text-sm font-semibold">1.2 Conductor Details:</p>
              <table className="pdf-table" style={{ maxWidth: '70%' }}>
                <thead>
                  <tr><th>Parameter</th><th>Value</th><th>Unit</th></tr>
                </thead>
                <tbody>
                  <tr><td>Conductor Designation</td><td>{inputs.conductorName || 'AAC BULL'}</td><td>-</td></tr>
                  <tr><td>Number of Sub-conductor (n<sub>c</sub>)</td><td>{inputs.nc}</td><td>-</td></tr>
                  <tr><td>Distance between Sub-conductors (a<sub>s</sub>)</td><td>{inputs.as}</td><td>m</td></tr>
                  <tr><td>Area of Sub-conductor (A<sub>s</sub>)</td><td>{inputs.As}</td><td>mm²</td></tr>
                  <tr><td>Diameter of Sub-conductor (d<sub>s</sub>)</td><td>{inputs.ds}</td><td>mm</td></tr>
                  <tr><td>Mass of Sub-conductor (m<sub>c</sub>)</td><td>{inputs.mc}</td><td>kg/m</td></tr>
                </tbody>
              </table>
            </div>

            <div className="break-inside-avoid">
              <p className="mb-2 text-sm font-semibold">1.3 Spacer Details:</p>
              <table className="pdf-table" style={{ maxWidth: '70%' }}>
                <thead>
                  <tr><th>Parameter</th><th>Value</th><th>Unit</th></tr>
                </thead>
                <tbody>
                  <tr><td>Spacer Span (l<sub>s</sub>)</td><td>{inputs.ls}</td><td>m</td></tr>
                  <tr><td>Spacer Mass (m<sub>s</sub>)</td><td>{inputs.ms}</td><td>kg</td></tr>
                </tbody>
              </table>
            </div>

            <div className="break-inside-avoid">
              <p className="mb-2 text-sm font-semibold">1.4 Dropper Details:</p>
              <table className="pdf-table" style={{ maxWidth: '70%' }}>
                <thead>
                  <tr><th>Parameter</th><th>Value</th><th>Unit</th></tr>
                </thead>
                <tbody>
                  <tr><td>Additional Mass per Phase (m<sub>d</sub>)</td><td>{inputs.md}</td><td>kg</td></tr>
                  <tr><td>Height Difference (h)</td><td>{inputs.h_drop}</td><td>m</td></tr>
                  <tr><td>Width of Dropper (w)</td><td>{inputs.w_drop}</td><td>m</td></tr>
                  <tr><td>Dropper Plane</td><td>{inputs.dropperPlane === 'perpendicular' ? 'Perpendicular' : 'Parallel'}</td><td>-</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <p className="mb-2 text-sm font-semibold mt-6">1.5 Material Constants:</p>
          <table className="pdf-table" style={{ maxWidth: '50%' }}>
            <thead>
              <tr><th>Parameter</th><th>Value</th><th>Unit</th></tr>
            </thead>
            <tbody>
              <tr><td>Young&apos;s Modulus (E<sub>kg</sub>)</td><td>{(inputs.E / 9.807 * 10).toFixed(0)}</td><td>kg/cm²</td></tr>
              <tr><td>Young&apos;s Modulus (E)</td><td>{inputs.E}</td><td>N/mm²</td></tr>
              <tr><td>Lowest Value of σ</td><td>{inputs.sigma_fin}</td><td>N/m²</td></tr>
              <tr><td>Spring Constant (S)</td><td>{inputs.S}</td><td>N/mm</td></tr>
            </tbody>
          </table>

          <h2 className="text-lg font-bold mb-4 uppercase mt-8">2. IEC 60865-1 CHART VALUES</h2>
          <table className="pdf-table" style={{ maxWidth: '60%' }}>
            <thead>
              <tr><th>Parameter</th><th>Value</th><th>Reference</th></tr>
            </thead>
            <tbody>
              <tr><td>ψ - Dynamic Factor</td><td>{psi.toFixed(3)}</td><td>IEC Fig-7</td></tr>
              <tr><td>ψ<sub>1</sub> - Modified Dynamic Factor</td><td>{psi1.toFixed(3)}</td><td>IEC Fig-7</td></tr>
              <tr><td>v<sub>2</sub> - Bundle Factor</td><td>{inputs.nc > 1 ? 1.808 : 1.000}</td><td>IEC Fig-9</td></tr>
              <tr><td>v<sub>3</sub> - Phase Factor</td><td>{inputs.nc > 1 ? 0.219 : 0.000}</td><td>IEC Fig-10</td></tr>
              <tr><td>ξ - Clash Factor</td><td>1.000</td><td>IEC Fig-11</td></tr>
              <tr><td>η - Non-clash Factor</td><td>0.441</td><td>IEC Fig-12</td></tr>
            </tbody>
          </table>

          <h2 className="text-lg font-bold mb-4 uppercase mt-8">3. CALCULATIONS</h2>

          {/* Calculation blocks — two-column for landscape */}
          <div className="grid grid-cols-2 gap-x-8 gap-y-0 print:grid-cols-2">
            <div>
              <div className="calc-block">
                <p className="calc-title">Length of Conductor:</p>
                <p className="calc-eq">lc = l - 2 * li - Dg = {inputs.lspan} - 2 x {inputs.li} - {inputs.dg} = {lc.toFixed(3)} m</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Min. Clearance during SC:</p>
                <p className="calc-eq">amin.req = 50% Cl<sub>ph-ph</sub> = {(inputs.clph * 0.5).toFixed(2)} m ( Clause - 5.4.3 , [2] )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Number of Spacer:</p>
                <p className="calc-eq">ns = lc / l<sub>s</sub> = {lc.toFixed(3)} / {inputs.ls} = {ns}</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Cord length of the dropper:</p>
                <p className="calc-eq">lv = mean[sqrt(h² + w²), (h + w)] = {lv.toFixed(3)} m</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Conductor mass per unit length:</p>
                <p className="calc-eq">m&prime;c = m<sub>c</sub> + (ns × m<sub>s</sub>)/(n<sub>c</sub> × lc) + m<sub>d</sub>/(n<sub>c</sub> × lc)</p>
                <p className="calc-eq">m&prime;c = {mpc.toFixed(3)} kg/m</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Static tensile force:</p>
                <p className="calc-eq">F<sub>st</sub> = {inputs.fst_kg} × 9.807 = {Fst.toFixed(2)} N</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Factor for peak SC:</p>
                <p className="calc-eq">k = 1.02 + 0.98 × exp(-3/{inputs.xr}) = {k.toFixed(3)}</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">EM force per unit length:</p>
                <p className="calc-eq">F&prime; = (μ₀/2π) × 0.75 × (I²/a<sub>ph</sub>) × (lc/l) = {Fprime.toFixed(3)} N/m ( Eq. 19a )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Load parameter r:</p>
                <p className="calc-eq">r = F&prime;/(n<sub>c</sub> × m&prime;c × g) = {r.toFixed(3)}</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Direction of resulting force:</p>
                <p className="calc-eq">δ₁ = atan(r) = {delta1_deg.toFixed(3)}°</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Equivalent static conductor sag:</p>
                <p className="calc-eq">fes = (n<sub>c</sub> × m&prime;c × g × l²)/(8 × F<sub>st</sub>) = {fes.toFixed(3)} m ( Eq. 22 )</p>
              </div>
            </div>

            <div>
              <div className="calc-block">
                <p className="calc-title">Period of conductor oscillation:</p>
                <p className="calc-eq">T = 2π × √(0.8 × fes/g) = {T.toFixed(4)} s ( Eq. 23 )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Period during SC:</p>
                <p className="calc-eq">Tres = {Tres.toFixed(3)} s ( Eq. 24 )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Stiffness norm:</p>
                <p className="calc-eq">N = {N.toExponential(3)} 1/N ( Eq. 25 )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Stress factor:</p>
                <p className="calc-eq">ζ = {zeta.toFixed(5)} ( Eq. 28 )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Max swing-out angle:</p>
                <p className="calc-eq">δm = {deltam_deg.toFixed(3)}° ( Eq. 31 )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Dynamic factor ψ:</p>
                <p className="calc-eq">ζ = {zeta.toFixed(3)}, φ = {phi.toFixed(3)}, ψ = {psi.toFixed(3)} ( Fig. 7 )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Ftd1 = Fst(1 + φ × ψ):</p>
                <p className="calc-eq">Ftd1 = {Fst.toFixed(3)} × (1 + {phi.toFixed(3)} × {psi.toFixed(3)}) = {Ftd1.toFixed(0)} N</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Elastic expansion:</p>
                <p className="calc-eq">εela = N × (Ftd1 − F<sub>st</sub>) = {epsilonela.toExponential(4)} ( Eq. 34 )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Dynamic sag:</p>
                <p className="calc-eq">fed = CF × CD × fes = {CF.toFixed(3)} × {CD.toFixed(3)} × {fes.toFixed(3)} = {fed.toFixed(3)} m ( Eq. 38 )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Dropper-limited swing:</p>
                <p className="calc-eq">δ = min(δ<sub>dropper</sub>, δ<sub>m</sub>) = {delta_eff_deg.toFixed(3)}°</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Tensile force with dropper effect:</p>
                <p className="calc-eq">φ₁ = {phi1.toFixed(3)}, ψ₁ = {psi1.toFixed(3)}</p>
                <p className="calc-eq">Ftd2 = F<sub>st</sub> × (1 + φ₁ × ψ₁) = {Ftd2.toFixed(0)} N</p>
                <p className="calc-eq">Ftd = max(Ftd1, Ftd2) = {Ftd.toFixed(0)} N = {(Ftd/9.807).toFixed(0)} kg ( Eq. 42 )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Drop force after SC:</p>
                <p className="calc-eq">Ffd = {Ffd.toFixed(0)} N = {(Ffd/9.807).toFixed(0)} kg ( Eq. 43 )</p>
              </div>

              <div className="calc-block">
                <p className="calc-title">Horizontal displacement & min clearance:</p>
                <p className="calc-eq">bh = {bh.toFixed(3)} m ( Eq. 47 )</p>
                <p className="calc-eq">amin = a<sub>ph</sub> − 2×bh − a<sub>s</sub> = {amin.toFixed(3)} m ( Eq. 48 )</p>
                <p className="calc-eq">Check: {results.clCheck ? "OK ✓" : "FAIL ✗"}</p>
              </div>
            </div>
          </div>

          {/* RESULTS SUMMARY */}
          <h2 className="text-lg font-bold mb-4 uppercase mt-8">4. RESULTS SUMMARY</h2>
          <table className="pdf-table" style={{ maxWidth: '70%' }}>
            <thead>
              <tr><th>Parameter</th><th>Value</th><th>Unit</th></tr>
            </thead>
            <tbody>
              <tr><td>Max Tensile Force during S/C (F<sub>td</sub>)</td><td>{(Ftd/9.807).toFixed(2)}</td><td>kg</td></tr>
              <tr><td>Drop Force after S/C (F<sub>fd</sub>)</td><td>{(Ffd/9.807).toFixed(2)}</td><td>kg</td></tr>
              <tr><td>Max Pinch Force during S/C (F<sub>pi</sub>)</td><td>{(Fpi/9.807).toFixed(2)}</td><td>kg</td></tr>
              <tr className="font-bold"><td>Max Force during Short Circuit</td><td>{(Fmax/9.807).toFixed(2)}</td><td>kg</td></tr>
              <tr><td>Maximum Horizontal Displacement (b<sub>h</sub>)</td><td>{bh.toFixed(2)}</td><td>m</td></tr>
              <tr><td>Minimum Air Clearance (a<sub>min</sub>)</td><td>{amin.toFixed(2)}</td><td>m</td></tr>
              <tr className="font-bold"><td>Clearance Check</td><td>{results.clCheck ? "OK" : "FAIL"}</td><td>-</td></tr>
              <tr><td>Sub-conductor Clashing</td><td>{Fpi > 0 ? "YES" : "NO"}</td><td>-</td></tr>
            </tbody>
          </table>

          <h2 className="text-lg font-bold mb-4 uppercase mt-8">5. CONCLUSION</h2>
          <ul className="list-disc pl-6 text-[13px] leading-relaxed">
            <li>The minimum air clearance is <strong>{results.clCheck ? "acceptable" : "NOT acceptable"}</strong> for swing during short circuit.</li>
            {Fpi > 0 ? (
              <li>Sub-conductors <strong>will clash</strong> during short circuit. Pinch force has been accounted for.</li>
            ) : (
              <li>Sub-conductors <strong>will not clash</strong> during short circuit.</li>
            )}
          </ul>

          <div className="mt-8 text-[12px] italic">
            <p className="font-bold mb-1">References:</p>
            <p>1. IEC 60865-1: Short Circuit Currents - Calculation of Effects</p>
            <p>2. IEC 61936-1: Power Installations exceeding 1 kV AC</p>
          </div>

          {/* FULL EQUATION TRACE — separate section */}
          <div style={{ breakBefore: 'page', pageBreakBefore: 'always' }}></div>
          <div className="text-center mb-6 border-b border-black pb-2 mt-8 print:mt-0">
            <p className="text-[11px]">Short Circuit Forces Calculation<br/>As per IEC 60865-1 & IEC 61936-1</p>
          </div>
          
          <h2 className="text-lg font-bold mb-4 uppercase">6. FULL EQUATION TRACE SUMMARY</h2>
          <p className="text-[13px] mb-4">Step-by-step intermediate variables and formulae.</p>
          
          <table className="pdf-trace-table">
            <thead>
              <tr>
                <th className="w-8 text-center">#</th>
                <th>Parameter</th>
                <th>Formula</th>
                <th className="text-left">Computed Value</th>
                <th className="w-20">IEC Ref.</th>
              </tr>
            </thead>
            <tbody>
              {calculationSteps.map((row) => (
                <tr key={row.num}>
                  <td className="text-center text-gray-700">{row.num}</td>
                  <td className="font-medium">{row.param}</td>
                  <td className="font-mono text-[10px]" dangerouslySetInnerHTML={{ __html: row.html }} />
                  <td className="text-left font-mono font-bold">{row.val}</td>
                  <td className="text-[10px] text-gray-700">{row.ref}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function FaultReportTemplate({ inputs, results, onBack }: { inputs: FaultInput, results: FaultResults, onBack: () => void }) {
  const { trace } = results;

  const includeMotor = trace.includeMotor;
  const rT = trace.zTransPos?.r ?? 0;
  const xT = trace.zTransPos?.x ?? 0;

  const traceRows = [
    { num: 1, param: "System Voltage (line-to-line)", html: "V<sub>n</sub>", val: `${trace.voltageKv.toFixed(1)} kV`, ref: "-" },
    { num: 2, param: "Source short-circuit capacity", html: "S''<sub>sc</sub>", val: `${trace.sourceMva.toFixed(1)} MVA`, ref: "-" },
    { num: 3, param: "IEC Voltage Factor", html: "c", val: `${trace.cFactor.toFixed(2)}`, ref: "IEC 60909 Table 1" },
    { num: 4, param: "Source Pos. Seq. Impedance magnitude", html: "|Z<sub>Q</sub>| = c × V<sub>n</sub>² / S''<sub>sc</sub>", val: `${trace.zSourcePos.mag.toFixed(4)} Ω`, ref: "IEC 60909 Cl. 3.2" },
    { num: 5, param: "Source Pos. Seq. Resistance", html: "R<sub>Q</sub> = 0.1 × X<sub>Q</sub>", val: `${trace.zSourcePos.r.toFixed(4)} Ω`, ref: "Assumed X/R = 10" },
    { num: 6, param: "Source Pos. Seq. Reactance", html: "X<sub>Q</sub> = |Z<sub>Q</sub>| / √1.01", val: `${trace.zSourcePos.x.toFixed(4)} Ω`, ref: "Assumed X/R = 10" },
    { num: 7, param: "Source Zero Seq. Impedance R", html: "R<sub>Q0</sub> = R<sub>Q</sub> × mult<sub>R</sub>", val: `${trace.zSourceZero.r.toFixed(4)} Ω`, ref: "Grounding config" },
    { num: 8, param: "Source Zero Seq. Impedance X", html: "X<sub>Q0</sub> = X<sub>Q</sub> × mult<sub>X</sub>", val: `${trace.zSourceZero.x.toFixed(4)} Ω`, ref: "Grounding config" }
  ];

  let currentNum = 9;

  if (trace.includeTransformer && trace.zTransPos) {
    traceRows.push(
      { num: currentNum++, param: "Xfmr Pos. Seq. Impedance magnitude", html: "|Z<sub>T</sub>| = (%Z / 100) × V<sub>n</sub>² / S<sub>T</sub>", val: `${trace.zTransPos.mag.toFixed(4)} Ω`, ref: "IS 2026 / IEC 60076" },
      { num: currentNum++, param: "Xfmr Pos. Seq. Resistance", html: "R<sub>T</sub> = 0.05 × X<sub>T</sub>", val: `${rT.toFixed(4)} Ω`, ref: "Assumed X/R = 20" },
      { num: currentNum++, param: "Xfmr Pos. Seq. Reactance", html: "X<sub>T</sub> = |Z<sub>T</sub>| / √1.0025", val: `${xT.toFixed(4)} Ω`, ref: "Assumed X/R = 20" },
      { num: currentNum++, param: "Xfmr Winding Vector Group", html: "Vector Group", val: `${trace.transformerVectorGroup ?? "Dyn"}`, ref: "-" }
    );
  }

  if (includeMotor && trace.zMotorPos) {
    traceRows.push(
      { num: currentNum++, param: "Motor Pos. Seq. Impedance magnitude", html: "|Z<sub>M</sub>| = K<sub>M</sub> × (Xd'' / 100) × V<sub>n</sub>² / MVA<sub>M</sub>", val: `${trace.zMotorPos.mag.toFixed(4)} Ω`, ref: "IEC 60909 Cl. 3.9" },
      { num: currentNum++, param: "Motor Pos. Seq. Resistance", html: "R<sub>M</sub> = X<sub>M</sub> / (X/R)<sub>M</sub>", val: `${trace.zMotorPos.r.toFixed(4)} Ω`, ref: `X/R = ${trace.motorXRRatio ?? 10}` },
      { num: currentNum++, param: "Motor Pos. Seq. Reactance", html: "X<sub>M</sub> = |Z<sub>M</sub>| / √(1 + 1/(X/R)²)", val: `${trace.zMotorPos.x.toFixed(4)} Ω`, ref: `Xd'' = ${trace.motorXdPercent ?? 20}%` }
    );
  }

  traceRows.push(
    { num: currentNum++, param: "Line Pos. Seq. Impedance R", html: "R<sub>L1</sub> = R' × L<sub>fault</sub>", val: `${trace.zLinePos.r.toFixed(4)} Ω`, ref: `L = ${trace.faultLocationKm.toFixed(2)} km` },
    { num: currentNum++, param: "Line Pos. Seq. Impedance X", html: "X<sub>L1</sub> = X' × L<sub>fault</sub>", val: `${trace.zLinePos.x.toFixed(4)} Ω`, ref: `L = ${trace.faultLocationKm.toFixed(2)} km` },
    { num: currentNum++, param: "Line Zero Seq. Impedance R", html: "R<sub>L0</sub> = R<sub>L1</sub> × mult<sub>R_line</sub>", val: `${trace.zLineZero.r.toFixed(4)} Ω`, ref: "-" },
    { num: currentNum++, param: "Line Zero Seq. Impedance X", html: "X<sub>L0</sub> = X<sub>L1</sub> × mult<sub>X_line</sub>", val: `${trace.zLineZero.x.toFixed(4)} Ω`, ref: "-" }
  );

  const totalPosRFormula = includeMotor ? "Z₁<sub>R</sub> = (R<sub>Q</sub>+R<sub>T</sub>+R<sub>L1</sub>) ∥ Z<sub>M</sub>" : "R₁ = R<sub>Q</sub> + R<sub>T</sub> + R<sub>L1</sub>";
  const totalPosXFormula = includeMotor ? "Z₁<sub>X</sub> = (X<sub>Q</sub>+X<sub>T</sub>+X<sub>L1</sub>) ∥ Z<sub>M</sub>" : "X₁ = X<sub>Q</sub> + X<sub>T</sub> + X<sub>L1</sub>";

  traceRows.push(
    { num: currentNum++, param: "Total Pos. Seq. Resistance at fault", html: totalPosRFormula, val: `${trace.zTotalPos.r.toFixed(4)} Ω`, ref: includeMotor ? "Parallel combination" : "Series sum" },
    { num: currentNum++, param: "Total Pos. Seq. Reactance at fault", html: totalPosXFormula, val: `${trace.zTotalPos.x.toFixed(4)} Ω`, ref: includeMotor ? "Parallel combination" : "Series sum" },
    { num: currentNum++, param: "Total Zero Seq. Resistance at fault", html: "R₀ = R<sub>Q0</sub> + R<sub>T0</sub> + R<sub>L0</sub>", val: `${trace.zTotalZero.r.toFixed(4)} Ω`, ref: "Series sum" },
    { num: currentNum++, param: "Total Zero Seq. Reactance at fault", html: "X₀ = X<sub>Q0</sub> + X<sub>T0</sub> + X<sub>L0</sub>", val: `${trace.zTotalZero.x.toFixed(4)} Ω`, ref: "Series sum" },
    { num: currentNum++, param: "Peak short-circuit factor (3-phase)", html: "κ = 1.02 + 0.98 · e<sup>-3 / (X₁/R₁)</sup>", val: `${trace.kappa3ph.toFixed(4)}`, ref: "IEC 60909 Cl. 4.3" },
    { num: currentNum++, param: "DC decay time constant (3-phase)", html: "τ = X₁ / (2π · f · R₁)", val: `${(trace.tau3ph * 1000).toFixed(1)} ms`, ref: "f = 50 Hz" },
    { num: currentNum++, param: "Thermal equivalent factor m", html: "m = [e<sup>4f·T<sub>k</sub>·ln(κ-1)</sup> - 1] / [2f·T<sub>k</sub>·ln(κ-1)]", val: `${trace.m3ph.toFixed(4)}`, ref: "IEC 60909 Annex A.3" }
  );

  return (
    <div className="w-full h-full relative">
      <div className="absolute top-4 right-4 flex items-center gap-3 print:hidden z-10">
        <button onClick={onBack} className="px-4 py-2 rounded-lg bg-card border border-border text-[12px] font-bold text-foreground hover:bg-accent transition-colors cursor-pointer">
          Back to Dashboard
        </button>
        <button onClick={() => window.print()} className="px-4 py-2 rounded-lg bg-amber-500 text-[12px] font-bold text-white hover:bg-amber-600 transition-colors cursor-pointer">
          Print PDF Again
        </button>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * { visibility: hidden; }
          #report-print-area, #report-print-area * { visibility: visible; }
          #report-print-area {
            position: relative !important;
            left: 0; top: 0; width: 100%;
            background: white !important; color: black !important;
          }
          html, body, main, section, div {
            height: auto !important; min-height: auto !important; max-height: none !important; overflow: visible !important;
          }
          @page { size: A4 portrait; margin: 12mm 15mm; }
          .pdf-table, .calc-block { break-inside: avoid; page-break-inside: avoid; }
          .pdf-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
          .pdf-table th, .pdf-table td { border: 1px solid #000; padding: 4px 6px; text-align: left; font-size: 11px; }
          .pdf-table th { background: #f0f0f0; font-weight: bold; }
          .pdf-trace-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; break-inside: auto; }
          .pdf-trace-table thead { display: table-header-group; }
          .pdf-trace-table tr { break-inside: avoid; page-break-inside: avoid; }
          .pdf-trace-table th, .pdf-trace-table td { border: 1px solid #000; padding: 3px 6px; font-size: 10px; }
          .pdf-trace-table th { text-align: left; font-weight: bold; background-color: #f3f4f6 !important; -webkit-print-color-adjust: exact; color-adjust: exact; }
        }
      `}} />

      <div id="report-print-area" className="w-full bg-white text-black min-h-screen font-sans text-[13px] leading-tight print:block p-4">
        {/* Header */}
        <div className="flex justify-between items-end border-b-2 border-black pb-2 mb-6">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight m-0 p-0 leading-none">Fault Analysis Report</h1>
            <p className="text-[11px] font-bold mt-1 text-gray-600">Calculated as per IEC 60909 Standard</p>
          </div>
          <div className="text-right text-[10px] uppercase font-bold text-gray-500">
            GridIntel Substation Design <br/> {new Date().toLocaleDateString()}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8">
          <div className="calc-block">
            <h2 className="text-lg font-bold mb-3 uppercase border-b border-gray-300">1. System Inputs</h2>
            <table className="pdf-table">
              <tbody>
                <tr><td>System Voltage (U_n)</td><td className="font-mono">{inputs.voltageKv.toFixed(2)} kV</td></tr>
                <tr><td>Source Fault Level</td><td className="font-mono">{inputs.sourceMva.toFixed(2)} MVA</td></tr>
                <tr><td>Source Grounding</td><td className="font-mono capitalize">{inputs.sourceGroundingType ?? "solid"}</td></tr>
                <tr><td>IEC Voltage Factor (c)</td><td className="font-mono">{inputs.cFactor.toFixed(2)}</td></tr>
                <tr><td>Fault Location</td><td className="font-mono">{(inputs.faultLocationKm ?? inputs.lineLengthKm).toFixed(2)} km (Line: {inputs.lineLengthKm.toFixed(2)} km)</td></tr>
                {inputs.includeTransformer && (
                  <>
                    <tr><td>Transformer Rating</td><td className="font-mono">{inputs.transformerMva?.toFixed(2)} MVA ({inputs.transformerReactancePct?.toFixed(2)}%)</td></tr>
                    <tr><td>Transformer Vector Group</td><td className="font-mono">{inputs.transformerVectorGroup}</td></tr>
                  </>
                )}
                {inputs.motorContribution?.includeMotor && (
                  <>
                    <tr><td>Motor Contribution</td><td className="font-mono">{inputs.motorContribution.totalMotorMva.toFixed(2)} MVA</td></tr>
                    <tr><td>Motor Xd&Prime; / X/R</td><td className="font-mono">{inputs.motorContribution.motorXdPercent.toFixed(1)}% / {inputs.motorContribution.motorXRRatio.toFixed(1)}</td></tr>
                  </>
                )}
              </tbody>
            </table>
          </div>

          <div className="calc-block">
            <h2 className="text-lg font-bold mb-3 uppercase border-b border-gray-300">2. Methodology Notes & Assumptions</h2>
            <ul className="list-disc pl-5 text-[11px] leading-relaxed">
              <li>Source X/R ratio assumed = 10 (unless specified).</li>
              {inputs.includeTransformer && <li>Transformer X/R ratio assumed = 20 (conservative).</li>}
              {inputs.motorContribution?.includeMotor && (
                <>
                  <li><strong className="text-red-700">Motor impedance correction factor K_M assumed = 1.0</strong> (simplified overestimate).</li>
                  <li><strong className="text-red-700">Motor breaking-current decay (q-factor) not modeled</strong>; conservative overestimate used.</li>
                </>
              )}
              <li>Thermal equivalent factor <i>m</i> calculated using exact IEC 60909-0 Annex A.3 κ-based logarithmic formula.</li>
              <li>
                {inputs.faultType === "near-to-generator"
                  ? "Breaking current includes μ-factor decay for near-to-generator conditions (IEC 60909 Cl. 4.4)."
                  : "Symmetrical breaking current (I_b) calculated under far-from-generator short circuit assumption."}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6 calc-block">
          <h2 className="text-lg font-bold mb-3 uppercase border-b border-gray-300">3. Fault Currents (kA)</h2>
          <table className="pdf-table text-center">
            <thead>
              <tr>
                <th className="text-left">Fault Type</th>
                <th className="text-center">Initial (I_k&Prime;)</th>
                <th className="text-center">Peak (i_p)</th>
                <th className="text-center">Breaking (I_b)</th>
                <th className="text-center">Thermal (I_th)</th>
                <th className="text-center">Power (MVA)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="text-left font-bold">3-Phase Symmetrical</td>
                <td className="font-mono font-bold">{results.i3Phase.toFixed(3)}</td>
                <td className="font-mono">{results.ip3Phase.toFixed(3)}</td>
                <td className="font-mono">{results.ib3Phase.toFixed(3)}</td>
                <td className="font-mono">{results.ith3Phase.toFixed(3)}</td>
                <td className="font-mono">{results.mva3Phase.toFixed(1)}</td>
              </tr>
              <tr>
                <td className="text-left">Line-to-Ground (SLG)</td>
                <td className="font-mono font-bold">{results.iLineToGround.toFixed(3)}</td>
                <td className="font-mono">{results.ipLineToGround.toFixed(3)}</td>
                <td className="font-mono">{results.ibLineToGround.toFixed(3)}</td>
                <td className="font-mono">{results.ithLineToGround.toFixed(3)}</td>
                <td className="font-mono">{results.mvaLineToGround.toFixed(1)}</td>
              </tr>
              <tr>
                <td className="text-left">Line-to-Line (LL)</td>
                <td className="font-mono font-bold">{results.iLineToLine.toFixed(3)}</td>
                <td className="font-mono">{results.ipLineToLine.toFixed(3)}</td>
                <td className="font-mono">{results.ibLineToLine.toFixed(3)}</td>
                <td className="font-mono">{results.ithLineToLine.toFixed(3)}</td>
                <td className="font-mono">{results.mvaLineToLine.toFixed(1)}</td>
              </tr>
              <tr>
                <td className="text-left">Line-to-Line-to-Ground</td>
                <td className="font-mono font-bold">{results.iLineToLineToGround.toFixed(3)}</td>
                <td className="font-mono">{results.ipLineToLineToGround.toFixed(3)}</td>
                <td className="font-mono">{results.ibLineToLineToGround.toFixed(3)}</td>
                <td className="font-mono">{results.ithLineToLineToGround.toFixed(3)}</td>
                <td className="font-mono">{results.mvaLineToLineToGround.toFixed(1)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-6 calc-block">
           <h2 className="text-lg font-bold mb-3 uppercase border-b border-gray-300">4. Sequence Impedances (Ω)</h2>
           <table className="pdf-table text-center">
              <thead>
                <tr>
                  <th className="text-left">Sequence Component</th>
                  <th className="text-center">Resistance (R)</th>
                  <th className="text-center">Reactance (X)</th>
                  <th className="text-center">Impedance (|Z|)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="text-left">Source (Positive)</td>
                  <td className="font-mono">{results.zSource.r.toFixed(4)}</td>
                  <td className="font-mono">{results.zSource.x.toFixed(4)}</td>
                  <td className="font-mono">{results.zSource.mag.toFixed(4)}</td>
                </tr>
                {trace.includeTransformer && trace.zTransPos && (
                  <tr>
                    <td className="text-left">Transformer (Positive)</td>
                    <td className="font-mono">{trace.zTransPos.r.toFixed(4)}</td>
                    <td className="font-mono">{trace.zTransPos.x.toFixed(4)}</td>
                    <td className="font-mono">{trace.zTransPos.mag.toFixed(4)}</td>
                  </tr>
                )}
                {trace.includeMotor && trace.zMotorPos && (
                  <tr>
                    <td className="text-left">Motor (Positive)</td>
                    <td className="font-mono">{trace.zMotorPos.r.toFixed(4)}</td>
                    <td className="font-mono">{trace.zMotorPos.x.toFixed(4)}</td>
                    <td className="font-mono">{trace.zMotorPos.mag.toFixed(4)}</td>
                  </tr>
                )}
                <tr>
                  <td className="text-left">Line (Positive)</td>
                  <td className="font-mono">{results.zLinePositive.r.toFixed(4)}</td>
                  <td className="font-mono">{results.zLinePositive.x.toFixed(4)}</td>
                  <td className="font-mono">{results.zLinePositive.mag.toFixed(4)}</td>
                </tr>
                <tr>
                  <td className="text-left">Line (Zero Seq)</td>
                  <td className="font-mono">{results.zLineZero.r.toFixed(4)}</td>
                  <td className="font-mono">{results.zLineZero.x.toFixed(4)}</td>
                  <td className="font-mono">{results.zLineZero.mag.toFixed(4)}</td>
                </tr>
                <tr className="font-bold bg-gray-50">
                  <td className="text-left">Total Positive (Z₁)</td>
                  <td className="font-mono">{results.zTotalPositive.r.toFixed(4)}</td>
                  <td className="font-mono">{results.zTotalPositive.x.toFixed(4)}</td>
                  <td className="font-mono">{results.zTotalPositive.mag.toFixed(4)}</td>
                </tr>
                <tr className="font-bold bg-gray-50">
                  <td className="text-left">Total Zero (Z₀)</td>
                  <td className="font-mono">{results.zTotalZero.r.toFixed(4)}</td>
                  <td className="font-mono">{results.zTotalZero.x.toFixed(4)}</td>
                  <td className="font-mono">{results.zTotalZero.mag.toFixed(4)}</td>
                </tr>
              </tbody>
           </table>
        </div>

        <div className="mt-4 calc-block">
          <h2 className="text-lg font-bold mb-3 uppercase border-b border-gray-300">5. Dynamic Factors (3-Phase)</h2>
          <table className="pdf-table text-center" style={{ maxWidth: '60%' }}>
            <thead>
              <tr>
                <th className="text-left">Parameter</th>
                <th className="text-center">Symbol</th>
                <th className="text-center">Value</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="text-left">Peak Factor</td>
                <td className="font-mono">κ</td>
                <td className="font-mono">{trace.kappa3ph.toFixed(4)}</td>
              </tr>
              <tr>
                <td className="text-left">DC Time Constant</td>
                <td className="font-mono">τ</td>
                <td className="font-mono">{(trace.tau3ph * 1000).toFixed(1)} ms</td>
              </tr>
              <tr>
                <td className="text-left">Thermal Equivalent Factor</td>
                <td className="font-mono">m</td>
                <td className="font-mono">{trace.m3ph.toFixed(4)}</td>
              </tr>
              {trace.faultType === "near-to-generator" && (
                <tr>
                  <td className="text-left">Breaking Factor</td>
                  <td className="font-mono">μ</td>
                  <td className="font-mono">{(results.ib3Phase / results.i3Phase).toFixed(4)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* FULL EQUATION TRACE */}
        <div style={{ breakBefore: 'page', pageBreakBefore: 'always' }}></div>
        <div className="text-center mb-6 border-b border-black pb-2 mt-8 print:mt-0">
          <p className="text-[11px]">Fault Analysis Calculation<br/>As per IEC 60909-0</p>
        </div>
        
        <h2 className="text-lg font-bold mb-4 uppercase">6. Equation Trace Summary</h2>
        <p className="text-[13px] mb-4">Step-by-step intermediate variables and formulae.</p>
        
        <table className="pdf-trace-table">
          <thead>
            <tr>
              <th className="w-8 text-center">#</th>
              <th>Parameter</th>
              <th>Formula</th>
              <th className="text-left">Computed Value</th>
              <th className="w-32">IEC Ref.</th>
            </tr>
          </thead>
          <tbody>
            {traceRows.map((row) => (
              <tr key={row.num}>
                <td className="text-center text-gray-700">{row.num}</td>
                <td className="font-medium">{row.param}</td>
                <td className="font-mono text-[10px]" dangerouslySetInnerHTML={{ __html: row.html }} />
                <td className="text-left font-mono font-bold">{row.val}</td>
                <td className="text-[10px] text-gray-700">{row.ref}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-8 text-[11px] italic">
          <p className="font-bold mb-1">Applicable Clauses & Standards:</p>
          {results.clauseReferences.map((c, i) => (
            <div key={i} className="flex items-center gap-2 mb-0.5 text-gray-700">
              <span>{c.label}</span>
              <VerificationBadge tag={c.verification} applicable={true} />
              <span className="text-[10px] text-muted-foreground">({formatClauseDisplay(c.refId)})</span>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center text-[10px] text-gray-500 border-t border-gray-300 pt-3">
          Generated by GridIntel Pro — Fault Analysis Module v2.0, IEC 60909-0
        </div>
      </div>
    </div>
  );
}

function SagTensionReportTemplate({ inputs, results, onBack }: { inputs: SagTensionInputs, results: SagTensionResults, onBack: () => void }) {
  return (
    <div className="w-full h-full relative">
      <div className="absolute top-4 right-4 flex items-center gap-3 print:hidden z-10">
        <button onClick={onBack} className="px-4 py-2 rounded-lg bg-card border border-border text-[12px] font-bold text-foreground hover:bg-accent transition-colors cursor-pointer">
          Back to Dashboard
        </button>
        <button onClick={() => window.print()} className="px-4 py-2 rounded-lg bg-teal-500 text-[12px] font-bold text-white hover:bg-teal-600 transition-colors cursor-pointer">
          Print PDF Again
        </button>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * { visibility: hidden; }
          #report-print-area, #report-print-area * { visibility: visible; }
          #report-print-area {
            position: relative !important;
            left: 0; top: 0; width: 100%;
            background: white !important; color: black !important;
          }
          html, body, main, section, div {
            height: auto !important; min-height: auto !important; max-height: none !important; overflow: visible !important;
          }
          @page { size: A4 landscape; margin: 12mm 15mm; }
          .pdf-table, .calc-block { break-inside: avoid; page-break-inside: avoid; }
          .pdf-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
          .pdf-table th, .pdf-table td { border: 1px solid #000; padding: 4px 6px; text-align: left; font-size: 11px; }
          .pdf-table th { background: #f0f0f0; font-weight: bold; }
        }
      `}} />

      <div id="report-print-area" className="w-full bg-white text-black min-h-screen font-sans text-[13px] leading-tight print:block p-4">
        <div className="flex justify-between items-end border-b-2 border-black pb-2 mb-6">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight m-0 p-0 leading-none">Sag-Tension Profile Report</h1>
            <p className="text-[11px] font-bold mt-1 text-gray-600">Calculated as per IS 802 / IEC 60826</p>
            <p className="text-[10px] italic mt-1 text-gray-600">Note: Wind load parameters shown per IS 802 methodology — verification status pending, see badges in the detailed trace view.</p>
          </div>
          <div className="text-right text-[10px] uppercase font-bold text-gray-500">
            GridIntel Substation Design <br/> {new Date().toLocaleDateString()}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8">
          <div className="calc-block">
            <h2 className="text-lg font-bold mb-3 uppercase border-b border-gray-300">1. Stringing Conditions</h2>
            <table className="pdf-table">
              <tbody>
                <tr><td>Conductor Name</td><td className="font-mono font-bold">{inputs.conductorName}</td></tr>
                <tr><td>Span Length (L)</td><td className="font-mono">{inputs.span_m.toFixed(2)} m</td></tr>
                <tr><td>Reference Temp</td><td className="font-mono">{inputs.refTemp_C.toFixed(2)} °C</td></tr>
                <tr><td>Initial Tension (% UTS)</td><td className="font-mono">{inputs.initialTension_pctUTS.toFixed(2)} %</td></tr>
                <tr><td>Safety Factor</td><td className="font-mono">{inputs.safetyFactor.toFixed(2)}</td></tr>
                <tr><td>Weight (w)</td><td className="font-mono">{inputs.weight_kg_m.toFixed(3)} kg/m</td></tr>
                <tr><td>Cross-section (A)</td><td className="font-mono">{inputs.area_mm2.toFixed(2)} mm²</td></tr>
                <tr><td>Modulus (E)</td><td className="font-mono">{inputs.elasticModulus_N_mm2.toFixed(0)} N/mm²</td></tr>
                <tr><td>Alpha (α)</td><td className="font-mono">{inputs.thermalExpCoeff.toExponential(2)} /°C</td></tr>
              </tbody>
            </table>
          </div>

          <div className="calc-block">
            <h2 className="text-lg font-bold mb-3 uppercase border-b border-gray-300">2. Sag-Tension Results</h2>
            <table className="pdf-table">
              <thead>
                <tr>
                  <th>Zone Condition</th>
                  <th>Temp (°C)</th>
                  <th>Tension (kg)</th>
                  <th>Sag (m)</th>
                </tr>
              </thead>
              <tbody>
                {results.sagTable.map((z, i) => (
                  <tr key={i}>
                    <td>{z.condition}</td>
                    <td className="font-mono">{z.temperature_C}</td>
                    <td className="font-mono">{z.tension_kg.toFixed(2)}</td>
                    <td className="font-mono font-bold">{z.sag_m.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            <div className="mt-4 p-3 border border-black bg-gray-50">
              <div className="font-bold">Maximum Design Sag: <span className="font-mono text-lg">{results.maxSag_m.toFixed(3)} m</span></div>
              <div className="text-[10px] text-gray-700 mt-1">This defines the minimum tower height/clearance.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AirClearancesReportTemplate({
  results,
  onBack,
}: {
  results: AirClearancesUnifiedResult;
  onBack: () => void;
}) {
  const { en50341, ieee1427, ceaBenchmark } = results;
  return (
    <div className="w-full h-full relative">
      <div className="absolute top-4 right-4 flex items-center gap-3 print:hidden z-10">
        <button onClick={onBack} className="px-4 py-2 rounded-lg bg-card border border-border text-[12px] font-bold text-foreground hover:bg-accent transition-colors">
          Back to Dashboard
        </button>
        <button onClick={() => window.print()} className="px-4 py-2 rounded-lg bg-purple-500 text-[12px] font-bold text-white hover:bg-purple-600 transition-colors">
          Print PDF Again
        </button>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * { visibility: hidden; }
          #report-print-area, #report-print-area * { visibility: visible; }
          #report-print-area { position: relative !important; left: 0; top: 0; width: 100%; background: white !important; color: black !important; }
          html, body, main, section, div { height: auto !important; min-height: auto !important; max-height: none !important; overflow: visible !important; }
          @page { size: A4 landscape; margin: 12mm 15mm; }
          .pdf-table, .calc-block { break-inside: avoid; page-break-inside: avoid; }
          .pdf-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
          .pdf-table th, .pdf-table td { border: 1px solid #000; padding: 4px 6px; text-align: left; font-size: 11px; }
          .pdf-table th { background: #f0f0f0; font-weight: bold; }
        }
      `}} />

      <div id="report-print-area" className="w-full bg-white text-black min-h-screen font-sans text-[13px] leading-tight print:block p-6">
        <div className="flex justify-between items-end border-b-2 border-black pb-2 mb-6">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight m-0 p-0 leading-none">
              Air Clearances &amp; Insulation Coordination Report
            </h1>
            <p className="text-[11px] font-bold mt-1 text-gray-600">
              BS EN 50341-1:2012 Table E.5 · IEEE Std 1427-2020 Annex B · CEA Schedule-2 (Mode: {ieee1427.inputs.calculationMode})
            </p>
            <p className="text-[10px] italic mt-1 text-gray-600">
              Worst-case verification status: {results.overallWorstCaseVerification}
            </p>
          </div>
          <div className="text-right text-[10px] uppercase font-bold text-gray-500">
            GridIntel Substation Design <br/> {new Date().toLocaleDateString()}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="calc-block">
            <h2 className="text-base font-bold mb-2 uppercase border-b border-gray-300">
              1. BS EN 50341-1 Overhead Clearances ({en50341.inputs.Us_kV} kV @ {en50341.inputs.altitudeM} m)
            </h2>
            <table className="pdf-table">
              <tbody>
                <tr><td>Fast-Front Del / Dpp</td><td className="font-mono font-bold">{en50341.fastFront.Del_m.toFixed(3)} m / {en50341.fastFront.Dpp_m.toFixed(3)} m</td></tr>
                <tr><td>Slow-Front Del / Dpp</td><td className="font-mono">{en50341.slowFront.applicable ? `${en50341.slowFront.Del_m?.toFixed(3)} m / ${en50341.slowFront.Dpp_m?.toFixed(3)} m` : "N/A (Range I)"}</td></tr>
                <tr><td>Power Frequency D50Hz_p_e / D50Hz_p_p</td><td className="font-mono font-bold">{en50341.powerFrequency.D50Hz_pe_m.toFixed(3)} m / {en50341.powerFrequency.D50Hz_pp_m.toFixed(3)} m</td></tr>
                <tr><td>Governing Del / Dpp</td><td className="font-mono font-bold">{en50341.governing.Del_m.toFixed(3)} m / {en50341.governing.Dpp_m.toFixed(3)} m</td></tr>
              </tbody>
            </table>
          </div>

          <div className="calc-block">
            <h2 className="text-base font-bold mb-2 uppercase border-b border-gray-300">
              2. IEEE 1427 Substation &amp; CEA Benchmark ({ieee1427.inputs.nominalVoltageKv} kV @ {ieee1427.inputs.altitudeM} m)
            </h2>
            <table className="pdf-table">
              <tbody>
                <tr><td>BIL-based P-G / P-P ({ieee1427.inputs.selectedBIL_kV} kV)</td><td className="font-mono">{ieee1427.bilClearances.Sp_g_m.toFixed(2)} m / {ieee1427.bilClearances.Sp_p_m.toFixed(2)} m</td></tr>
                <tr><td>BSL-based P-G / P-P (Site Altitude)</td><td className="font-mono">{ieee1427.bslPhaseToGround.SLG_alt_m.toFixed(2)} m / {ieee1427.bslPhaseToPhase.Spp_alt_m.toFixed(2)} m</td></tr>
                <tr><td>IEEE 1427 Governing P-G / P-P</td><td className="font-mono font-bold">{ieee1427.governing.Spg_m.toFixed(2)} m / {ieee1427.governing.Spp_m.toFixed(2)} m</td></tr>
                <tr><td>CEA Schedule-2 Statutory P-E / P-P</td><td className="font-mono">{ceaBenchmark.ceaSpec.phaseToEarth.conductorStructure.toFixed(2)} m / {ceaBenchmark.ceaSpec.phaseToPhase.conductorConductor.toFixed(2)} m</td></tr>
                <tr><td>Recommended Design P-E / P-P</td><td className="font-mono font-bold">{ceaBenchmark.recommendedDesignPhaseToEarth_m.toFixed(2)} m / {ceaBenchmark.recommendedDesignPhaseToPhase_m.toFixed(2)} m</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function LightningReportTemplate({
  results,
  onBack,
}: {
  results: LightningUnifiedResult;
  onBack: () => void;
}) {
  const { ieee998, iec62305 } = results;
  return (
    <div className="w-full h-full relative">
      <div className="absolute top-4 right-4 flex items-center gap-3 print:hidden z-10">
        <button onClick={onBack} className="px-4 py-2 rounded-lg bg-card border border-border text-[12px] font-bold text-foreground hover:bg-accent transition-colors">
          Back to Dashboard
        </button>
        <button onClick={() => window.print()} className="px-4 py-2 rounded-lg bg-cyan-600 text-[12px] font-bold text-white hover:bg-cyan-700 transition-colors">
          Print PDF Again
        </button>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * { visibility: hidden; }
          #report-print-area, #report-print-area * { visibility: visible; }
          #report-print-area { position: relative !important; left: 0; top: 0; width: 100%; background: white !important; color: black !important; }
          html, body, main, section, div { height: auto !important; min-height: auto !important; max-height: none !important; overflow: visible !important; }
          @page { size: A4 landscape; margin: 12mm 15mm; }
          .pdf-table, .calc-block { break-inside: avoid; page-break-inside: avoid; }
          .pdf-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
          .pdf-table th, .pdf-table td { border: 1px solid #000; padding: 4px 6px; text-align: left; font-size: 11px; }
          .pdf-table th { background: #f0f0f0; font-weight: bold; }
        }
      `}} />

      <div id="report-print-area" className="w-full bg-white text-black min-h-screen font-sans text-[13px] leading-tight print:block p-6">
        <div className="flex justify-between items-end border-b-2 border-black pb-2 mb-6">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight m-0 p-0 leading-none">
              Direct Stroke Lightning Protection (DSLP) Report
            </h1>
            <p className="text-[11px] font-bold mt-1 text-gray-600">
              {ieee998.inputs.nominalVoltageKv} kV Outdoor Switchyard (IEEE Std 998-1996) &amp; Control Building Risk (IEC 62305-2/3)
            </p>
            <p className="text-[10px] italic mt-1 text-gray-600">
              Mode: {ieee998.inputs.calculationMode} · Worst-case verification status: {results.overallWorstCaseVerification}
            </p>
          </div>
          <div className="text-right text-[10px] uppercase font-bold text-gray-500">
            GridIntel Substation Design <br/> {new Date().toLocaleDateString()}
          </div>
        </div>

        <div className="space-y-5">
          <div className="calc-block">
            <h2 className="text-base font-bold mb-2 uppercase border-b border-gray-300">
              1. Outdoor Switchyard Rolling Sphere Summary (BIL = {ieee998.inputs.bil_kV} kV, H_eff = {ieee998.effectiveShieldHeight_m.toFixed(2)} m, k = {ieee998.kFactorUsed.toFixed(1)})
            </h2>
            <table className="pdf-table">
              <thead>
                <tr>
                  <th>Target Conductor / Equipment</th>
                  <th>Bundle</th>
                  <th>Height A</th>
                  <th>Rc (m)</th>
                  <th>Zs (Ω)</th>
                  <th>Is (kA)</th>
                  <th>Strike Dist S (m)</th>
                  <th>Max X = 2L (m)</th>
                  <th>Actual X (m)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {ieee998.targetResults.map((tr) => (
                  <tr key={tr.target.id}>
                    <td>{tr.target.name}</td>
                    <td className="font-mono">{tr.target.nSubConductors}</td>
                    <td className="font-mono">{tr.target.heightAboveFgl_m.toFixed(2)} m</td>
                    <td className="font-mono">{tr.Rc_corona_m.toFixed(5)}</td>
                    <td className="font-mono">{tr.Zs_ohm.toFixed(2)}</td>
                    <td className="font-mono">{tr.Is_kA.toFixed(3)}</td>
                    <td className="font-mono font-bold">{tr.S_strikeDistance_m.toFixed(2)}</td>
                    <td className="font-mono font-bold">{tr.X_maxAllowableSpacing_m.toFixed(2)}</td>
                    <td className="font-mono">{tr.target.actualShieldSpacing_m.toFixed(1)}</td>
                    <td className="font-bold">{tr.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="calc-block">
            <h2 className="text-base font-bold mb-2 uppercase border-b border-gray-300">
              2. Control Building Risk Assessment — {iec62305.inputs.buildingName}
            </h2>
            <table className="pdf-table">
              <tbody>
                <tr><td>Dimensions (L × W × H) / Collection Area AD</td><td className="font-mono">{iec62305.inputs.length_m} × {iec62305.inputs.width_m} × {iec62305.inputs.height_m} m / {iec62305.AD_m2.toFixed(2)} m²</td></tr>
                <tr><td>Ground Flash Density NG / Dangerous Events ND</td><td className="font-mono">{iec62305.NG_perKm2Yr.toFixed(2)} /km²/yr / {iec62305.ND_perYr.toFixed(6)} /yr</td></tr>
                <tr><td>Risk Components RA / RB / Total R1</td><td className="font-mono font-bold">{iec62305.RA.toExponential(4)} / {iec62305.RB.toExponential(4)} / {iec62305.R1_unprotected.toExponential(4)} (RT = {iec62305.inputs.tolerableRisk_RT.toExponential(1)})</td></tr>
                <tr><td>Recommended LPS Class &amp; Down Conductors</td><td className="font-mono font-bold">Class {iec62305.appliedLpsClass} · {iec62305.minDownConductors} Nos. (Perimeter {iec62305.perimeter_m.toFixed(1)} m @ {iec62305.downConductorSpacing_m ?? "—"} m)</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Air-Core Reactors PDF Print Template ───
function ReactorReportTemplate({
  results,
  onBack,
}: {
  results: ReactorClearanceResult;
  onBack: () => void;
}) {
  const { inputs, clearances, strayField, eddyLoss, loopCurrent, connection, grounding } = results;
  return (
    <div className="w-full h-full relative">
      <div className="absolute top-4 right-4 flex items-center gap-3 print:hidden z-10">
        <button onClick={onBack} className="px-4 py-2 rounded-lg bg-card border border-border text-[12px] font-bold text-foreground hover:bg-accent transition-colors">
          Back to Dashboard
        </button>
        <button onClick={() => window.print()} className="px-4 py-2 rounded-lg bg-teal-600 text-[12px] font-bold text-white hover:bg-teal-700 transition-colors">
          Print PDF Again
        </button>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * { visibility: hidden; }
          #report-print-area, #report-print-area * { visibility: visible; }
          #report-print-area { position: relative !important; left: 0; top: 0; width: 100%; background: white !important; color: black !important; }
          html, body, main, section, div { height: auto !important; min-height: auto !important; max-height: none !important; overflow: visible !important; }
          @page { size: A4 landscape; margin: 12mm 15mm; }
          .pdf-table, .calc-block { break-inside: avoid; page-break-inside: avoid; }
          .pdf-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
          .pdf-table th, .pdf-table td { border: 1px solid #000; padding: 4px 6px; text-align: left; font-size: 11px; }
          .pdf-table th { background: #f0f0f0; font-weight: bold; }
        }
      `}} />

      <div id="report-print-area" className="w-full bg-white text-black min-h-screen font-sans text-[13px] leading-tight print:block p-6">
        <div className="flex justify-between items-end border-b-2 border-black pb-2 mb-6">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight m-0 p-0 leading-none">
              Air-Core Reactor Clearances, Eddy Losses &amp; Grounding Report
            </h1>
            <p className="text-[11px] font-bold mt-1 text-gray-600">
              {inputs.nominalVoltageKv} kV · {inputs.frequency_Hz} Hz · {inputs.ratedCurrent_A} A · OD {inputs.outerDiameter_m} m / ID {inputs.innerDiameter_m} m / Lw {inputs.windingLength_m} m
            </p>
            <p className="text-[10px] italic mt-1 text-gray-600">
              Mode: {inputs.calculationMode} · Overall Status: {results.overallStatus} · Worst-case verification status: {results.worstCaseVerification}
            </p>
          </div>
          <div className="text-right text-[10px] uppercase font-bold text-gray-500">
            GridIntel Substation Design <br/> {new Date().toLocaleDateString()}
          </div>
        </div>

        <div className="space-y-5">
          <div className="calc-block">
            <h2 className="text-base font-bold mb-2 uppercase border-b border-gray-300">
              1. Magnetic, Ventilation &amp; Electrical Clearances
            </h2>
            <table className="pdf-table">
              <tbody>
                <tr><td>MC1 Open Metallic Parts / MC2 Closed Loops</td><td className="font-mono font-bold">{clearances.MC1_m.toFixed(2)} m / {clearances.MC2_m.toFixed(2)} m</td></tr>
                <tr><td>Ventilation Clearance (1.5T) / CEA P-G Electrical</td><td className="font-mono">{clearances.ventilation_1_5T_m.toFixed(2)} m / {clearances.electricalPg_m.toFixed(2)} m</td></tr>
                <tr><td>Governing Radial Loop Requirement / Provided</td><td className="font-mono font-bold">{clearances.governingRadialLoop_m.toFixed(2)} m ({clearances.governingDriver}) / {inputs.actualRadialLoop_m.toFixed(2)} m ({clearances.radialLoopOk ? "PASS" : "FAIL"})</td></tr>
                <tr><td>Personnel Base Live-Part Elevation</td><td className="font-mono">{inputs.baseInsulatorBottomHeight_m.toFixed(2)} m ({inputs.isFenced ? "Fenced" : clearances.personnelElevationOk ? "PASS >= 2.60 m" : "FAIL < 2.60 m"})</td></tr>
              </tbody>
            </table>
          </div>

          <div className="calc-block">
            <h2 className="text-base font-bold mb-2 uppercase border-b border-gray-300">
              2. Stray Flux, Eddy Losses &amp; Connection / Grounding Audit
            </h2>
            <table className="pdf-table">
              <tbody>
                <tr><td>Stray Flux Density |B| @ Query / Dipole Guard</td><td className="font-mono">{strayField.B_rms_mT.toFixed(2)} mT rms ({strayField.dipoleValidityStatus})</td></tr>
                <tr><td>Skin Depth δ / Specific Eddy Loss p</td><td className="font-mono">{eddyLoss.skinDepth_mm.toFixed(2)} mm / {eddyLoss.specificEddyLoss_W_m.toFixed(1)} W/m</td></tr>
                <tr><td>Closed-Loop Induced Current / 2f Vibration</td><td className="font-mono">{loopCurrent.effectiveCurrentForSelectedRouting_A_rms.toFixed(1)} A rms / {loopCurrent.mechanicalVibrationFreq_Hz} Hz</td></tr>
                <tr><td>Terminal Limit / Heat-Sink Ampacity / Support &amp; Rebar</td><td className="font-mono">{connection.terminalMaxTemp_C}°C max · Heat-Sink: {connection.isAmpacityHeatSinkOk ? "PASS" : "FAIL"} · Grounding Checklist: {grounding.overallChecklistPass ? "PASS" : "ACTION REQUIRED"}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Earthmat Design PDF Print Template ───
function EarthmatReportTemplate({
  results,
  onBack,
}: {
  results: EarthmatResult;
  onBack: () => void;
}) {
  const { inputs, step2, step3, step4, step5, step6, step7, step8, rodComparison, verdict } = results;
  return (
    <div className="w-full h-full relative">
      <div className="absolute top-4 right-4 flex items-center gap-3 print:hidden z-10">
        <button onClick={onBack} className="px-4 py-2 rounded-lg bg-card border border-border text-[12px] font-bold text-foreground hover:bg-accent transition-colors">
          Back to Dashboard
        </button>
        <button onClick={() => window.print()} className="px-4 py-2 rounded-lg bg-blue-600 text-[12px] font-bold text-white hover:bg-blue-700 transition-colors">
          Print PDF Again
        </button>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * { visibility: hidden; }
          #report-print-area, #report-print-area * { visibility: visible; }
          #report-print-area { position: relative !important; left: 0; top: 0; width: 100%; background: white !important; color: black !important; }
          html, body, main, section, div { height: auto !important; min-height: auto !important; max-height: none !important; overflow: visible !important; }
          @page { size: A4 landscape; margin: 12mm 15mm; }
          .pdf-table, .calc-block { break-inside: avoid; page-break-inside: avoid; }
          .pdf-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
          .pdf-table th, .pdf-table td { border: 1px solid #000; padding: 4px 6px; text-align: left; font-size: 11px; }
          .pdf-table th { background: #f0f0f0; font-weight: bold; }
        }
      `}} />

      <div id="report-print-area" className="w-full bg-white text-black min-h-screen font-sans text-[13px] leading-tight print:block p-6">
        <div className="flex justify-between items-end border-b-2 border-black pb-2 mb-6">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight m-0 p-0 leading-none">
              Substation Earthmat &amp; Grounding Design Report
            </h1>
            <p className="text-[11px] font-bold mt-1 text-gray-600">
              {inputs.Vs} kV Switchyard ({inputs.L} m × {inputs.B} m, A = {step4.A_area} m²) · Soil ρ = {inputs.rho} Ω·m · Surface ρs = {inputs.rho_s} Ω·m (Hs = {inputs.Hs} m)
            </p>
            <p className="text-[10px] italic mt-1 text-gray-600">
              Mode: {inputs.reproductionMode ? "PDF Reproduction" : "Rigorous Physics"} · Body Weight: {verdict.bodyWeight} kg · Material DB: {step2.materialTableUsed} · Worst-case verification: {results.worstCaseVerification}
            </p>
          </div>
          <div className="text-right text-[10px] uppercase font-bold text-gray-500">
            GridIntel Substation Design <br/> {new Date().toLocaleDateString()}
          </div>
        </div>

        <div className="space-y-5">
          <div className="calc-block">
            <h2 className="text-base font-bold mb-2 uppercase border-b border-gray-300">
              1. Conductor Sizing, Tolerable Limits &amp; Sverak Grid Resistance
            </h2>
            <table className="pdf-table">
              <tbody>
                <tr><td>Conductor Material &amp; Sizing</td><td className="font-mono font-bold">{results.material.name} · Req: {step2.A_req_mm2.toFixed(2)} mm² ({step2.Akcmil.toFixed(2)} kcmil) vs Selected: {step2.A_selected_mm2.toFixed(1)} mm² ({step2.isConductorSafe ? "SAFE" : "FAIL"})</td></tr>
                <tr><td>Surface Derating &amp; Tolerable Touch/Step (50 kg / 70 kg)</td><td className="font-mono">Cs = {step3.Cs.toFixed(4)} · Etouch50/70 = {step3.Etouch50.toFixed(1)} / {step3.Etouch70.toFixed(1)} V · Estep50/70 = {step3.Estep50.toFixed(1)} / {step3.Estep70.toFixed(1)} V</td></tr>
                <tr><td>Buried Conductor &amp; Sverak Resistance (Rg)</td><td className="font-mono font-bold">Lc = {step4.Lc.toFixed(1)} m, LR = {step4.LR.toFixed(1)} m, LT = {step4.LT.toFixed(1)} m · Rg = {step5.Rg.toFixed(4)} Ω (IG = {step6.IG.toFixed(1)} A, GPR = {step7.GPR.toFixed(1)} V)</td></tr>
                <tr><td>Geometry &amp; Mesh/Step Potentials</td><td className="font-mono font-bold">n = {step8.n.toFixed(2)}, Ki = {step8.Ki.toFixed(3)}, Km = {step8.Km.toFixed(4)}, Ks = {step8.Ks.toFixed(4)} · Em = {step8.Em.toFixed(2)} V, Es = {step8.Es.toFixed(2)} V ({verdict.bodyWeight}kg: {verdict.summaryStatus})</td></tr>
                {verdict.fatalErrors.length > 0 && (
                  <tr><td>Validation Status (FATAL)</td><td className="font-mono font-bold text-red-700">{verdict.fatalErrors.join(" | ")}</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="calc-block">
            <h2 className="text-base font-bold mb-2 uppercase border-b border-gray-300">
              2. Side-by-Side Rod Comparison (Without Rods vs With Rods)
            </h2>
            <table className="pdf-table">
              <thead>
                <tr>
                  <th>Configuration</th>
                  <th>LT (m)</th>
                  <th>Rg (Ω)</th>
                  <th>Kii</th>
                  <th>Km</th>
                  <th>Em (V)</th>
                  <th>Es (V)</th>
                  <th>50 kg / 70 kg Status</th>
                </tr>
              </thead>
              <tbody>
                {[rodComparison.withoutRods, rodComparison.withRods].map((r, i) => (
                  <tr key={i}>
                    <td>{r.label}</td>
                    <td className="font-mono">{r.LT_m.toFixed(0)}</td>
                    <td className="font-mono">{r.Rg_ohm.toFixed(3)}</td>
                    <td className="font-mono">{r.Kii.toFixed(3)}</td>
                    <td className="font-mono">{r.Km.toFixed(4)}</td>
                    <td className="font-mono font-bold">{r.Em_V.toFixed(2)}</td>
                    <td className="font-mono">{r.Es_V.toFixed(2)}</td>
                    <td className="font-bold">{r.touchSafe50 && r.stepSafe50 ? "50kg PASS" : "50kg MODIFY"} / {r.touchSafe70 && r.stepSafe70 ? "70kg PASS" : "70kg MODIFY"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
