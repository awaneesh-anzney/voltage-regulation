"use client";

import { useState } from "react";
import {
  Activity,
  Cable,
  CloudLightning,
  Compass,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Magnet,
  Maximize2,
  ShieldAlert,
} from "lucide-react";
import type { ProjectState } from "@/lib/workspaceTypes";
import type { SCResults } from "@/lib/scForcesEngine";
import type { FaultResults } from "@/lib/faultSolver";
import type { SagTensionResults } from "@/lib/sagTensionEngine";
import type { AirClearancesUnifiedResult } from "@/lib/airClearancesEngine";
import type { LightningUnifiedResult } from "@/lib/lightningProtectionEngine";
import type { ReactorClearanceResult } from "@/lib/reactorClearanceEngine";
import type { EarthmatResult } from "@/lib/earthmatEngine";
import { evaluateEarthmatFaultLinkStatus } from "@/lib/earthmatFaultLink";
import type { ReportTargetKey } from "@/lib/homeSummaryEngine";
import { SCForcesReportTemplate } from "@/components/v2/reports/SCForcesReportTemplate";
import { FaultReportTemplate } from "@/components/v2/reports/FaultReportTemplate";
import { SagTensionReportTemplate } from "@/components/v2/reports/SagTensionReportTemplate";
import { AirClearancesReportTemplate } from "@/components/v2/reports/AirClearancesReportTemplate";
import { LightningReportTemplate } from "@/components/v2/reports/LightningReportTemplate";
import { ReactorReportTemplate } from "@/components/v2/reports/ReactorReportTemplate";
import { EarthmatReportTemplate } from "@/components/v2/reports/EarthmatReportTemplate";

interface ReportModuleProps {
  project: ProjectState;
  scResults: SCResults | null;
  faultResults: FaultResults | null;
  sagResults: SagTensionResults | null;
  airClearancesResults?: AirClearancesUnifiedResult | null;
  lightningResults?: LightningUnifiedResult | null;
  reactorResults?: ReactorClearanceResult | null;
  earthmatResults?: EarthmatResult | null;
  initialReport?: "dashboard" | ReportTargetKey;
}

