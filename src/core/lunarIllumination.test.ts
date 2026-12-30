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
import { getMoonlightPolicy } from "./moonlightPolicy";
import {
  moonAltitudeStrength,
  moonIncidenceStrength,
  moonlightNightEligibilityFromSolarAltitude,
  moonPhaseStrengthFromIlluminatedFraction,
} from "./lunarIllumination";

const ILL = getMoonlightPolicy("illustrative");

describe("moonPhaseStrengthFromIlluminatedFraction", () => {
  it("is near zero for new moon and stronger near full moon", () => {
    expect(moonPhaseStrengthFromIlluminatedFraction(0)).toBe(0);
    expect(moonPhaseStrengthFromIlluminatedFraction(0.08)).toBeGreaterThan(0.1);
    expect(moonPhaseStrengthFromIlluminatedFraction(0.08)).toBeLessThan(0.13);
    expect(moonPhaseStrengthFromIlluminatedFraction(0.5)).toBeGreaterThan(0.5);
    expect(moonPhaseStrengthFromIlluminatedFraction(1)).toBe(1);
  });
});

describe("moonAltitudeStrength", () => {
  it("is zero below horizon and rises with altitude", () => {
    expect(moonAltitudeStrength(-10)).toBe(0);
    expect(moonAltitudeStrength(0)).toBe(0);
    expect(moonAltitudeStrength(10)).toBeGreaterThan(0);
    expect(moonAltitudeStrength(30)).toBe(1);
    expect(moonAltitudeStrength(60)).toBe(1);
  });
});

describe("moonlightNightEligibilityFromSolarAltitude", () => {
  it("suppresses daylight and prefers deep twilight/night", () => {
    expect(moonlightNightEligibilityFromSolarAltitude(10)).toBe(0);
    expect(moonlightNightEligibilityFromSolarAltitude(-4)).toBe(0);
    expect(moonlightNightEligibilityFromSolarAltitude(-8)).toBeGreaterThan(0);
    expect(moonlightNightEligibilityFromSolarAltitude(-12)).toBeGreaterThan(0.8);
    expect(moonlightNightEligibilityFromSolarAltitude(-30)).toBe(1);
  });
});

describe("moonIncidenceStrength", () => {
  it("keeps a strong peak near sublunar with a broad soft spill", () => {
    expect(moonIncidenceStrength(-0.5, ILL)).toBe(0);
    expect(moonIncidenceStrength(0, ILL)).toBe(0);
    expect(moonIncidenceStrength(0.2, ILL)).toBeGreaterThan(0.08);
    expect(moonIncidenceStrength(0.2, ILL)).toBeLessThan(0.14);
    expect(moonIncidenceStrength(0.6, ILL)).toBeGreaterThan(0.55);
    expect(moonIncidenceStrength(1, ILL)).toBe(1);
  });
});
