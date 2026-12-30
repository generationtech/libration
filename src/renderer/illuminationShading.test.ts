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

import { describe, expect, it } from "vitest";
import {
  DAYLIGHT_CLEAR_ALTITUDE_DEG,
  DEEP_NIGHT_SETTLE_ALTITUDE_DEG,
  MOONLIGHT_COOL_TINT_B,
  MOONLIGHT_SECONDARY_TRANSMITTANCE_LIFT_MAX,
  NIGHT_DARKEN,
  sampleIlluminationRgba8,
  overlayAlphaWithEclipseDaylightTransmission,
  TWILIGHT_ATMOSPHERIC_ALPHA_MAX,
  smootherstep,
  smoothstep,
} from "./illuminationShading";
import { getMoonlightPolicy } from "../core/moonlightPolicy";
import { illuminationNightVeil01FromSolarAltitudeDeg } from "../core/nightVeilFromSolarAltitude";
import { classifyTwilightBand, solarAltitudeDegFromSurfaceSunDotProduct } from "../core/solarTwilight";

describe("smootherstep", () => {
  it("matches endpoints and has zero slope at edges vs linear ramp", () => {
    expect(smootherstep(0, 1, 0)).toBe(0);
    expect(smootherstep(0, 1, 1)).toBe(1);
    expect(smootherstep(2, 4, 3)).toBe(0.5);
  });
});