export function ReportModule({
  project,
  scResults,
  faultResults,
  sagResults,
  airClearancesResults,
  lightningResults,
  reactorResults,
  earthmatResults,
  initialReport = "dashboard",
}: ReportModuleProps) {
  const [activeReport, setActiveReport] = useState<"dashboard" | ReportTargetKey>(initialReport);
  const [exportingKey, setExportingKey] = useState<ReportTargetKey | null>(null);

  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(project, null, 2));
    const downloadAnchorNode = document.createElement("a");
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute(
      "download",
      `gridintel_project_${new Date().toISOString().split("T")[0]}.json`
    );
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const openAndPrint = (target: ReportTargetKey, available: boolean, label: string) => {
    if (!available) {
      alert(`No ${label} results available to print.`);
      return;
    }
    setActiveReport(target);
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const earthmatFaultLinkStatus = earthmatResults
    ? evaluateEarthmatFaultLinkStatus({
        link: project.earthmatFaultLink,
        faultResults,
        faultVoltageKv: project.faultInputs.voltageKv,
        earthmatInputs: project.earthmatInputs ?? earthmatResults.inputs,
      })
    : undefined;

  const handleExportExcel = async (target: ReportTargetKey) => {
    setExportingKey(target);
    try {
      if (target === "scforces") {
        if (!scResults) return;
        const { downloadSCForcesExcel } = await import("@/lib/export/scForcesExcelExport");
        await downloadSCForcesExcel(project.scInputs, scResults, { projectName: project.projectName });
      } else if (target === "fault") {
        if (!faultResults) return;
        const { downloadFaultExcel } = await import("@/lib/export/faultExcelExport");
        await downloadFaultExcel(project.faultInputs, faultResults, { projectName: project.projectName });
      } else if (target === "sagtension") {
        if (!sagResults) return;
        const { downloadSagTensionExcel } = await import("@/lib/export/sagTensionExcelExport");
        await downloadSagTensionExcel(project.sagInputs, sagResults, { projectName: project.projectName });
      } else if (target === "airclearances") {
        if (!airClearancesResults) return;
        const { downloadAirClearancesExcel } = await import("@/lib/export/airClearancesExcelExport");
        await downloadAirClearancesExcel(airClearancesResults, { projectName: project.projectName });
      } else if (target === "lightning") {
        if (!lightningResults) return;
        const { downloadLightningExcel } = await import("@/lib/export/lightningExcelExport");
        await downloadLightningExcel(lightningResults, { projectName: project.projectName });
      } else if (target === "reactorclearances") {
        if (!reactorResults) return;
        const { downloadReactorExcel } = await import("@/lib/export/reactorExcelExport");
        await downloadReactorExcel(reactorResults, { projectName: project.projectName });
      } else if (target === "earthmat") {
        if (!earthmatResults) return;
        const { downloadEarthmatExcel } = await import("@/lib/export/earthmatExcelExport");
        await downloadEarthmatExcel(earthmatResults, {
          projectName: project.projectName,
          faultLinkStatus: earthmatFaultLinkStatus,
        });
      }
    } catch (err) {
      console.error(`Failed to export ${target} Excel workbook:`, err);
      alert("Failed to generate Excel workbook (.xlsx). Please check console details.");
    } finally {
      setExportingKey(null);
    }
  };

  if (activeReport === "scforces" && scResults) {
    return (
      <SCForcesReportTemplate
        inputs={project.scInputs}
        results={scResults}
        projectName={project.projectName}
        onBack={() => setActiveReport("dashboard")}
      />
    );
  }
  if (activeReport === "fault" && faultResults) {
    return (
      <FaultReportTemplate
        inputs={project.faultInputs}
        results={faultResults}
        projectName={project.projectName}
        onBack={() => setActiveReport("dashboard")}
      />
    );
  }
  if (activeReport === "sagtension" && sagResults) {
    return (
      <SagTensionReportTemplate
        inputs={project.sagInputs}
        results={sagResults}
        projectName={project.projectName}
        onBack={() => setActiveReport("dashboard")}
      />
    );
  }
  if (activeReport === "airclearances" && airClearancesResults) {
    return (
      <AirClearancesReportTemplate
        results={airClearancesResults}
        projectName={project.projectName}
        onBack={() => setActiveReport("dashboard")}
      />
    );
  }
  if (activeReport === "lightning" && lightningResults) {
    return (
      <LightningReportTemplate
        results={lightningResults}
        projectName={project.projectName}
        onBack={() => setActiveReport("dashboard")}
      />
    );
  }
  if (activeReport === "reactorclearances" && reactorResults) {
    return (
      <ReactorReportTemplate
        results={reactorResults}
        projectName={project.projectName}
        onBack={() => setActiveReport("dashboard")}
      />
    );
  }
  if (activeReport === "earthmat" && earthmatResults) {
    return (
      <EarthmatReportTemplate
        results={earthmatResults}
        projectName={project.projectName}
        faultLinkStatus={earthmatFaultLinkStatus}
        onBack={() => setActiveReport("dashboard")}
      />
    );
  }

  const cards: Array<{
    key: ReportTargetKey;
    title: string;
    subtitle: string;
    description: string;
    available: boolean;
    pdfBtnClass: string;
    iconBoxClass: string;
    icon: React.ReactNode;
  }> = [
    {
      key: "scforces",
      title: "SC Forces (IEC 60865-1)",
      subtitle: "Unified A4 PDF & Live Excel",
      description:
        "Short-circuit electrodynamic mechanical forces, conductor swing displacement, bundle pinch, and air clearances.",
      available: Boolean(scResults),
      pdfBtnClass: "bg-emerald-600 hover:bg-emerald-700",
      iconBoxClass: "bg-emerald-500/10 border-emerald-500/30",
      icon: <Activity className="w-5 h-5 text-emerald-500" />,
    },
    {
      key: "fault",
      title: "Fault Analysis (IEC 60909)",
      subtitle: "Unified A4 PDF & Live Excel",
      description:
        "3-Phase, SLG, L-L, and LLG symmetrical/asymmetrical fault currents, peak factors, and sequence networks.",
      available: Boolean(faultResults),
      pdfBtnClass: "bg-amber-600 hover:bg-amber-700",
      iconBoxClass: "bg-amber-500/10 border-amber-500/30",
      icon: <ShieldAlert className="w-5 h-5 text-amber-500" />,
    },
    {
      key: "sagtension",
      title: "Sag-Tension Profile",
      subtitle: "Unified A4 PDF & Live Excel",
      description:
        "Catenary sag-tension state-change envelope across Initial/Final tracks, wind/ice loading, and clearances.",
      available: Boolean(sagResults),
      pdfBtnClass: "bg-teal-600 hover:bg-teal-700",
      iconBoxClass: "bg-teal-500/10 border-teal-500/30",
      icon: <Cable className="w-5 h-5 text-teal-500" />,
    },
    {
      key: "airclearances",
      title: "Air Clearances & Insulation",
      subtitle: "Unified A4 PDF & Live Excel",
      description:
        "EN 50341 overhead gaps, IEEE Std 1427 BIL/BSL & Gallet clearances, and CEA Schedule-2 envelope check.",
      available: Boolean(airClearancesResults),
      pdfBtnClass: "bg-purple-600 hover:bg-purple-700",
      iconBoxClass: "bg-purple-500/10 border-purple-500/30",
      icon: <Maximize2 className="w-5 h-5 text-purple-500" />,
    },
    {
      key: "lightning",
      title: "Lightning Protection (DSLP)",
      subtitle: "Unified A4 PDF & Live Excel",
      description:
        "Switchyard Direct Stroke Lightning Protection (Rolling Sphere) and Control Building Risk Assessment.",
      available: Boolean(lightningResults),
      pdfBtnClass: "bg-cyan-600 hover:bg-cyan-700",
      iconBoxClass: "bg-cyan-500/10 border-cyan-500/30",
      icon: <CloudLightning className="w-5 h-5 text-cyan-500" />,
    },
    {
      key: "reactorclearances",
      title: "Air-Core Reactors",
      subtitle: "Unified A4 PDF & Live Excel",
      description:
        "Magnetic Clearances (MC1 / MC2), Thin-Plate Eddy Losses, Terminal Heat-Sink Sizing & Support Grounding Audit.",
      available: Boolean(reactorResults),
      pdfBtnClass: "bg-teal-600 hover:bg-teal-700",
      iconBoxClass: "bg-teal-500/10 border-teal-500/30",
      icon: <Magnet className="w-5 h-5 text-teal-500" />,
    },
    {
      key: "earthmat",
      title: "Earthmat & Grounding",
      subtitle: "Unified A4 PDF & Live Excel",
      description:
        "IEEE Std 80 Switchyard Grounding: Fault Transfer, Conductor Sizing, Sverak Rg, GPR, 50/70 kg Step & Touch Limits.",
      available: Boolean(earthmatResults),
      pdfBtnClass: "bg-blue-600 hover:bg-blue-700",
      iconBoxClass: "bg-blue-500/10 border-blue-500/30",
      icon: <Compass className="w-5 h-5 text-blue-500" />,
    },
  ];

  return (
    <div className="p-6 max-w-5xl mx-auto pb-20 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-2">
          <Download className="w-5 h-5 text-blue-500" />
          Report Builder &amp; Excel Export
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1.5 max-w-2xl">
          Generate standardized A4 PDF calculation dossiers or download live-formula editable Excel (.xlsx) workbooks for every module.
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
            Export all parameters, history states, and module configurations across the entire GridIntel project.
          </p>
          <button
            type="button"
            onClick={handleExportJSON}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-500 text-white font-bold text-[13px] hover:bg-blue-600 transition-colors cursor-pointer"
          >
            <FileJson className="w-4 h-4" />
            Download Full Project JSON
          </button>
        </div>

        {/* All 7 Engineering Module Cards */}
        {cards.map((card) => (
          <div key={card.key} className="bg-card border border-border rounded-2xl p-5 flex flex-col">
            <div className="flex items-center gap-3 mb-4">
              <div
                className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${card.iconBoxClass}`}
              >
                {card.icon}
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">{card.title}</h3>
                <p className="text-[11px] text-muted-foreground">{card.subtitle}</p>
              </div>
            </div>
            <p className="text-[12px] text-muted-foreground/80 flex-1 mb-6">
              {card.description}
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => openAndPrint(card.key, card.available, card.title)}
                disabled={!card.available}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white font-bold text-[13px] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${card.pdfBtnClass}`}
              >
                <FileText className="w-4 h-4" />
                {card.available ? "Generate & Print PDF" : "Missing Calculations"}
              </button>
              <button
                type="button"
                onClick={() => void handleExportExcel(card.key)}
                disabled={!card.available || exportingKey === card.key}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-[13px] hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Download live-formula .xlsx workbook with editable blue inputs and locked formulas"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {exportingKey === card.key ? "Exporting..." : "Export Excel (.xlsx)"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
