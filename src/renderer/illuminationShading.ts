/*
 * Libration
 * Copyright (C) 2026 Ken McDonald
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 */

import {
  ASTRONOMICAL_TWILIGHT_HORIZON_OFFSET_DEG,
  CIVIL_TWILIGHT_HORIZON_OFFSET_DEG,
  NAUTICAL_TWILIGHT_HORIZON_OFFSET_DEG,
  solarAltitudeDegFromSurfaceSunDotProduct,
} from "../core/solarTwilight";
import {
  moonIncidenceStrength,
  moonlightNightEligibilityFromSolarAltitude,
  moonPhaseStrengthFromIlluminatedFraction,
} from "../core/lunarIllumination";
import {
  emissiveNightLightsGain,
  emissiveSolarVisibilityGate01,
  type EmissiveNightLightsPresentationMode,
} from "../core/emissiveNightLightsPolicy";
import { computeCloudSolarAttenuation01 } from "../core/cloudParticipationPolicy";
import type { CloudParticipationPresentationMode } from "../core/cloudParticipationPolicy";
import { getMoonlightPolicy, type MoonlightPolicy } from "../core/moonlightPolicy";
import {
  getActiveNightVeilTransferId,
  illuminationNightVeil01FromSolarAltitudeDeg,
  nightVeil01ForTransfer,
  type NightVeilTransferId,
  ILLUMINATION_DAYLIGHT_CLEAR_ALTITUDE_DEG,
  ILLUMINATION_DEEP_NIGHT_SETTLE_ALTITUDE_DEG,
} from "../core/nightVeilFromSolarAltitude";

/**
 * Solar illumination sampling for the canvas equirectangular pass.
 * Inputs are the geometric dot product (surface normal · subsolar direction) and layer opacity.
 * Tuning lives here; layers only supply subsolar lat/lon. Twilight bands (civil, nautical,
 * astronomical) are expressed via solar altitude from that dot, ahead of the raster blit.
 */

/** Max night-side overlay opacity (straight alpha). */
export const NIGHT_DARKEN = 0.62;

/** Altitude where the day-side shading veil should be fully clear (shared with `nightVeilFromSolarAltitude`). */
export const DAYLIGHT_CLEAR_ALTITUDE_DEG = ILLUMINATION_DAYLIGHT_CLEAR_ALTITUDE_DEG;

/** Altitude where deep-night treatment reaches its settled black/dark state. */
export const DEEP_NIGHT_SETTLE_ALTITUDE_DEG = ILLUMINATION_DEEP_NIGHT_SETTLE_ALTITUDE_DEG;

export { illuminationNightVeil01FromSolarAltitudeDeg };

/**
 * Per-band tint anchors for attenuation color (kept deliberately low-luminance).
 * Tuned for smoother Gaussian blending between bands and a slightly cooler terminator read.
 */
const C_DAY_GLOW = { r: 22, g: 28, b: 42 } as const;
/** Terminator anchor; slightly cooler / deeper blue for a calmer horizon read. */
const C_HORIZON = { r: 27, g: 35, b: 53 } as const;
const C_CIVIL_END = { r: 19, g: 27, b: 47 } as const;
const C_NAUT = { r: 12, g: 20, b: 36 } as const;
const C_ASTRO = { r: 6, g: 10, b: 24 } as const;
const C_NIGHT = { r: 0, g: 0, b: 0 } as const;

/**
 * Standard twilight thresholds remain semantic reference anchors for the continuous field.
 */
const TWILIGHT_REFERENCE_ALTITUDES_DEG = {
  dayClear: DAYLIGHT_CLEAR_ALTITUDE_DEG,
  horizon: 0,
  civil: -CIVIL_TWILIGHT_HORIZON_OFFSET_DEG,
  nautical: -NAUTICAL_TWILIGHT_HORIZON_OFFSET_DEG,
  astronomical: -ASTRONOMICAL_TWILIGHT_HORIZON_OFFSET_DEG,
  deepNight: DEEP_NIGHT_SETTLE_ALTITUDE_DEG,
} as const;

