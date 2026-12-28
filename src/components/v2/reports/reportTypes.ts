import type { VerificationTag } from "@/lib/types/verification";

export interface ReportDocumentMeta {
  title: string;
  subtitle: string;
  projectName: string;
  docNumber: string;
  revision: string;
  dateStr: string;
  preparedBy: string;
  checkedBy: string;
  approvedBy: string;
  solverModeLabel: string;
  standardBasisLabel: string;
  worstCaseVerification: VerificationTag;
  overallVerdictLabel: string;
  overallVerdictTone: "pass" | "fail" | "invalid";
  faultLinkLabel?: string;
}

export interface ReportInputRow {
  parameter: string;
  symbol: string;
  value: string;
  unit: string;
  notes?: string;
}

export interface ReportInputGroup {
  groupTitle: string;
  rows: ReportInputRow[];
}

export interface ReportStepCalculation {
  stepNumber: string;
  title: string;
  formula: string;
  substitution: string;
  resultLabel: string;
  resultValue: string;
  unit: string;
  status?: "PASS" | "FAIL" | "INFO" | "CAUTION";
  refId: string;
  verification: VerificationTag;
  notes?: string;
}

export interface ReportVerificationRow {
  key: string;
  name: string;
  symbol: string;
  computedValue: string;
  unit: string;
  applicable: boolean;
  refId: string;
  verification: VerificationTag;
}

export interface ReportMitigationOption {
  typeLabel: string;
  description: string;
  summaryMetrics: string;
  isSafeForWeight: boolean;
}

export interface ReportWarningsData {
  fatalErrors: string[];
  warnings: string[];
  reasons: string[];
  mitigations: ReportMitigationOption[];
}
