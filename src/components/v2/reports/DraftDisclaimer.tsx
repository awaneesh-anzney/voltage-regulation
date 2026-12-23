"use client";

export function DraftDisclaimerHeader({
  title = "DRAFT ENGINEERING CALCULATION REPORT — INTERNAL & CLIENT REVIEW",
  methodologyNote,
}: {
  title?: string;
  methodologyNote: string;
}) {
  return (
    <div className="calc-block border-2 border-red-700 bg-red-50 p-3 mb-5 text-black">
      <div className="text-[11px] font-bold uppercase tracking-wide text-red-800 mb-1">
        {title}
      </div>
      <p className="text-[10.5px] leading-snug text-red-950">
        {methodologyNote} All reference labels shown below are <strong>internal reference identifiers</strong>; verify final design inputs and project-specific joint/soil assumptions prior to construction release.
      </p>
    </div>
  );
}

export function DraftDisclaimerFooter({
  docNumber,
  revision,
}: {
  docNumber: string;
  revision: string;
}) {
  return (
    <div className="mt-8 pt-2 border-t border-gray-400 text-[9.5px] text-gray-700 flex items-center justify-between gap-4 calc-block">
      <span>
        DRAFT ENGINEERING CALCULATION SHEET — INTERNAL REFERENCE IDs ONLY (VERIFY PRIOR TO IFC RELEASE)
      </span>
      <span className="font-mono font-semibold shrink-0">
        {docNumber} · Rev {revision}
      </span>
    </div>
  );
}