/** Maximum tint modulation contribution; this is not additional emitted alpha. */
export const TWILIGHT_ATMOSPHERIC_ALPHA_MAX = 0.172;
/**
 * Wider sigma smooths band coupling (anchors remain semantic, not hard edges).
 * Third narrow pass (Slice 2 queue **C**): slightly wider coupling after chromatic scientific
 * substrates shipped—reduces residual civil/nautical banding without new SceneConfig surface.
 */
const TWILIGHT_COLOR_SIGMA_DEG = 4.5;
/**
 * Upper edge for the day-side tint envelope (only applies where `altitudeDeg < dayClear`).
 * Using a value slightly above {@link TWILIGHT_REFERENCE_ALTITUDES_DEG.dayClear} makes the
 * fade gentler as altitude approaches +4° from below without changing the shared daylight-clear cutoff.
 * Third pass extends the envelope (+1.28 → +1.38) for a softer approach to the +4° cutoff.
 */
const TWILIGHT_DAY_SIDE_TINT_CLEAR_DEG =
  TWILIGHT_REFERENCE_ALTITUDES_DEG.dayClear + 1.38;

/** Near-terminator tint (legacy name; civil band start). */
export const TWILIGHT_R = C_HORIZON.r;
export const TWILIGHT_G = C_HORIZON.g;
export const TWILIGHT_B = C_HORIZON.b;

/** Illustrative-mode tuning (legacy product baseline); prefer {@link getMoonlightPolicy}. */
const ILLUSTRATIVE_MOONLIGHT = getMoonlightPolicy("illustrative");

/**
 * Straight-alpha transmittance relief on the night darken mask (secondary to cool RGB fill).
 * Matches {@link getMoonlightPolicy} `"illustrative"`.
 */
export const MOONLIGHT_SECONDARY_TRANSMITTANCE_LIFT_MAX =
  ILLUSTRATIVE_MOONLIGHT.secondaryTransmittanceLiftMax;

/**
 * Bounded additive cool moonlight in overlay RGB (0–1 scale on visibility).
 * Matches illustrative policy; gated upstream by phase, night, and incidence.
 */
export const MOONLIGHT_SECONDARY_COOL_INTENSITY = ILLUSTRATIVE_MOONLIGHT.secondaryCoolIntensity;

/** Cool lunar tint direction (illustrative policy). */
export const MOONLIGHT_COOL_TINT_R = ILLUSTRATIVE_MOONLIGHT.coolTintR;
export const MOONLIGHT_COOL_TINT_G = ILLUSTRATIVE_MOONLIGHT.coolTintG;
export const MOONLIGHT_COOL_TINT_B = ILLUSTRATIVE_MOONLIGHT.coolTintB;

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function gaussianWeight(value: number, center: number, sigma: number): number {
  const d = (value - center) / sigma;
  return Math.exp(-0.5 * d * d);
}

const TWILIGHT_COLOR_ANCHORS = [
  { altitudeDeg: TWILIGHT_REFERENCE_ALTITUDES_DEG.dayClear, color: C_DAY_GLOW },
  { altitudeDeg: TWILIGHT_REFERENCE_ALTITUDES_DEG.horizon, color: C_HORIZON },
  { altitudeDeg: TWILIGHT_REFERENCE_ALTITUDES_DEG.civil, color: C_CIVIL_END },
  { altitudeDeg: TWILIGHT_REFERENCE_ALTITUDES_DEG.nautical, color: C_NAUT },
  { altitudeDeg: TWILIGHT_REFERENCE_ALTITUDES_DEG.astronomical, color: C_ASTRO },
  { altitudeDeg: TWILIGHT_REFERENCE_ALTITUDES_DEG.deepNight, color: C_NIGHT },
] as const;

/**
 * Continuous overlay RGB field (0–255) driven directly by solar altitude.
 * Twilight thresholds are anchor points, not rendered boundaries.
 */