describe("smoothstep", () => {
  it("is 0 and 1 at edges", () => {
    expect(smoothstep(0, 1, 0)).toBe(0);
    expect(smoothstep(0, 1, 1)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
  });
});

describe("sampleIlluminationRgba8 (twilight-aware)", () => {
  function dotFromAltitudeDeg(altitudeDeg: number): number {
    return Math.sin((altitudeDeg * Math.PI) / 180);
  }

  function compositeChannel(dst: number, src: number, alpha8: number): number {
    const alpha = alpha8 / 255;
    return src * alpha + dst * (1 - alpha);
  }

  function luminance(rgb: { r: number; g: number; b: number }): number {
    return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
  }

  it("is fully transparent on the high day side above +4 deg", () => {
    expect(sampleIlluminationRgba8(1, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(sampleIlluminationRgba8(0.5, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(sampleIlluminationRgba8(dotFromAltitudeDeg(DAYLIGHT_CLEAR_ALTITUDE_DEG), 1)).toEqual({
      r: 0,
      g: 0,
      b: 0,
      a: 0,
    });
  });

  it("uses a non-black atmospheric tint on the low day side near the horizon", () => {
    const mid = sampleIlluminationRgba8(dotFromAltitudeDeg(2), 1);
    expect(mid.r + mid.g + mid.b).toBeGreaterThan(0);
    expect(mid.a).toBeGreaterThan(0);
    expect(mid.a).toBeLessThanOrEqual(255);
  });

  it("keeps a visible atmospheric alpha exactly on the terminator (dot=0)", () => {
    const horizon = sampleIlluminationRgba8(0, 1);
    expect(horizon.a).toBeGreaterThan(0);
    expect(horizon.a).toBeLessThan(Math.round(NIGHT_DARKEN * 255));
  });

  it("bounds exported twilight tint modulation to the upstream atmospheric budget", () => {
    expect(TWILIGHT_ATMOSPHERIC_ALPHA_MAX).toBeGreaterThan(0.14);
    expect(TWILIGHT_ATMOSPHERIC_ALPHA_MAX).toBeLessThan(0.22);
  });

  it("keeps civil/nautical color continuity within the third-pass sigma budget", () => {
    const sampleAltitudeSet = [-6, -12, -18] as const;
    for (const boundary of sampleAltitudeSet) {
      const before = sampleIlluminationRgba8(dotFromAltitudeDeg(boundary + 0.25), 1);
      const after = sampleIlluminationRgba8(dotFromAltitudeDeg(boundary - 0.25), 1);
      const colorDelta =
        Math.abs(before.r - after.r) + Math.abs(before.g - after.g) + Math.abs(before.b - after.b);
      expect(colorDelta).toBeLessThanOrEqual(20);
    }
  });

  it("keeps terminator tint in a low-luminance band after atmospheric refinement", () => {
    const horizon = sampleIlluminationRgba8(0, 1);
    const sum = horizon.r + horizon.g + horizon.b;
    expect(sum).toBeGreaterThan(12);
    expect(sum).toBeLessThan(130);
    expect(horizon.b).toBeGreaterThanOrEqual(horizon.r);
  });

  it("ramps to full night darken in deep night (arbitrary sub-horizon dot)", () => {
    const deep = sampleIlluminationRgba8(-1, 1);
    expect(deep.a).toBe(Math.round(NIGHT_DARKEN * 255));
    expect(deep.r).toBe(0);
    expect(deep.g).toBe(0);
    expect(deep.b).toBe(0);
  });

  it("scales alpha by layer opacity", () => {
    const deep = sampleIlluminationRgba8(-1, 0.5);
    expect(deep.a).toBe(Math.round(NIGHT_DARKEN * 0.5 * 255));
  });

  it("produces partial night alpha in nautical twilight (classifier agrees)", () => {
    const dot = -0.17;
    const deg = solarAltitudeDegFromSurfaceSunDotProduct(dot);
    expect(deg).toBeLessThan(-6);
    expect(deg).toBeGreaterThan(-12);
    expect(classifyTwilightBand(deg)).toBe("nauticalTwilight");
    const t = sampleIlluminationRgba8(dot, 1);
    expect(t.a).toBeGreaterThan(0);
    expect(t.a).toBeLessThan(Math.round(NIGHT_DARKEN * 255));
  });

  it("uses distinct overlay RGB between civil and nautical reference altitudes", () => {
    const civilDot = Math.sin((-4 * Math.PI) / 180);
    const nautDot = Math.sin((-8 * Math.PI) / 180);
    const c1 = sampleIlluminationRgba8(civilDot, 1);
    const c2 = sampleIlluminationRgba8(nautDot, 1);
    const sum1 = c1.r + c1.g + c1.b;
    const sum2 = c2.r + c2.g + c2.b;
    expect(sum1).not.toBe(sum2);
  });

  it("keeps color continuity through civil/nautical/astronomical references", () => {
    const sampleAltitudeSet = [-6, -12, -18] as const;
    for (const boundary of sampleAltitudeSet) {
      const before = sampleIlluminationRgba8(dotFromAltitudeDeg(boundary + 0.25), 1);
      const after = sampleIlluminationRgba8(dotFromAltitudeDeg(boundary - 0.25), 1);
      const colorDelta =
        Math.abs(before.r - after.r) + Math.abs(before.g - after.g) + Math.abs(before.b - after.b);
      expect(colorDelta).toBeLessThanOrEqual(18);
    }
  });

  it("settles into deep night by astronomical twilight", () => {
    const atAstro = sampleIlluminationRgba8(dotFromAltitudeDeg(-18), 1);
    const beforeAstro = sampleIlluminationRgba8(dotFromAltitudeDeg(-17), 1);
    const deepNight = sampleIlluminationRgba8(dotFromAltitudeDeg(DEEP_NIGHT_SETTLE_ALTITUDE_DEG), 1);
    expect(beforeAstro.a).toBeGreaterThan(0);
    expect(beforeAstro.r + beforeAstro.g + beforeAstro.b).toBeGreaterThanOrEqual(0);
    expect(deepNight.r + deepNight.g + deepNight.b).toBe(0);
    expect(deepNight.a).toBeGreaterThanOrEqual(atAstro.a);
  });

  it("fades day-side attenuation monotonically away from the horizon", () => {
    const lowDay = sampleIlluminationRgba8(dotFromAltitudeDeg(1), 1).a;
    const midDay = sampleIlluminationRgba8(dotFromAltitudeDeg(4), 1).a;
    const highDay = sampleIlluminationRgba8(dotFromAltitudeDeg(7), 1).a;
    expect(lowDay).toBeGreaterThanOrEqual(midDay);
    expect(midDay).toBeGreaterThanOrEqual(highDay);
  });

  it("does not brighten a dark ocean substrate across twilight anchors", () => {
    const darkOcean = { r: 14, g: 26, b: 44 };
    const darkOceanLum = luminance(darkOcean);
    const twilightAltitudes = [2, 0, -6, -12] as const;

    for (const altitude of twilightAltitudes) {
      const overlay = sampleIlluminationRgba8(dotFromAltitudeDeg(altitude), 1);
      const composed = {
        r: compositeChannel(darkOcean.r, overlay.r, overlay.a),
        g: compositeChannel(darkOcean.g, overlay.g, overlay.a),
        b: compositeChannel(darkOcean.b, overlay.b, overlay.a),
      };
      expect(luminance(composed)).toBeLessThanOrEqual(darkOceanLum + 0.25);
    }
  });

  it("keeps twilight tint subordinate to bright day substrate luminance", () => {
    const brightSubstrate = { r: 180, g: 190, b: 200 };
    const brightLum = luminance(brightSubstrate);
    const twilight = sampleIlluminationRgba8(dotFromAltitudeDeg(-3), 1);
    const composed = {
      r: compositeChannel(brightSubstrate.r, twilight.r, twilight.a),
      g: compositeChannel(brightSubstrate.g, twilight.g, twilight.a),
      b: compositeChannel(brightSubstrate.b, twilight.b, twilight.a),
    };
    expect(luminance(composed)).toBeLessThan(brightLum);
  });

  it("darkening alpha is monotonic from +4 deg through deep night", () => {
    const aPos4 = sampleIlluminationRgba8(dotFromAltitudeDeg(4), 1).a;
    const a0 = sampleIlluminationRgba8(dotFromAltitudeDeg(0), 1).a;
    const aCivil = sampleIlluminationRgba8(dotFromAltitudeDeg(-6), 1).a;
    const aNaut = sampleIlluminationRgba8(dotFromAltitudeDeg(-12), 1).a;
    const aAstro = sampleIlluminationRgba8(dotFromAltitudeDeg(-18), 1).a;
    const aDeep = sampleIlluminationRgba8(dotFromAltitudeDeg(DEEP_NIGHT_SETTLE_ALTITUDE_DEG), 1).a;
    expect(aPos4).toBe(0);
    expect(a0).toBeGreaterThan(aPos4);
    expect(aCivil).toBeGreaterThanOrEqual(a0);
    expect(aNaut).toBeGreaterThanOrEqual(aCivil);
    expect(aAstro).toBeGreaterThanOrEqual(aNaut);
    expect(aDeep).toBeGreaterThanOrEqual(aAstro);
  });

  it("color gradient changes smoothly without abrupt frame-to-frame jumps", () => {
    let previous = sampleIlluminationRgba8(dotFromAltitudeDeg(4), 1);
    for (let altitude = 3.5; altitude >= -18; altitude -= 0.5) {
      const next = sampleIlluminationRgba8(dotFromAltitudeDeg(altitude), 1);
      const prevWeight = previous.a / 255;
      const nextWeight = next.a / 255;
      const delta =
        Math.abs(next.r * nextWeight - previous.r * prevWeight) +
        Math.abs(next.g * nextWeight - previous.g * prevWeight) +
        Math.abs(next.b * nextWeight - previous.b * prevWeight);
      expect(delta).toBeLessThanOrEqual(20);
      previous = next;
    }
  });

  it("keeps moonlight near zero at new moon even when high above night horizon", () => {
    const solarNightDot = dotFromAltitudeDeg(-30);
    const lunarHighDot = dotFromAltitudeDeg(65);
    const baseline = sampleIlluminationRgba8(solarNightDot, 1);
    const newMoon = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: lunarHighDot,
      lunarIlluminatedFraction: 0.01,
    });
    expect(Math.abs(newMoon.a - baseline.a)).toBeLessThanOrEqual(2);
    const rgbDelta =
      Math.abs(newMoon.r - baseline.r) +
      Math.abs(newMoon.g - baseline.g) +
      Math.abs(newMoon.b - baseline.b);
    expect(rgbDelta).toBeLessThanOrEqual(2);
  });

  it("applies bounded moonlight alpha relief for a high full moon", () => {
    const solarNightDot = dotFromAltitudeDeg(-30);
    const lunarHighDot = dotFromAltitudeDeg(65);
    const baseline = sampleIlluminationRgba8(solarNightDot, 1);
    const fullMoon = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: lunarHighDot,
      lunarIlluminatedFraction: 1,
    });
    expect(fullMoon.a).toBeLessThan(baseline.a);
    expect(baseline.a - fullMoon.a).toBeGreaterThanOrEqual(40);
    expect(fullMoon.a).toBeGreaterThanOrEqual(
      Math.floor(baseline.a * (1 - MOONLIGHT_SECONDARY_TRANSMITTANCE_LIFT_MAX)) - 1,
    );
  });

  it("produces a visible but restrained lift for waxing gibbous at high incidence", () => {
    const solarNightDot = dotFromAltitudeDeg(-30);
    const baseline = sampleIlluminationRgba8(solarNightDot, 1);
    const waxingGibbous = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: 0.95,
      lunarIlluminatedFraction: 0.9,
    });
    const lift = baseline.a - waxingGibbous.a;
    expect(lift).toBeGreaterThanOrEqual(35);
    expect(lift).toBeLessThanOrEqual(
      Math.ceil(baseline.a * MOONLIGHT_SECONDARY_TRANSMITTANCE_LIFT_MAX) + 1,
    );
  });

  it("scales composed moonlight strongly between quarter and gibbous at high incidence", () => {
    const solarNightDot = dotFromAltitudeDeg(-30);
    const darkOcean = { r: 14, g: 26, b: 44 };
    const highLunarDot = dotFromAltitudeDeg(65);
    const quarter = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: highLunarDot,
      lunarIlluminatedFraction: 0.5,
    });
    const gibbous = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: highLunarDot,
      lunarIlluminatedFraction: 0.9,
    });
    const compositeQuarter = {
      r: compositeChannel(darkOcean.r, quarter.r, quarter.a),
      g: compositeChannel(darkOcean.g, quarter.g, quarter.a),
      b: compositeChannel(darkOcean.b, quarter.b, quarter.a),
    };
    const compositeGibbous = {
      r: compositeChannel(darkOcean.r, gibbous.r, gibbous.a),
      g: compositeChannel(darkOcean.g, gibbous.g, gibbous.a),
      b: compositeChannel(darkOcean.b, gibbous.b, gibbous.a),
    };
    expect(luminance(compositeGibbous)).toBeGreaterThan(luminance(compositeQuarter) + 6);
    expect(compositeGibbous.b - compositeGibbous.r).toBeGreaterThan(compositeQuarter.b - compositeQuarter.r + 2);
  });

  it("suppresses lift strongly for low-altitude moon versus high moon", () => {
    const solarNightDot = dotFromAltitudeDeg(-30);
    const baseline = sampleIlluminationRgba8(solarNightDot, 1);
    const highMoon = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: dotFromAltitudeDeg(65),
      lunarIlluminatedFraction: 1,
    });
    const lowMoon = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: dotFromAltitudeDeg(5),
      lunarIlluminatedFraction: 1,
    });

    const highLift = baseline.a - highMoon.a;
    const lowLift = baseline.a - lowMoon.a;
    expect(highLift).toBeGreaterThan(0);
    expect(lowLift).toBeGreaterThanOrEqual(0);
    expect(lowLift).toBeLessThanOrEqual(4);
    expect(highLift).toBeGreaterThan(lowLift + 30);
  });

  it("applies no moonlight lift when moon is below horizon", () => {
    const solarNightDot = dotFromAltitudeDeg(-30);
    const baseline = sampleIlluminationRgba8(solarNightDot, 1);
    const moonBelow = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: dotFromAltitudeDeg(-5),
      lunarIlluminatedFraction: 1,
    });
    expect(moonBelow).toEqual(baseline);
  });

  it("does not meaningfully brighten daylight/twilight with moonlight inputs", () => {
    const daylight = sampleIlluminationRgba8(dotFromAltitudeDeg(8), 1, {
      lunarDot: dotFromAltitudeDeg(60),
      lunarIlluminatedFraction: 1,
    });
    expect(daylight.a).toBe(0);

    const twilightBaseline = sampleIlluminationRgba8(dotFromAltitudeDeg(-4), 1);
    const twilightWithMoon = sampleIlluminationRgba8(dotFromAltitudeDeg(-4), 1, {
      lunarDot: dotFromAltitudeDeg(60),
      lunarIlluminatedFraction: 1,
    });
    expect(Math.abs(twilightWithMoon.a - twilightBaseline.a)).toBeLessThanOrEqual(1);
  });

  it("does not create broad uniform lift across visible lunar hemisphere", () => {
    const solarNightDot = dotFromAltitudeDeg(-30);
    const baseline = sampleIlluminationRgba8(solarNightDot, 1);
    const nearSublunar = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: 0.95,
      lunarIlluminatedFraction: 1,
    });
    const farFromSublunar = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: 0.2,
      lunarIlluminatedFraction: 1,
    });

    const nearLift = baseline.a - nearSublunar.a;
    const farLift = baseline.a - farFromSublunar.a;
    expect(nearLift).toBeGreaterThan(0);
    expect(farLift).toBeLessThanOrEqual(12);
    expect(nearLift).toBeGreaterThan(farLift + 20);
    expect(nearLift).toBeGreaterThanOrEqual(farLift * 3 + 12);
    const nearRgb = nearSublunar.r + nearSublunar.g + nearSublunar.b;
    const farRgb = farFromSublunar.r + farFromSublunar.g + farFromSublunar.b;
    expect(nearRgb).toBeGreaterThan(farRgb + MOONLIGHT_COOL_TINT_B * 0.35);
    expect(nearSublunar.b).toBeGreaterThan(farFromSublunar.b + 18);
  });

  it("adds clearly visible cool secondary illumination in deep night composition", () => {
    const darkOcean = { r: 14, g: 26, b: 44 };
    const solarNightDot = dotFromAltitudeDeg(-30);
    const baseline = sampleIlluminationRgba8(solarNightDot, 1);
    const fullMoonNearSublunar = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: 0.95,
      lunarIlluminatedFraction: 1,
    });

    const baselineComposite = {
      r: compositeChannel(darkOcean.r, baseline.r, baseline.a),
      g: compositeChannel(darkOcean.g, baseline.g, baseline.a),
      b: compositeChannel(darkOcean.b, baseline.b, baseline.a),
    };
    const moonComposite = {
      r: compositeChannel(darkOcean.r, fullMoonNearSublunar.r, fullMoonNearSublunar.a),
      g: compositeChannel(darkOcean.g, fullMoonNearSublunar.g, fullMoonNearSublunar.a),
      b: compositeChannel(darkOcean.b, fullMoonNearSublunar.b, fullMoonNearSublunar.a),
    };

    expect(luminance(moonComposite)).toBeGreaterThan(luminance(baselineComposite) + 10);
    expect(moonComposite.b).toBeGreaterThan(moonComposite.r + 4);
  });
});

