"use client";

import { useState, useMemo } from "react";
import {
  ShieldAlert, Network, DollarSign, Shield, Gauge, Compass,
  Maximize2, CloudLightning, Scale, Cable, Activity, Magnet,
  Search, X, LayoutGrid, List, Play, FileText, FolderOpen,
  AlertTriangle, CheckCircle2, XCircle, Clock, ArrowRight,
  Link2, FileDown, Filter
} from "lucide-react";
import type { ModuleId } from "@/components/v2/Sidebar";
import type {
  HomeDashboardRollup,
  HomeModuleSummary,
  ModuleHealthStatus,
  ReportTargetKey,
} from "@/lib/homeSummaryEngine";
import type { VerificationTag } from "@/lib/types/verification";
import { VerificationBadge } from "@/components/dashboard/sc-forces/VerificationBadge";

const MODULE_ICONS: Record<string, React.ElementType> = {
  fault: ShieldAlert,
  loadflow: Network,
  losses: DollarSign,
  contingency: Shield,
  protection: ShieldAlert,
  ctsizing: Gauge,
  earthmat: Compass,
  airclearances: Maximize2,
  lightning: CloudLightning,
  conductorsizing: Scale,
  sagtension: Cable,
  scforces: Activity,
  reactorclearances: Magnet,
};

function StatusBadge({ status }: { status: ModuleHealthStatus }) {
  switch (status) {
    case "PASS":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
          <CheckCircle2 className="w-3 h-3" />
          Pass
        </span>
      );
    case "WARN":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/12 text-amber-700 dark:text-amber-400 border border-amber-500/25">
          <AlertTriangle className="w-3 h-3" />
          Review
        </span>
      );
    case "FAIL":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-500/12 text-red-700 dark:text-red-400 border border-red-500/25">
          <XCircle className="w-3 h-3" />
          Fail
        </span>
      );
    case "NOT_RUN":
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-muted text-muted-foreground border border-border">
          <Clock className="w-3 h-3" />
          Not Run
        </span>
      );
  }
}

