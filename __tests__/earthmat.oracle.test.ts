import { describe, it, expect } from "vitest";
import { calculateEarthmat, type EarthmatInput } from "../src/lib/earthmatEngine";

/**
 * Independent analytical oracle written directly from IEEE 80 closed-form equations
 * (with zero shared helpers from earthmatEngine.ts) for the 70m x 70m, D = 7m,
 * rho = 400 Ω·m, rho_s = 2500 Ω·m, Hs = 0.102m, CCS 30% reference benchmark.
 */
function independentAnalyticalOracle(params: {
  IF_kA: number;
  IG_A: number;
  L_m: number;
  B_m: number;
  D_m: number;
  h_m: number;
  d_m: number;
  rho: number;
  rho_s: number;
  Hs_m: number;
  tc_s: number;
  ts_s: number;
  Ta_C: number;
  alpha_r: number;
  rho_r: number;
  Tm_C: number;
  TCAP: number;
  kcmilToMm2: number;
  withRods: boolean;
}) {
  const {
    IF_kA,
    IG_A,
    L_m,
    B_m,
    D_m,
    h_m,
    d_m,
    rho,
    rho_s,
    Hs_m,
    tc_s,
    ts_s,
    Ta_C,
    alpha_r,
    rho_r,
    Tm_C,
    TCAP,
    kcmilToMm2,
    withRods,
  } = params;

  const K0 = 1 / alpha_r - 20;
  const Akcmil =
    IF_kA *
    (197.4 /
      Math.sqrt(
        (TCAP / (tc_s * alpha_r * rho_r)) * Math.log((K0 + Tm_C) / (K0 + Ta_C))
      ));
  const A_req_mm2 = Akcmil * kcmilToMm2;

  const Cs = 1 - (0.09 * (1 - rho / rho_s)) / (2 * Hs_m + 0.09);
  const Etouch50 = (1000 + 1.5 * Cs * rho_s) * (0.116 / Math.sqrt(ts_s));
  const Etouch70 = (1000 + 1.5 * Cs * rho_s) * (0.157 / Math.sqrt(ts_s));
  const Estep50 = (1000 + 6.0 * Cs * rho_s) * (0.116 / Math.sqrt(ts_s));
  const Estep70 = (1000 + 6.0 * Cs * rho_s) * (0.157 / Math.sqrt(ts_s));

  const nA = Math.round(L_m / D_m) + 1;
  const nB = Math.round(B_m / D_m) + 1;
  const Lc = nA * B_m + nB * L_m;
  const Lp = 2 * (L_m + B_m);
  const A = L_m * B_m;

  const Rg =
    rho *
    (1 / Lc +
      (1 + 1 / (1 + h_m * Math.sqrt(20 / A))) / Math.sqrt(20 * A));

  const n = (2 * Lc) / Lp; // na for square/rectangular grid with nb=nc=nd=1
  const Ki = 0.644 + 0.148 * n;
  const Kh = Math.sqrt(1 + h_m);
  const Kii = withRods ? 1.0 : 1 / Math.pow(2 * n, 2 / n);

  const Km =
    (1 / (2 * Math.PI)) *
    (Math.log(
      (D_m * D_m) / (16 * h_m * d_m) +
        Math.pow(D_m + 2 * h_m, 2) / (8 * D_m * d_m) -
        h_m / (4 * d_m)
    ) +
      (Kii / Kh) * Math.log(8 / (Math.PI * (2 * n - 1))));

  const Ks =
    (1 / Math.PI) *
    (1 / (2 * h_m) + 1 / (D_m + h_m) + (1 / D_m) * (1 - Math.pow(0.5, n - 2)));

  const Em = (rho * Km * Ki * IG_A) / Lc;
  const Es = (rho * Ks * Ki * IG_A) / (0.75 * Lc);

  return {
    Akcmil,
    A_req_mm2,
    Cs,
    Etouch50,
    Etouch70,
    Estep50,
    Estep70,
    Rg,
    Ki,
    Kh,
    Kii,
    Km,
    Ks,
    Em,
    Es,
  };
}

describe("Independent Earthmat Oracle — 70m x 70m, D = 7m Reference Case", () => {
  it("matches exact independent analytical IEEE 80 physics values (Rg = 2.776 Ω, Em ≈ 1020.5 V, Es ≈ 609.7 V, 0.5067 factor)", () => {
    const input: EarthmatInput = {
      standardMode: "ieee80_2000",
      reproductionMode: false,
      bodyWeight: 70,
      Vs: 33.0,
      Isc: 25.76,
      IF: 6.814,
      I_3I0: 3.18,
      baseFaultCurrent_A: 3180,
      tc: 0.5,
      ts: 0.5,
      tf: 0.5,
      L: 70.0,
      B: 70.0,
      rho: 400.0,
      rho_s: 2500.0,
      Hs: 0.102,
      Ta: 40.0,
      frequency: 50,
      materialKey: "CCS_30",
      conductorShape: "flat",
      conductorWidth: 16.0,
      conductorThickness: 4.0,
      d_override: 0.009,
      h: 0.5,
      D: 7.0,
      Neb: 0,
      Leb: 0.0,
      Sf: 0.6,
      Df_override: 1.0,
      Cp: 1.0,
    };

    const oracle = independentAnalyticalOracle({
      IF_kA: 6.814,
      IG_A: 3180 * 0.6, // 1908 A
      L_m: 70,
      B_m: 70,
      D_m: 7,
      h_m: 0.5,
      d_m: 0.009,
      rho: 400,
      rho_s: 2500,
      Hs_m: 0.102,
      tc_s: 0.5,
      ts_s: 0.5,
      Ta_C: 40,
      alpha_r: 0.00378,
      rho_r: 5.86, // CCS 30%
      Tm_C: 1084,
      TCAP: 3.85,
      kcmilToMm2: 0.5067,
      withRods: false,
    });

    const result = calculateEarthmat(input);

    // Verify independent oracle baseline numbers themselves first
    expect(oracle.Rg).toBeCloseTo(2.776, 3);
    expect(oracle.Em).toBeCloseTo(1020.5, 1);
    expect(oracle.Es).toBeCloseTo(609.7, 1);

    // Engine must match the independent closed-form oracle to high precision
    expect(result.step2.Akcmil).toBeCloseTo(oracle.Akcmil, 6);
    expect(result.step2.A_req_mm2).toBeCloseTo(oracle.A_req_mm2, 6);
    expect(result.step2.A_req_mm2 / result.step2.Akcmil).toBeCloseTo(0.5067, 6);

    expect(result.step3.Cs).toBeCloseTo(oracle.Cs, 6);
    expect(result.step3.Etouch50).toBeCloseTo(oracle.Etouch50, 4);
    expect(result.step3.Etouch70).toBeCloseTo(oracle.Etouch70, 4);
    expect(result.step3.Estep50).toBeCloseTo(oracle.Estep50, 4);
    expect(result.step3.Estep70).toBeCloseTo(oracle.Estep70, 4);

    expect(result.step5.Rg).toBeCloseTo(oracle.Rg, 6);
    expect(result.step8.Kii).toBeCloseTo(oracle.Kii, 6);
    expect(result.step8.Km).toBeCloseTo(oracle.Km, 6);
    expect(result.step8.Ks).toBeCloseTo(oracle.Ks, 6);
    expect(result.step8.Em).toBeCloseTo(oracle.Em, 4);
    expect(result.step8.Es).toBeCloseTo(oracle.Es, 4);
    expect(result.verdict.summaryStatus).toBe("NOT_SAFE");
  });
});