describe("sampleIlluminationRgba8 moonlight presentation modes", () => {
  function dotFromAltitudeDeg(altitudeDeg: number): number {
    return Math.sin((altitudeDeg * Math.PI) / 180);
  }

  const solarNightDot = dotFromAltitudeDeg(-30);
  const moonHighFull = { lunarDot: dotFromAltitudeDeg(65), lunarIlluminatedFraction: 1 };

  it("off mode matches baseline (no moonlight contribution)", () => {
    const baseline = sampleIlluminationRgba8(solarNightDot, 1);
    const off = sampleIlluminationRgba8(solarNightDot, 1, moonHighFull, getMoonlightPolicy("off"));
    expect(off).toEqual(baseline);
  });

  it("orders night-side alpha relief natural < enhanced < illustrative", () => {
    const baseline = sampleIlluminationRgba8(solarNightDot, 1);
    const dNatural =
      baseline.a -
      sampleIlluminationRgba8(solarNightDot, 1, moonHighFull, getMoonlightPolicy("natural")).a;
    const dEnhanced =
      baseline.a -
      sampleIlluminationRgba8(solarNightDot, 1, moonHighFull, getMoonlightPolicy("enhanced")).a;
    const dIllustrative =
      baseline.a -
      sampleIlluminationRgba8(solarNightDot, 1, moonHighFull, getMoonlightPolicy("illustrative")).a;
    expect(dNatural).toBeGreaterThan(2);
    expect(dEnhanced).toBeGreaterThan(dNatural + 4);
    expect(dIllustrative).toBeGreaterThan(dEnhanced + 4);
  });

  it("suppresses daylight in every non-off mode", () => {
    const daylightDot = dotFromAltitudeDeg(8);
    for (const mode of ["natural", "enhanced", "illustrative"] as const) {
      const rgba = sampleIlluminationRgba8(
        daylightDot,
        1,
        { lunarDot: dotFromAltitudeDeg(60), lunarIlluminatedFraction: 1 },
        getMoonlightPolicy(mode),
      );
      expect(rgba.a).toBe(0);
    }
  });

  it("leaves moon-below-horizon identical to baseline for natural through illustrative", () => {
    const baseline = sampleIlluminationRgba8(solarNightDot, 1);
    const moonBelow = { lunarDot: dotFromAltitudeDeg(-5), lunarIlluminatedFraction: 1 };
    for (const mode of ["natural", "enhanced", "illustrative"] as const) {
      expect(sampleIlluminationRgba8(solarNightDot, 1, moonBelow, getMoonlightPolicy(mode))).toEqual(
        baseline,
      );
    }
  });
});