export function BentoHome({
  rollup,
  onNavigate,
  onOpenReport,
  onRunBaseline,
}: {
  rollup: HomeDashboardRollup;
  onNavigate: (moduleId: ModuleId) => void;
  onOpenReport: (reportKey?: ReportTargetKey) => void;
  onRunBaseline?: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState<"ALL" | "Electrical" | "Mechanical">("ALL");
  const [onlyNeedsAction, setOnlyNeedsAction] = useState(false);
  const [verificationFilter, setVerificationFilter] = useState<VerificationTag | "ALL">("ALL");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  const { counts, alerts, summaries, needsBaselineRun } = rollup;

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaries.filter((item) => {
      if (domainFilter !== "ALL" && item.domain !== domainFilter) return false;
      if (
        onlyNeedsAction &&
        item.status !== "FAIL" &&
        item.status !== "WARN" &&
        item.linkStatus !== "STALE"
      ) {
        return false;
      }
      if (verificationFilter !== "ALL" && item.runtimeVerification !== verificationFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.headline.toLowerCase().includes(q) ||
        item.subline.toLowerCase().includes(q) ||
        item.standards.some((st) => st.toLowerCase().includes(q))
      );
    });
  }, [summaries, searchQuery, domainFilter, onlyNeedsAction, verificationFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    domainFilter !== "ALL" ||
    onlyNeedsAction ||
    verificationFilter !== "ALL";

  const clearAllFilters = () => {
    setSearchQuery("");
    setDomainFilter("ALL");
    setOnlyNeedsAction(false);
    setVerificationFilter("ALL");
  };

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto pb-24">
      {/* 1. Slim Header Row (Action Focused — TopBar already shows Project/Study/Case + Ctrl+K) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight">
            Engineering Command Center
          </h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">
            Master catalog of all {counts.total} substation &amp; transmission calculations with live case status
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {needsBaselineRun && onRunBaseline && (
            <button
              type="button"
              onClick={onRunBaseline}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-semibold bg-blue-600 text-white hover:bg-blue-500 transition-colors cursor-pointer shadow-sm"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Run Baseline (Fault + LF)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenReport()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-semibold bg-card border border-border text-foreground hover:bg-accent transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-blue-500" />
            <span>Generate Report</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("projects")}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-semibold bg-card border border-border text-foreground hover:bg-accent transition-colors cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Projects &amp; Cases</span>
          </button>
        </div>
      </div>

      {/* 2. Compact Project Rollup Strip (Zero Repeated Module Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Modules Passing
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {counts.pass}
            </span>
            <span className="text-[13px] text-muted-foreground">/ {counts.total}</span>
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1">
            {counts.notRun} on-demand pending
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOnlyNeedsAction((prev) => !prev)}
          className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
            onlyNeedsAction
              ? "border-amber-500/50 bg-amber-500/10"
              : counts.fail > 0
              ? "border-red-500/30 bg-red-500/[0.04] hover:border-red-500/50"
              : counts.needsAction > 0
              ? "border-amber-500/30 bg-amber-500/[0.04] hover:border-amber-500/50"
              : "border-border bg-card hover:border-emerald-500/30"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Needs Action
            </span>
            <Filter className="w-3 h-3 text-muted-foreground" />
          </div>
          <div
            className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
              counts.fail > 0
                ? "text-red-600 dark:text-red-400"
                : counts.needsAction > 0
                ? "text-amber-700 dark:text-amber-400"
                : "text-emerald-700 dark:text-emerald-400"
            }`}
          >
            {counts.needsAction}
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1">
            {counts.fail} fail · {counts.warn} warn/stale
          </div>
        </button>

        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Runtime Verification
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px] font-bold">
            {(
              [
                {
                  tag: "VERIFIED" as const,
                  label: `${counts.verifiedRuntime} VER`,
                  cls: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25",
                },
                {
                  tag: "ANALYTICAL_DERIVATION" as const,
                  label: `${counts.analyticalRuntime} ANA`,
                  cls: "bg-blue-500/12 text-blue-700 dark:text-blue-400 border-blue-500/25",
                },
                {
                  tag: "APPROXIMATE" as const,
                  label: `${counts.approximateRuntime} APPX`,
                  cls: "bg-amber-500/12 text-amber-700 dark:text-amber-400 border-amber-500/25",
                },
              ]
            ).map((chip) => (
              <button
                key={chip.tag}
                type="button"
                onClick={() =>
                  setVerificationFilter((prev) => (prev === chip.tag ? "ALL" : chip.tag))
                }
                title="Filter modules by runtime verification status"
                className={`px-2 py-0.5 rounded border transition-all cursor-pointer ${chip.cls} ${
                  verificationFilter === chip.tag ? "ring-2 ring-blue-500/60" : ""
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <div className="text-[10.5px] text-muted-foreground mt-1.5">
            Click tag to filter catalog
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Integration &amp; Exports
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-bold text-foreground">{counts.printableReports}</span>
            <span className="text-[12px] text-muted-foreground">A4 PDFs</span>
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1 flex items-center gap-1.5">
            <Link2 className="w-3 h-3 text-teal-500" />
            <span>{counts.linkedActive} upstream link{counts.linkedActive === 1 ? "" : "s"} active</span>
          </div>
        </div>
      </div>

      {/* 3. Conditional Smart Alerts Strip (Hidden when zero real issues) */}
      {alerts.length > 0 && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.04] p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              Active Design Alerts ({alerts.length})
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-[12px] ${
                  alert.severity === "FAIL"
                    ? "bg-red-500/[0.06] border-red-500/25"
                    : "bg-card/80 border-border"
                }`}
              >
                <div className="min-w-0">
                  <span
                    className={`font-bold mr-1.5 ${
                      alert.severity === "FAIL"
                        ? "text-red-600 dark:text-red-400"
                        : "text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {alert.moduleTitle}:
                  </span>
                  <span className="text-foreground/90">{alert.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(alert.moduleId)}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer flex items-center gap-1"
                >
                  <span>Fix</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Master Calculation Catalog (Search + Domain Filter + Grid/Table Toggle) */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-card border border-border rounded-xl p-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search calculation, standard (IEEE 80, EN 50341, IEC 60909)..."
              className="w-full bg-background border border-border rounded-lg pl-9 pr-8 py-1.5 text-[12.5px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-blue-500/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Domain & Triage Filters + View Switch */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-background border border-border rounded-lg p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: "ALL" as const, label: `All (${counts.total})` },
                  { id: "Electrical" as const, label: `Electrical (${counts.electrical})` },
                  { id: "Mechanical" as const, label: `Mechanical (${counts.mechanical})` },
                ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDomainFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    domainFilter === tab.id
                      ? "bg-blue-500/15 text-blue-600 dark:text-blue-400 font-bold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyNeedsAction((prev) => !prev)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                onlyNeedsAction
                  ? "bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300"
                  : "bg-background border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              Needs Action ({counts.needsAction})
            </button>

            {verificationFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setVerificationFilter("ALL")}
                className="px-2 py-1.5 rounded-lg text-[11px] font-mono bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-400 flex items-center gap-1 cursor-pointer"
              >
                <span>{verificationFilter}</span>
                <X className="w-3 h-3" />
              </button>
            )}

            <div className="flex items-center bg-background border border-border rounded-lg p-0.5 ml-auto">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                title="Card Grid View"
                className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                  viewMode === "grid" ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                title="Compact Engineering Table"
                className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                  viewMode === "table" ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Empty Filter State */}
        {filteredSummaries.length === 0 && (
          <div className="bg-card border border-border rounded-xl p-10 text-center space-y-2">
            <div className="text-[13px] font-semibold text-foreground">
              No matching calculations found
            </div>
            <p className="text-[12px] text-muted-foreground">
              Adjust your search text, domain tab, or verification filter.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-2 px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-400 text-[12px] font-semibold cursor-pointer hover:bg-blue-500/20"
              >
                Reset Filters
              </button>
            )}
          </div>
        )}

        {/* GRID VIEW */}
        {filteredSummaries.length > 0 && viewMode === "grid" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredSummaries.map((item: HomeModuleSummary) => {
              const Icon = MODULE_ICONS[item.id] ?? Activity;
              return (
                <div
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onNavigate(item.id);
                    }
                  }}
                  className="group bg-card border border-border hover:border-blue-500/40 rounded-xl p-4 flex flex-col justify-between gap-3 transition-all duration-150 cursor-pointer hover:-translate-y-0.5"
                >
                  {/* Element 1: Title + Icon + Status */}
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-accent/60 border border-border flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-blue-500" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[13.5px] font-bold text-foreground truncate group-hover:text-blue-500 transition-colors">
                            {item.title}
                          </h3>
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            {item.domain}
                            {item.phase ? ` · Phase ${item.phase}` : ""}
                          </div>
                        </div>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>

                    {/* Element 2: Standards Chip(s) */}
                    <div className="flex flex-wrap gap-1">
                      {item.standards.slice(0, 3).map((std) => (
                        <span
                          key={std}
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-accent/50 border border-border/60 text-muted-foreground truncate max-w-full"
                        >
                          {std}
                        </span>
                      ))}
                    </div>

                    {/* Element 3: Live Headline Output */}
                    <div className="pt-1 border-t border-border/60">
                      <div className="text-[13px] font-mono font-bold text-foreground tabular-nums truncate">
                        {item.headline}
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground truncate mt-0.5">
                        {item.subline}
                      </div>
                    </div>
                  </div>

                  {/* Element 4: Verification + Mode/Link Pills + Open/PDF Actions */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/50">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <VerificationBadge tag={item.runtimeVerification} />
                      {item.isReproMode && (
                        <span
                          title="Module is running in PDF Reproduction mode instead of Rigorous Physics"
                          className="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                        >
                          Repro Mode
                        </span>
                      )}
                      {item.linkStatus && (
                        <span
                          title={item.linkLabel}
                          className={`inline-flex items-center gap-1 text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                            item.linkStatus === "STALE"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                              : "bg-teal-500/12 text-teal-700 dark:text-teal-400 border-teal-500/25"
                          }`}
                        >
                          <Link2 className="w-2.5 h-2.5" />
                          {item.linkStatus === "STALE" ? "Stale" : "Linked"}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.reportKey && (
                        <button
                          type="button"
                          disabled={item.status === "NOT_RUN"}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (item.status !== "NOT_RUN") onOpenReport(item.reportKey);
                          }}
                          title={
                            item.status === "NOT_RUN"
                              ? `Run ${item.title} first to generate A4 PDF`
                              : `Open A4 PDF Report for ${item.title}`
                          }
                          className="p-1.5 rounded-lg border border-border bg-background hover:bg-accent text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-background"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                        <span>Open</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* COMPACT ENGINEERING TABLE VIEW */}
        {filteredSummaries.length > 0 && viewMode === "table" && (
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] text-left">
                <thead className="bg-accent/40 text-muted-foreground uppercase text-[10px] font-bold tracking-wider">
                  <tr>
                    <th className="p-3">Calculation Module</th>
                    <th className="p-3">Domain</th>
                    <th className="p-3">Standards</th>
                    <th className="p-3">Live Summary</th>
                    <th className="p-3">Audit &amp; Links</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredSummaries.map((item) => {
                    const Icon = MODULE_ICONS[item.id] ?? Activity;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => onNavigate(item.id)}
                        className="hover:bg-accent/30 transition-colors cursor-pointer"
                      >
                        <td className="p-3">
                          <div className="flex items-center gap-2 font-semibold text-foreground">
                            <Icon className="w-4 h-4 text-blue-500 shrink-0" />
                            <span>{item.title}</span>
                          </div>
                        </td>
                        <td className="p-3 text-[11px] text-muted-foreground">
                          {item.domain}
                          {item.phase ? ` (P${item.phase})` : ""}
                        </td>
                        <td className="p-3 font-mono text-[10.5px] text-muted-foreground max-w-[220px] truncate">
                          {item.standards.join(" · ")}
                        </td>
                        <td className="p-3 font-mono tabular-nums">
                          <div className="font-bold text-foreground">{item.headline}</div>
                          <div className="text-[10.5px] text-muted-foreground">{item.subline}</div>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <VerificationBadge tag={item.runtimeVerification} />
                            {item.isReproMode && (
                              <span className="text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                Repro
                              </span>
                            )}
                            {item.linkStatus && (
                              <span
                                className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                                  item.linkStatus === "STALE"
                                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                    : "bg-teal-500/12 text-teal-700 dark:text-teal-400 border-teal-500/25"
                                }`}
                              >
                                {item.linkStatus === "STALE" ? "Stale" : "Linked"}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {item.reportKey && (
                              <button
                                type="button"
                                disabled={item.status === "NOT_RUN"}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (item.status !== "NOT_RUN") onOpenReport(item.reportKey);
                                }}
                                title={
                                  item.status === "NOT_RUN"
                                    ? `Run ${item.title} first to generate A4 PDF`
                                    : "Open PDF Report"
                                }
                                className="p-1.5 rounded-lg border border-border bg-background hover:bg-accent text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-background"
                              >
                                <FileDown className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onNavigate(item.id);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-400 text-[11px] font-semibold hover:bg-blue-500/20 cursor-pointer"
                            >
                              Open →
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