function twilightOverlayRgb(altitudeDeg: number): { r: number; g: number; b: number } {
  let weightSum = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (const anchor of TWILIGHT_COLOR_ANCHORS) {
    const w = gaussianWeight(altitudeDeg, anchor.altitudeDeg, TWILIGHT_COLOR_SIGMA_DEG);
    weightSum += w;
    r += anchor.color.r * w;
    g += anchor.color.g * w;
    b += anchor.color.b * w;
  }
  return { r: r / weightSum, g: g / weightSum, b: b / weightSum };
}

function atmosphericTintStrength(altitudeDeg: number): number {
  if (
    altitudeDeg >= TWILIGHT_REFERENCE_ALTITUDES_DEG.dayClear ||
    altitudeDeg <= TWILIGHT_REFERENCE_ALTITUDES_DEG.deepNight
  ) {
    return 0;
  }

  const horizonEnvelope =
    1 -
    smootherstep(
      0,
      Math.abs(TWILIGHT_REFERENCE_ALTITUDES_DEG.deepNight),
      Math.abs(altitudeDeg),
    );
  const dayFadeIn =
    altitudeDeg > 0
      ? 1 - smootherstep(0, TWILIGHT_DAY_SIDE_TINT_CLEAR_DEG, altitudeDeg)
      : 1;
  const deepNightFadeIn =
    altitudeDeg < TWILIGHT_REFERENCE_ALTITUDES_DEG.astronomical
      ? 1 -
        smootherstep(
          TWILIGHT_REFERENCE_ALTITUDES_DEG.astronomical,
          TWILIGHT_REFERENCE_ALTITUDES_DEG.deepNight,
          altitudeDeg,
        )
      : 1;
  return TWILIGHT_ATMOSPHERIC_ALPHA_MAX * horizonEnvelope * dayFadeIn * deepNightFadeIn;
}

export interface IlluminationRgba8 {
  r: number;
  g: number;
  b: number;
  /** Straight alpha, 0–255. */
  a: number;
}

export interface MoonlightSamplingInputs {
  lunarDot: number;
  lunarIlluminatedFraction: number;
  /** 0–1 scalar on ordinary moonlight; omitted means 1. Does not change phase. */
  moonlightTransmission01?: number;
}

/** Per-texel emissive composition input resolved upstream of {@link sampleIlluminationRgba8}. */
export interface EmissiveIlluminationInputs {
  /** Linear 0..1 radiance sample (e.g. from {@link sampleEquirectEmissiveRadianceLinear01}). */
  radianceLinear01: number;
  emissiveMode: EmissiveNightLightsPresentationMode;
  /** Scene `presentation.intensity`; defaults to 1 when omitted. */
  presentationIntensity?: number;
}

/** Per-texel Model A cloud participation input resolved upstream of {@link sampleIlluminationRgba8}. */
export interface CloudIlluminationInputs {
  /** Prepared cloud opacity 0..1 at this lon/lat. */
  opacity01: number;
  cloudMode: CloudParticipationPresentationMode;
  /** Scene `presentation.intensity`; defaults to 1 when omitted. */
  presentationIntensity?: number;
}

/**
 * Max additive RGB boost per channel at contribution 1 (bounded city-glow read).
 * Tuned for NASA Black Marble 2016 1° grayscale onboarded asset (low global mean, high urban tail).
 */
const EMISSIVE_ADDITIVE_SCALE = 150;
const EMISSIVE_WARM_G = 0.9;
const EMISSIVE_WARM_B = 0.62;

/** Max day-side soft cloud veil alpha contribution (straight alpha, before layer opacity). */
const CLOUD_DAY_VEIL_ALPHA_MAX = 0.28;
/** Extra night-side darken boost from thick clouds (multiplies into darkness alpha). */
const CLOUD_NIGHT_DARKEN_BOOST_MAX = 0.22;
/** Soft cool-gray cloud veil RGB (non-emissive attenuation tint). */
const CLOUD_VEIL_RGB = { r: 48, g: 54, b: 68 } as const;

/**
 * Compose eclipse daylight transmission into an ordinary illumination overlay.
 *
 * `ordinaryOverlayAlpha01` is night-overlay opacity (straight alpha), not a
 * daylight fraction. `nightVeil01` is {@link illuminationNightVeil01FromSolarAltitudeDeg}
 * (0 = full day, 1 = deep night). Eclipse transmission multiplies remaining
 * daylight (`1 − nightVeil`) only; night-side map visibility is unchanged.
 */