describe("sampleIlluminationRgba8 emissive night lights", () => {
  function dotFromAltitudeDeg(altitudeDeg: number): number {
    return Math.sin((altitudeDeg * Math.PI) / 180);
  }

  const moonOpts = { lunarDot: 0.5, lunarIlluminatedFraction: 0.5 };
  const illPolicy = getMoonlightPolicy("illustrative");

  it("mode off matches baseline regardless of radiance hint", () => {
    const base = sampleIlluminationRgba8(dotFromAltitudeDeg(-22), 1, moonOpts, illPolicy);
    const withEm = sampleIlluminationRgba8(dotFromAltitudeDeg(-22), 1, moonOpts, illPolicy, {
      radianceLinear01: 1,
      emissiveMode: "off",
      presentationIntensity: 4,
    });
    expect(withEm).toEqual(base);
  });

  it("suppresses emissive in daylight", () => {
    const d = dotFromAltitudeDeg(12);
    const base = sampleIlluminationRgba8(d, 1, moonOpts, illPolicy);
    const withEm = sampleIlluminationRgba8(d, 1, moonOpts, illPolicy, {
      radianceLinear01: 1,
      emissiveMode: "illustrative",
    });
    expect(withEm).toEqual(base);
  });

  it("ramps emissive visibility through civil twilight vs deep night", () => {
    const civil = dotFromAltitudeDeg(-3);
    const deep = dotFromAltitudeDeg(-22);
    const eCivil = sampleIlluminationRgba8(civil, 1, moonOpts, illPolicy, {
      radianceLinear01: 1,
      emissiveMode: "illustrative",
    });
    const eDeep = sampleIlluminationRgba8(deep, 1, moonOpts, illPolicy, {
      radianceLinear01: 1,
      emissiveMode: "illustrative",
    });
    expect(eDeep.r + eDeep.g + eDeep.b).toBeGreaterThan(eCivil.r + eCivil.g + eCivil.b + 5);
  });

  it("adds bounded warm lift in deep night for illustrative with full radiance", () => {
    const base = sampleIlluminationRgba8(dotFromAltitudeDeg(-22), 1, moonOpts, illPolicy);
    const em = sampleIlluminationRgba8(dotFromAltitudeDeg(-22), 1, moonOpts, illPolicy, {
      radianceLinear01: 1,
      emissiveMode: "illustrative",
    });
    expect(em.r).toBeGreaterThan(base.r);
    expect(em.r).toBeLessThanOrEqual(255);
    expect(em.r).toBeGreaterThan(em.b);
  });

  it("increases emissive RGB lift monotonically with presentationIntensity in deep night", () => {
    const dot = dotFromAltitudeDeg(-22);
    const low = sampleIlluminationRgba8(dot, 1, moonOpts, illPolicy, {
      radianceLinear01: 0.8,
      emissiveMode: "illustrative",
      presentationIntensity: 0.5,
    });
    const high = sampleIlluminationRgba8(dot, 1, moonOpts, illPolicy, {
      radianceLinear01: 0.8,
      emissiveMode: "illustrative",
      presentationIntensity: 2,
    });
    expect(high.r + high.g + high.b).toBeGreaterThan(low.r + low.g + low.b);
  });

  it("zero radiance matches baseline with emissive mode illustrative", () => {
    const a = sampleIlluminationRgba8(dotFromAltitudeDeg(-22), 1, moonOpts, illPolicy, {
      radianceLinear01: 0,
      emissiveMode: "illustrative",
    });
    const b = sampleIlluminationRgba8(dotFromAltitudeDeg(-22), 1, moonOpts, illPolicy);
    expect(a).toEqual(b);
  });
});

