import { describe, it, expect } from "vitest";
import {
  calculateEarthmat,
  getEarthmatPreset,
} from "../src/lib/earthmatEngine";

describe("P2 Safety Guards: Non-throwing FATAL (n < 2) and IEEE 80 Empirical WARNING Guards", () => {
  it("triggers non-throwing FATAL guard (summaryStatus = INVALID, overallSafe = false) when raw n < 2", () => {
    const base = getEarthmatPreset("33kv_substation", "physics");
    // Tiny grid or single sparse mesh where Lc / Lp produces n < 2
    const invalidSparse = {
      ...base,
      L: 10,
      B: 10,
      D: 25, // round(10/25)+1 = 1 -> Lc = 20, Lp = 40, raw na = 1.0 < 2
      rho: 10, // very low rho so naive Em/Es would look low without FATAL guard
    };

    let result!: ReturnType<typeof calculateEarthmat>;
    expect(() => {
      result = calculateEarthmat(invalidSparse);
    }).not.toThrow();

    expect(Number.isFinite(result.step8.Ks)).toBe(true);
    expect(result.step8.Ks).toBeGreaterThanOrEqual(0);
    expect(result.verdict.hasFatalErrors).toBe(true);
    expect(result.verdict.overallSafe).toBe(false);
    expect(result.verdict.summaryStatus).toBe("INVALID");
    expect(result.verdict.fatalErrors.some((e) => e.includes("< 2"))).toBe(true);
    expect(result.verdict.validationIssues.some((v) => v.severity === "FATAL")).toBe(true);
  });

  it("triggers non-throwing FATAL guard on non-positive geometry/soil/time inputs without crashing", () => {
    const base = getEarthmatPreset("33kv_substation", "physics");
    const zeroDomain = { ...base, L: 0, B: -10, rho: 0 };
    const result = calculateEarthmat(zeroDomain);

    expect(Number.isFinite(result.step5.Rg)).toBe(true);
    expect(result.verdict.hasFatalErrors).toBe(true);
    expect(result.verdict.summaryStatus).toBe("INVALID");
    expect(result.verdict.overallSafe).toBe(false);
  });

  it("emits all 5 IEEE 80 empirical WARNING guards when limits are exceeded", () => {
    const base = getEarthmatPreset("220kv_substation", "physics");

    // 1. Burial depth h outside [0.25, 2.5] m
    const shallow = calculateEarthmat({ ...base, h: 0.15 });
    expect(shallow.verdict.hasFatalErrors).toBe(false);
    expect(shallow.verdict.warnings.some((w) => w.includes("0.25"))).toBe(true);
    expect(shallow.verdict.validationIssues.some((v) => v.severity === "WARNING" && v.field === "h")).toBe(true);

    const deep = calculateEarthmat({ ...base, h: 3.0 });
    expect(deep.verdict.warnings.some((w) => w.includes("2.5"))).toBe(true);

    // 2. rawN > 25
    const dense = calculateEarthmat({ ...base, L: 200, B: 200, D: 2.0 });
    expect(dense.step8.n).toBeGreaterThan(25);
    expect(dense.verdict.warnings.some((w) => w.includes("> 25"))).toBe(true);

    // 3. Thin gravel 0 < Hs < 0.08 m
    const thinRock = calculateEarthmat({ ...base, Hs: 0.04 });
    expect(thinRock.verdict.warnings.some((w) => w.includes("0.08"))).toBe(true);

    // 4. Rod crowding: average perimeter spacing Lp / Neb < Leb
    const crowdedRods = calculateEarthmat({
      ...base,
      L: 40,
      B: 20, // Lp = 120 m
      Neb: 60, // spacing = 2.0 m < Leb = 3.0 m
      Leb: 3.0,
    });
    expect(crowdedRods.verdict.warnings.some((w) => w.toLowerCase().includes("screening"))).toBe(true);

    // 5. GPR >= Etouch transferred-potential caution
    const highGpr = calculateEarthmat(base);
    expect(highGpr.step7.isGprBelowEtouch70).toBe(false);
    expect(highGpr.verdict.warnings.some((w) => w.toLowerCase().includes("transferred"))).toBe(true);

    // And when GPR < Etouch, transferred-potential caution must NOT trigger
    const lowGpr = calculateEarthmat({
      ...base,
      rho: 10,
      IF: 1.0,
      I_3I0: 1.0,
      Neb: 10,
      Leb: 3.0,
    });
    expect(lowGpr.step7.isGprBelowEtouch70).toBe(true);
    expect(lowGpr.verdict.warnings.some((w) => w.toLowerCase().includes("transferred"))).toBe(false);
  });
});