export function overlayAlphaWithEclipseDaylightTransmission(
  ordinaryOverlayAlpha01: number,
  nightVeil01: number,
  daylightTransmission01: number,
): number {
  const dayClear01 = 1 - Math.max(0, Math.min(1, nightVeil01));
  const t = Math.max(0, Math.min(1, daylightTransmission01));
  const eclipseDaylightFactor = 1 - dayClear01 * (1 - t);
  return 1 - (1 - ordinaryOverlayAlpha01) * eclipseDaylightFactor;
}

/** Everything about the illumination that is the same for every texel of a frame. */
export interface IlluminationFrameInputs {
  layerOpacity: number;
  /** Omitted: no moonlight. */
  moon?: Omit<MoonlightSamplingInputs, "lunarDot">;
  moonlightPolicy: MoonlightPolicy;
  emissiveMode: EmissiveNightLightsPresentationMode;
  emissivePresentationIntensity?: number;
  cloudMode: CloudParticipationPresentationMode;
  cloudPresentationIntensity?: number;
}

/**
 * Writes one texel as four rounded 0–255 channels, straight alpha, at `out[offset]`.
 * `daylightTransmission01` multiplies remaining daylight (1 = unchanged). It is a
 * visual illumination scalar, not a named astronomy concept. It does not further
 * darken ordinary night: composition uses {@link overlayAlphaWithEclipseDaylightTransmission}.
 */
export type IlluminationTexelWriter = (
  solarDot: number,
  lunarDot: number,
  emissiveRadiance01: number,
  cloudOpacity01: number,
  daylightTransmission01: number,
  out: Uint8ClampedArray | Float64Array,
  offset: number,
) => void;

const DEEP_NIGHT_DOT = Math.sin((DEEP_NIGHT_SETTLE_ALTITUDE_DEG * Math.PI) / 180);
const FULL_DAY_DOT = Math.sin((DAYLIGHT_CLEAR_ALTITUDE_DEG * Math.PI) / 180);

/** Steps across twilight: under 0.003° each, so interpolation is far finer than one 8-bit level. */
const TWILIGHT_TABLE_STEPS = 8192;
const TWILIGHT_TABLE_SCALE = TWILIGHT_TABLE_STEPS / (FULL_DAY_DOT - DEEP_NIGHT_DOT);
/** Columns: night veil, tint r, g, b, moonlight eligibility, emissive gate. */
const TWILIGHT_TABLE_COLUMNS = 6;

const twilightTables = new Map<NightVeilTransferId, Float64Array>();

/**
 * Everything that depends only on solar altitude, tabulated by the solar dot product between deep
 * night and full day. Outside that range each column is constant.
 */
function twilightTable(transferId: NightVeilTransferId): Float64Array {
  const kept = twilightTables.get(transferId);
  if (kept) {
    return kept;
  }
  const table = new Float64Array((TWILIGHT_TABLE_STEPS + 1) * TWILIGHT_TABLE_COLUMNS);
  for (let i = 0; i <= TWILIGHT_TABLE_STEPS; i++) {
    const altDeg = Math.max(
      DEEP_NIGHT_SETTLE_ALTITUDE_DEG,
      Math.min(
        DAYLIGHT_CLEAR_ALTITUDE_DEG,
        solarAltitudeDegFromSurfaceSunDotProduct(DEEP_NIGHT_DOT + i / TWILIGHT_TABLE_SCALE),
      ),
    );
    const tint = twilightOverlayRgb(altDeg);
    const tintStrength = atmosphericTintStrength(altDeg);
    table.set(
      [
        nightVeil01ForTransfer(transferId, altDeg),
        tint.r * tintStrength,
        tint.g * tintStrength,
        tint.b * tintStrength,
        moonlightNightEligibilityFromSolarAltitude(altDeg),
        emissiveSolarVisibilityGate01(altDeg),
      ],
      i * TWILIGHT_TABLE_COLUMNS,
    );
  }
  twilightTables.set(transferId, table);
  return table;
}

