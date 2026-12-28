import { describe, it, expect } from "vitest";
import {
  calculateEarthmat,
  getEarthmatPreset,
  type EarthmatInput,
} from "../src/lib/earthmatEngine";

describe("P1 Controls: Joint-Type Tm Caps, Unverified Tagging, Cp, Dm_override_m, and Value Engineering", () => {
  it("caps effectiveTm_C and tags UNVERIFIED_CANDIDATE when recalled jointType limits are selected", () => {
    const base = getEarthmatPreset("132kv_substation", "physics");
    const defaultRes = calculateEarthmat(base);
    expect(defaultRes.step2.effectiveTm_C).toBe(1510);
    expect(defaultRes.worstCaseVerification).toBe("VERIFIED");

    const boltedRes = calculateEarthmat({
      ...base,
      jointType: "bolted",
    });
    expect(boltedRes.step2.effectiveTm_C).toBe(250);
    expect(boltedRes.step2.A_req_mm2).toBeGreaterThan(defaultRes.step2.A_req_mm2);
    expect(boltedRes.worstCaseVerification).toBe("UNVERIFIED_CANDIDATE");

    const brazedRes = calculateEarthmat({
      ...base,
      jointType: "brazed",
    });
    expect(brazedRes.step2.effectiveTm_C).toBe(450);
    expect(brazedRes.step2.A_req_mm2).toBeGreaterThan(defaultRes.step2.A_req_mm2);
    expect(brazedRes.step2.A_req_mm2).toBeLessThan(boltedRes.step2.A_req_mm2);
    expect(brazedRes.worstCaseVerification).toBe("UNVERIFIED_CANDIDATE");

    // Zinc-coated steel (419°C) stays capped at 419°C even if exothermic (1083°C) is selected
    const giExothermic = calculateEarthmat({
      ...base,
      materialKey: "ZINC_COATED_STEEL",
      jointType: "exothermic",
    });
    expect(giExothermic.step2.effectiveTm_C).toBe(419);
    expect(giExothermic.worstCaseVerification).toBe("UNVERIFIED_CANDIDATE");

    const customRes = calculateEarthmat({
      ...base,
      jointType: "custom",
      customJointTm_C: 325,
    });
    expect(customRes.step2.effectiveTm_C).toBe(325);
    expect(customRes.worstCaseVerification).toBe("UNVERIFIED_CANDIDATE");
  });

  it("scales IG, GPR, Em, and Es linearly with Cp and honors Dm_override_m", () => {
    const base: EarthmatInput = getEarthmatPreset("220kv_substation", "physics");
    const r1 = calculateEarthmat({ ...base, Cp: 1.0 });
    const r125 = calculateEarthmat({ ...base, Cp: 1.25 });

    expect(r125.step6.IG).toBeCloseTo(r1.step6.IG * 1.25, 4);
    expect(r125.step7.GPR).toBeCloseTo(r1.step7.GPR * 1.25, 4);
    expect(r125.step8.Em).toBeCloseTo(r1.step8.Em * 1.25, 4);
    expect(r125.step8.Es).toBeCloseTo(r1.step8.Es * 1.25, 4);

    const rDm = calculateEarthmat({ ...base, Dm_override_m: 180 });
    expect(rDm.step4.Dm).toBe(180);
    expect(rDm.step8.nd).toBeGreaterThan(1.0);
    expect(rDm.step8.n).toBeGreaterThan(r1.step8.n);
  });
});
