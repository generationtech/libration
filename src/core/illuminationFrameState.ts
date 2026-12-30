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

/**
 * One product-UTC astronomical state for the planetary illumination raster.
 * Solar, lunar, and lunar-eclipse transmission are evaluated together so a
 * frame cannot mix a new subsolar point with a stale moonlight scalar.
 */

import type { LunarEclipseLiveGeometry } from "./eclipse/lunarEclipseTypes";
import { lunarEclipseMoonlightTransmission } from "./eclipse/lunarEclipseMoonlightTransmission";
import { approximateLunarPhase } from "./lunarPhase";
import { sublunarPoint } from "./sublunarPoint";
import { subsolarPoint } from "./subsolarPoint";

/**
 * Illumination advances in steps of one product second, so the raster can be reused between frames.
 * The Sun moves 0.004° in that time, about a hundredth of a raster cell. The whole state steps
 * together; a value taken at the exact instant must not be mixed in.
 */
export const ILLUMINATION_STEP_MS = 1000;

export function illuminationInstantMs(productUtcMs: number): number {
  return Math.floor(productUtcMs / ILLUMINATION_STEP_MS) * ILLUMINATION_STEP_MS;
}

export type IlluminationFrameState = {
  readonly productUtcMs: number;
  readonly subsolarLatDeg: number;
  readonly subsolarLonDeg: number;
  readonly sublunarLatDeg: number;
  readonly sublunarLonDeg: number;
  readonly lunarIlluminatedFraction: number;
  /** 0–1 scalar on ordinary moonlight; 1 when no lunar eclipse is active. */
  readonly moonlightTransmission01: number;
};

export function buildIlluminationFrameState(
  productUtcMs: number,
  lunarGeometry: LunarEclipseLiveGeometry | null | undefined,
): IlluminationFrameState {
  const sun = subsolarPoint(productUtcMs);
  const moon = sublunarPoint(productUtcMs);
  const phase = approximateLunarPhase(productUtcMs);
  return {
    productUtcMs,
    subsolarLatDeg: sun.latDeg,
    subsolarLonDeg: sun.lonDeg,
    sublunarLatDeg: moon.latDeg,
    sublunarLonDeg: moon.lonDeg,
    lunarIlluminatedFraction: phase.illuminatedFraction,
    moonlightTransmission01: lunarEclipseMoonlightTransmission(lunarGeometry),
  };
}

/**
 * Deterministic identity of the time-varying astronomy that feeds one raster
 * build, for the instant the state was built at.
 */
export function illuminationAstronomyIdentity(state: IlluminationFrameState): string {
  return [
    state.productUtcMs,
    state.subsolarLatDeg.toFixed(6),
    state.subsolarLonDeg.toFixed(6),
    state.sublunarLatDeg.toFixed(6),
    state.sublunarLonDeg.toFixed(6),
    state.lunarIlluminatedFraction.toFixed(6),
    state.moonlightTransmission01.toFixed(8),
  ].join("|");
}