describe("sampleIlluminationRgba8 lunar-eclipse moonlight transmission", () => {
  function dotFromAltitudeDeg(altitudeDeg: number): number {
    return Math.sin((altitudeDeg * Math.PI) / 180);
  }
  it("reduces night-side moonlight without changing the phase input", () => {
    const solarNightDot = dotFromAltitudeDeg(-30);
    const lunarHighDot = dotFromAltitudeDeg(65);
    const full = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: lunarHighDot,
      lunarIlluminatedFraction: 1,
    });
    const eclipsed = sampleIlluminationRgba8(solarNightDot, 1, {
      lunarDot: lunarHighDot,
      lunarIlluminatedFraction: 1,
      moonlightTransmission01: 0.05,
    });
    const none = sampleIlluminationRgba8(solarNightDot, 1);
    expect(full.a).toBeLessThan(none.a);
    expect(eclipsed.a).toBeGreaterThan(full.a);
    expect(eclipsed.a).toBeLessThanOrEqual(none.a);
    expect(eclipsed.r + eclipsed.g + eclipsed.b).toBeLessThan(full.r + full.g + full.b);
  });
});

describe("sampleIlluminationRgba8 daylight transmission", () => {
  function dotFromAltitudeDeg(altitudeDeg: number): number {
    return Math.sin((altitudeDeg * Math.PI) / 180);
  }
  it("darkens daylight when transmission is below 1 and leaves night unchanged at 1", () => {
    const day = sampleIlluminationRgba8(dotFromAltitudeDeg(45), 1);
    const dimmed = sampleIlluminationRgba8(
      dotFromAltitudeDeg(45),
      1,
      undefined,
      undefined,
      undefined,
      undefined,
      0.5,
    );
    expect(day.a).toBe(0);
    expect(dimmed.a).toBeGreaterThan(100);
    expect(dimmed.a).toBeLessThan(200);
    const night = sampleIlluminationRgba8(dotFromAltitudeDeg(-40), 1);
    const nightSame = sampleIlluminationRgba8(
      dotFromAltitudeDeg(-40),
      1,
      undefined,
      undefined,
      undefined,
      undefined,
      1,
    );
    expect(nightSame.a).toBe(night.a);
  });

  it("does not darken deep night when eclipse transmission is below 1", () => {
    const night = sampleIlluminationRgba8(dotFromAltitudeDeg(-40), 1);
    const eclipsedNight = sampleIlluminationRgba8(
      dotFromAltitudeDeg(-40),
      1,
      undefined,
      undefined,
      undefined,
      undefined,
      0.3,
    );
    expect(eclipsedNight.a).toBe(night.a);
    expect(eclipsedNight.r).toBe(night.r);
    expect(eclipsedNight.g).toBe(night.g);
    expect(eclipsedNight.b).toBe(night.b);
  });

  it("leaves ordinary shading unchanged when transmission is 1 at every altitude", () => {
    for (const alt of [45, 4, 0.5, 0, -0.5, -6, -18, -40]) {
      const ordinary = sampleIlluminationRgba8(dotFromAltitudeDeg(alt), 1);
      const withT = sampleIlluminationRgba8(
        dotFromAltitudeDeg(alt),
        1,
        undefined,
        undefined,
        undefined,
        undefined,
        1,
      );
      expect(withT).toEqual(ordinary);
    }
  });

  it("keeps overlay alpha continuous across the geometric horizon at constant eclipse transmission", () => {
    const t = 0.45;
    let prev = sampleIlluminationRgba8(dotFromAltitudeDeg(1), 1, undefined, undefined, undefined, undefined, t);
    for (const alt of [0.5, 0.1, 0.01, 0, -0.01, -0.1, -0.5, -1]) {
      const next = sampleIlluminationRgba8(
        dotFromAltitudeDeg(alt),
        1,
        undefined,
        undefined,
        undefined,
        undefined,
        t,
      );
      expect(Math.abs(next.a - prev.a)).toBeLessThan(12);
      prev = next;
    }
  });

  it("composes eclipse into daylight rather than remaining night-side transmittance", () => {
    expect(overlayAlphaWithEclipseDaylightTransmission(0, 0, 0.5)).toBeCloseTo(0.5, 5);
    expect(overlayAlphaWithEclipseDaylightTransmission(0.62, 1, 0.3)).toBeCloseTo(0.62, 5);
    expect(overlayAlphaWithEclipseDaylightTransmission(0.1, 0.2, 1)).toBeCloseTo(0.1, 5);
  });
});