const MOON_INCIDENCE_TABLE_STEPS = 8192;
const moonIncidenceTables = new WeakMap<MoonlightPolicy, Float64Array>();

/** {@link moonIncidenceStrength} by the lunar dot product, 0 to 1. */
function moonIncidenceTable(policy: MoonlightPolicy): Float64Array {
  const kept = moonIncidenceTables.get(policy);
  if (kept) {
    return kept;
  }
  // One spare entry, so interpolating at exactly 1 reads inside the table.
  const table = new Float64Array(MOON_INCIDENCE_TABLE_STEPS + 2);
  for (let i = 0; i < table.length; i++) {
    table[i] = moonIncidenceStrength(i / MOON_INCIDENCE_TABLE_STEPS, policy);
  }
  moonIncidenceTables.set(policy, table);
  return table;
}

/**
 * Resolves a frame's constants once and returns the per-texel function. The raster calls it about
 * half a million times a frame, so it must not allocate and should skip work that cannot show.
 */
export function createIlluminationTexelWriter(frame: IlluminationFrameInputs): IlluminationTexelWriter {
  const { layerOpacity: op, moon, moonlightPolicy, cloudMode } = frame;
  const { coolTintR, coolTintG, coolTintB, secondaryCoolIntensity, secondaryTransmittanceLiftMax } =
    moonlightPolicy;
  const twilight = twilightTable(getActiveNightVeilTransferId());
  const moonIncidence = moonIncidenceTable(moonlightPolicy);
  const moonTransmission =
    moon && Number.isFinite(moon.moonlightTransmission01)
      ? Math.max(0, Math.min(1, moon.moonlightTransmission01 as number))
      : 1;
  const moonStrength =
    moon && moonlightPolicy.contributesMoonlight
      ? moonPhaseStrengthFromIlluminatedFraction(moon.lunarIlluminatedFraction) * moonTransmission
      : 0;
  const emissiveGain = emissiveNightLightsGain(
    frame.emissiveMode,
    moonlightPolicy.mode,
    frame.emissivePresentationIntensity,
  );

  return (
    solarDot,
    lunarDot,
    emissiveRadiance01,
    cloudOpacity01,
    daylightTransmission01,
    out,
    offset,
  ) => {
    const cloudAttenuation =
      cloudMode !== "off" && cloudOpacity01 > 0
        ? computeCloudSolarAttenuation01({
            opacity01: cloudOpacity01,
            mode: cloudMode,
            presentationIntensity: frame.cloudPresentationIntensity,
          })
        : 0;

    let nightStrength = 0;
    let r = 0;
    let g = 0;
    let b = 0;
    let moonEligibility = 0;
    let emissiveGate = 0;
    if (solarDot >= FULL_DAY_DOT) {
      if (cloudAttenuation === 0 && daylightTransmission01 === 1) {
        out[offset] = 0;
        out[offset + 1] = 0;
        out[offset + 2] = 0;
        out[offset + 3] = 0;
        return;
      }
    } else if (solarDot < DEEP_NIGHT_DOT) {
      nightStrength = 1;
      moonEligibility = 1;
      emissiveGate = 1;
    } else {
      const position = (solarDot - DEEP_NIGHT_DOT) * TWILIGHT_TABLE_SCALE;
      const step = Math.min(TWILIGHT_TABLE_STEPS - 1, Math.floor(position));
      const t = position - step;
      const p = step * TWILIGHT_TABLE_COLUMNS;
      const q = p + TWILIGHT_TABLE_COLUMNS;
      nightStrength = twilight[p]! + (twilight[q]! - twilight[p]!) * t;
      r = twilight[p + 1]! + (twilight[q + 1]! - twilight[p + 1]!) * t;
      g = twilight[p + 2]! + (twilight[q + 2]! - twilight[p + 2]!) * t;
      b = twilight[p + 3]! + (twilight[q + 3]! - twilight[p + 3]!) * t;
      moonEligibility = twilight[p + 4]! + (twilight[q + 4]! - twilight[p + 4]!) * t;
      emissiveGate = twilight[p + 5]! + (twilight[q + 5]! - twilight[p + 5]!) * t;
    }

    let moonlightVisibility = 0;
    if (moonStrength > 0 && moonEligibility > 0 && lunarDot > 0) {
      const position = Math.min(1, lunarDot) * MOON_INCIDENCE_TABLE_STEPS;
      const step = Math.floor(position);
      const incidence =
        moonIncidence[step]! + (moonIncidence[step + 1]! - moonIncidence[step]!) * (position - step);
      moonlightVisibility =
        moonStrength * incidence * moonEligibility * smoothstep(0.45, 0.95, nightStrength);
    }

    const cloudNightBoost = cloudAttenuation * nightStrength * CLOUD_NIGHT_DARKEN_BOOST_MAX;
    const darknessAlpha = Math.min(1, (nightStrength * NIGHT_DARKEN + cloudNightBoost) * op);
    // Day-side soft cloud veil (Model A): reduce solar transmittance under thick clouds.
    const cloudDayVeil = cloudAttenuation * (1 - nightStrength) * CLOUD_DAY_VEIL_ALPHA_MAX * op;
    let a = Math.min(
      1,
      darknessAlpha * (1 - moonlightVisibility * secondaryTransmittanceLiftMax) + cloudDayVeil,
    );
    if (daylightTransmission01 < 1) {
      a = overlayAlphaWithEclipseDaylightTransmission(a, nightStrength, daylightTransmission01);
    }
    if (a <= 0) {
      out[offset] = 0;
      out[offset + 1] = 0;
      out[offset + 2] = 0;
      out[offset + 3] = 0;
      return;
    }

    const moonCool = moonlightVisibility * secondaryCoolIntensity;
    r += coolTintR * moonCool;
    g += coolTintG * moonCool;
    b += coolTintB * moonCool;
    if (cloudDayVeil > 0.001) {
      const cloudMix = Math.min(1, cloudDayVeil / Math.max(a, 1e-6));
      r = Math.round(r + (CLOUD_VEIL_RGB.r - r) * cloudMix);
      g = Math.round(g + (CLOUD_VEIL_RGB.g - g) * cloudMix);
      b = Math.round(b + (CLOUD_VEIL_RGB.b - b) * cloudMix);
    }
    if (emissiveRadiance01 > 0) {
      const s =
        EMISSIVE_ADDITIVE_SCALE *
        Math.min(1, Math.min(1, emissiveRadiance01) * emissiveGate * emissiveGain);
      r += s;
      g += s * EMISSIVE_WARM_G;
      b += s * EMISSIVE_WARM_B;
    }

    out[offset] = Math.round(Math.min(255, r));
    out[offset + 1] = Math.round(Math.min(255, g));
    out[offset + 2] = Math.round(Math.min(255, b));
    out[offset + 3] = Math.round(a * 255);
  };
}

