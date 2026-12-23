import type { EarthmatInput } from "./earthmatEngine";
import type { FaultResults } from "./faultSolver";

export interface EarthmatFaultLinkSnapshot {
  linked: boolean;
  /** Symmetrical Single-Line-to-Ground fault current 3I_0 in kA (faultResults.iLineToGround). */
  i3I0_kA: number;
  /** SLG loop X/R ratio ((2*X1 + X0)/3) / max((2*R1 + R0)/3, 0.0001). */
  xr_slg: number;
  /** Source voltage level (kV) from the Fault Analysis run. */
  voltageKv: number;
  sourceLabel: string;
}

export interface EarthmatFaultLinkValues {
  i3I0_kA: number;
  xr_slg: number;
  voltageKv: number;
}

export type EarthmatFaultLinkStatusKind = "UNLINKED" | "LINKED" | "STALE";

export interface EarthmatFaultLinkStatus {
  status: EarthmatFaultLinkStatusKind;
  isLinked: boolean;
  isStale: boolean;
  latestValues: EarthmatFaultLinkValues | null;
  voltageMismatchNote?: string;
  staleMessage?: string;
}

/**
 * Extracts SLG fault current 3I_0 (kA) and SLG loop X/R ratio from Fault Analysis (IEC 60909).
 * Uses SLG loop impedance (2*Z1 + Z0)/3 rather than positive-sequence 3-phase X1/R1.
 */
export function extractEarthmatFaultLinkValues(
  faultResults: FaultResults,
  voltageKvOverride?: number
): EarthmatFaultLinkValues {
  const voltageKv = voltageKvOverride ?? faultResults.trace.voltageKv;
  const i3I0_kA = Math.max(0, Number(faultResults.iLineToGround.toFixed(4)));

  const rLGTotal = 2 * faultResults.zTotalPositive.r + faultResults.zTotalZero.r;
  const xLGTotal = 2 * faultResults.zTotalPositive.x + faultResults.zTotalZero.x;
  const rEq = Math.max(rLGTotal / 3, 0.0001);
  const xEq = xLGTotal / 3;
  const xr_slg = Math.max(0, Number((xEq / rEq).toFixed(4)));

  return {
    i3I0_kA,
    xr_slg,
    voltageKv,
  };
}

/**
 * Links ONLY I_3I0 (kA) and SLG loop X_over_R from Fault Analysis into EarthmatInput.
 * Strictly preserves Sf, Isc, and IF as manual inputs — never auto-fills Sf.
 */
export function linkEarthmatFromFault(
  earthmatInputs: EarthmatInput,
  faultResults: FaultResults,
  voltageKvOverride?: number
): { nextInputs: EarthmatInput; linkSnapshot: EarthmatFaultLinkSnapshot } {
  const vals = extractEarthmatFaultLinkValues(faultResults, voltageKvOverride);

  const nextInputs: EarthmatInput = {
    ...earthmatInputs,
    I_3I0: vals.i3I0_kA,
    X_over_R: vals.xr_slg,
    baseFaultCurrent_A: undefined,
    ...(earthmatInputs.faultSource?.applyCalculatedToGrid
      ? {
          faultSource: {
            ...earthmatInputs.faultSource,
            applyCalculatedToGrid: false,
          },
        }
      : {}),
  };

  return {
    nextInputs,
    linkSnapshot: {
      linked: true,
      i3I0_kA: vals.i3I0_kA,
      xr_slg: vals.xr_slg,
      voltageKv: vals.voltageKv,
      sourceLabel: "Fault Analysis",
    },
  };
}

/**
 * Unlinks Fault Analysis from Earthmat while retaining current I_3I0 and X_over_R numbers
 * so manual editing resumes seamlessly from the previously synced baseline.
 */
export function unlinkEarthmatFromFault(earthmatInputs: EarthmatInput): {
  nextInputs: EarthmatInput;
  linkSnapshot: null;
} {
  return {
    nextInputs: { ...earthmatInputs },
    linkSnapshot: null,
  };
}

/**
 * Evaluates live Link / Stale status between upstream FaultResults and Earthmat inputs.
 */
export function evaluateEarthmatFaultLinkStatus(params: {
  link: EarthmatFaultLinkSnapshot | null | undefined;
  faultResults: FaultResults | null;
  faultVoltageKv?: number;
  earthmatInputs: EarthmatInput;
}): EarthmatFaultLinkStatus {
  const { link, faultResults, faultVoltageKv, earthmatInputs } = params;
  const latestValues = faultResults
    ? extractEarthmatFaultLinkValues(faultResults, faultVoltageKv)
    : null;

  if (!link || !link.linked) {
    return {
      status: "UNLINKED",
      isLinked: false,
      isStale: false,
      latestValues,
    };
  }

  const refKv = latestValues?.voltageKv ?? link.voltageKv;
  const voltageMismatchNote =
    Math.abs(refKv - earthmatInputs.Vs) > 0.1
      ? `Bus voltage mismatch note: Fault Analysis ran at ${refKv} kV while Earthmat Vs is ${earthmatInputs.Vs} kV.`
      : undefined;

  if (!latestValues) {
    return {
      status: "STALE",
      isLinked: true,
      isStale: true,
      latestValues: null,
      voltageMismatchNote,
      staleMessage:
        "Upstream Fault Analysis results are unavailable. Re-run Fault Analysis or unlink to edit 3I0 and X/R manually.",
    };
  }

  const current3I0 = earthmatInputs.I_3I0 ?? earthmatInputs.IF;
  const currentXR = earthmatInputs.X_over_R ?? 15;
  const upstreamChanged =
    Math.abs(latestValues.i3I0_kA - link.i3I0_kA) > 0.001 ||
    Math.abs(latestValues.xr_slg - link.xr_slg) > 0.01;
  const localOutOfSync =
    Math.abs(current3I0 - latestValues.i3I0_kA) > 0.001 ||
    Math.abs(currentXR - latestValues.xr_slg) > 0.01 ||
    Boolean(earthmatInputs.faultSource?.applyCalculatedToGrid);

  if (upstreamChanged || localOutOfSync) {
    return {
      status: "STALE",
      isLinked: true,
      isStale: true,
      latestValues,
      voltageMismatchNote,
      staleMessage: `Fault Analysis SLG values changed since last sync (synced 3I0 = ${link.i3I0_kA.toFixed(3)} kA, X/R = ${link.xr_slg.toFixed(2)} → latest 3I0 = ${latestValues.i3I0_kA.toFixed(3)} kA, X/R = ${latestValues.xr_slg.toFixed(2)}). Re-sync to update Earthmat.`,
    };
  }

  return {
    status: "LINKED",
    isLinked: true,
    isStale: false,
    latestValues,
    voltageMismatchNote,
  };
}