describe("sampleIlluminationRgba8 moonlight strength", () => {
  /** Deep night has no twilight tint, so blue is the moonlight alone, 0–1 of its maximum. */
  function strength(lunarIlluminatedFraction: number, solarAltitudeDeg: number, lunarDot: number): number {
    const dot = Math.sin((solarAltitudeDeg * Math.PI) / 180);
    const { b } = sampleIlluminationRgba8(dot, 1, { lunarIlluminatedFraction, lunarDot });
    return b / MOONLIGHT_COOL_TINT_B;
  }

  it("follows incidence, phase, the horizon, and daylight", () => {
    const fullHigh = strength(1, -20, 0.9);
    expect(fullHigh).toBeLessThan(1);
    expect(fullHigh).toBeGreaterThan(0.6);
    expect(strength(1, -20, 0.2)).toBeLessThan(fullHigh * 0.18);
    expect(strength(0.01, -20, 0.9)).toBeLessThan(0.01);
    expect(strength(1, -20, 0)).toBe(0);
    expect(strength(1, 10, 0.9)).toBe(0);
  });

  it("scales perceptually across crescent, quarter, and gibbous phases", () => {
    const quarter = strength(0.5, -30, 0.9);
    const gibbous = strength(0.9, -30, 0.9);
    expect(strength(0.01, -30, 0.9)).toBeLessThan(0.01);
    expect(strength(0.12, -30, 0.9)).toBeLessThan(quarter * 0.4);
    expect(quarter).toBeGreaterThan(0.4);
    expect(gibbous).toBeGreaterThan(quarter * 1.5);
    expect(strength(1, -30, 0.9)).toBeGreaterThanOrEqual(gibbous);
  });
});

describe("tabulated twilight", () => {
  it("stays within one 8-bit level of the veil it tabulates, at every altitude", () => {
    for (let altitudeDeg = -25; altitudeDeg <= 8; altitudeDeg += 0.0137) {
      const { a } = sampleIlluminationRgba8(Math.sin((altitudeDeg * Math.PI) / 180), 1);
      const exact = illuminationNightVeil01FromSolarAltitudeDeg(altitudeDeg) * NIGHT_DARKEN * 255;
      expect(Math.abs(a - exact)).toBeLessThan(0.501);
    }
  });
});