/**
 * RGBA for a single texel. The raster builder uses {@link createIlluminationTexelWriter} directly;
 * this is the same function for callers that want one sample.
 */
export function sampleIlluminationRgba8(
  dot: number,
  layerOpacity: number,
  moonlight?: MoonlightSamplingInputs,
  moonlightPolicy: MoonlightPolicy = ILLUSTRATIVE_MOONLIGHT,
  emissive?: EmissiveIlluminationInputs,
  cloud?: CloudIlluminationInputs,
  daylightTransmission01?: number,
): IlluminationRgba8 {
  const out = new Float64Array(4);
  createIlluminationTexelWriter({
    layerOpacity,
    moon: moonlight,
    moonlightPolicy,
    emissiveMode: emissive?.emissiveMode ?? "off",
    emissivePresentationIntensity: emissive?.presentationIntensity,
    cloudMode: cloud?.cloudMode ?? "off",
    cloudPresentationIntensity: cloud?.presentationIntensity,
  })(
    dot,
    moonlight?.lunarDot ?? 0,
    emissive?.radianceLinear01 ?? 0,
    cloud?.opacity01 ?? 0,
    daylightTransmission01 ?? 1,
    out,
    0,
  );
  return { r: out[0]!, g: out[1]!, b: out[2]!, a: out[3]! };
}
