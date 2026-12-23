import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import ExcelJS from "exceljs";
import {
  calculateEarthmat,
  getEarthmatPreset,
  type EarthmatInput,
} from "../src/lib/earthmatEngine";
import { generateEarthmatExcelBuffer } from "../src/lib/export/earthmatExcelExport";

function findLibreOfficeBinary(): string {
  const candidates = [
    process.env.LIBREOFFICE_BIN,
    "soffice",
    "libreoffice",
    "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
    "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
  ].filter(Boolean) as string[];

  for (const bin of candidates) {
    try {
      execFileSync(bin, ["--version"], { stdio: "pipe", timeout: 10000 });
      return bin;
    } catch {
      // Try next candidate
    }
  }

  throw new Error(
    "LibreOffice (soffice) executable not found. Install LibreOffice or set LIBREOFFICE_BIN to run test:excel-recalc."
  );
}

describe("Optional LibreOffice Headless Recalculation Parity Audit", () => {
  it("recalculates every formula across presets in LibreOffice Calc with zero divergence vs EarthmatResult", async () => {
    const sofficeBin = findLibreOfficeBinary();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "gridintel-xlsx-recalc-"));

    try {
      const cases: Array<{ label: string; input: EarthmatInput }> = [
        { label: "33kv_physics", input: getEarthmatPreset("33kv_substation", "physics") },
        { label: "132kv_physics", input: getEarthmatPreset("132kv_substation", "physics") },
        { label: "220kv_physics", input: getEarthmatPreset("220kv_substation", "physics") },
        { label: "400kv_physics", input: getEarthmatPreset("400kv_substation", "physics") },
        { label: "excel50_repro", input: getEarthmatPreset("ieee80_excel_50kg", "reproduction") },
        { label: "excel70_physics", input: getEarthmatPreset("ieee80_excel_70kg", "physics") },
        {
          label: "dlg_active_lv",
          input: {
            ...getEarthmatPreset("132kv_substation", "physics"),
            faultSource: {
              faultMode: "sequence_llg",
              lineToLineVoltage_V: 132000,
              Rf_ohm: 0.5,
              R1_ohm: 1.5,
              R2_ohm: 1.5,
              R0_ohm: 4.5,
              X1_ohm: 8.0,
              X2_ohm: 8.0,
              X0_ohm: 24.0,
              enableLvSideTransfer: true,
              hvSideVoltage_V: 132000,
              lvSideVoltage_V: 33000,
              RT_ohm: 0.05,
              XT_ohm: 1.2,
              applyCalculatedToGrid: true,
            },
          },
        },
      ];

      for (const c of cases) {
        const res = calculateEarthmat(c.input);
        const bytes = await generateEarthmatExcelBuffer(res, { projectName: c.label });
        const inPath = path.join(tmpDir, `${c.label}.xlsx`);
        const outDir = path.join(tmpDir, `recalc_${c.label}`);
        fs.mkdirSync(outDir, { recursive: true });
        fs.writeFileSync(inPath, bytes);

        execFileSync(
          sofficeBin,
          ["--headless", "--convert-to", "xlsx", "--outdir", outDir, inPath],
          { stdio: "pipe", timeout: 30000 }
        );

        const outPath = path.join(outDir, `${c.label}.xlsx`);
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.readFile(outPath);
        const main = wb.getWorksheet("Inputs & Calculations")!;

        main.eachRow((row, rowNum) => {
          if (rowNum <= 6) return;
          const cellD = row.getCell(4).value;
          const gCell = row.getCell(7);
          const cellG = gCell.value;
          if (cellD && typeof cellD === "object" && "formula" in cellD && cellG && typeof cellG === "object" && "formula" in cellG) {
            const diffResult = gCell.result;
            expect(
              Number(diffResult),
              `Case ${c.label} row ${rowNum} (${String(row.getCell(2).value)}) diverged: diff=${String(diffResult)}`
            ).toBeLessThan(1e-5);
          }
        });
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
