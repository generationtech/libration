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

/** How clean the air is at places, as an index, its class, and the pollutant that makes it so. */

import { distanceKm, type LonLat } from "./greatCircle";

export const AIR_QUALITY_SCALES = ["us", "european"] as const;
export type AirQualityScale = (typeof AIR_QUALITY_SCALES)[number];

/** In the order of their numbers in a series. Carbon monoxide has no part in the European index. */
export const AIR_POLLUTANTS = ["pm2_5", "pm10", "ozone", "nitrogen_dioxide", "sulphur_dioxide", "carbon_monoxide"] as const;
export type AirPollutant = (typeof AIR_POLLUTANTS)[number];

export const AIR_POLLUTANT_NAMES: Readonly<Record<AirPollutant, { short: string; long: string }>> = {
  pm2_5: { short: "PM2.5", long: "fine particles (PM2.5)" },
  pm10: { short: "PM10", long: "coarse particles (PM10)" },
  ozone: { short: "ozone", long: "ozone" },
  nitrogen_dioxide: { short: "NO2", long: "nitrogen dioxide" },
  sulphur_dioxide: { short: "SO2", long: "sulfur dioxide" },
  carbon_monoxide: { short: "CO", long: "carbon monoxide" },
};

export type AirQualityClass = {
  /** Its highest index. */
  readonly upTo: number;
  readonly name: string;
  readonly color: string;
};

const WORST = Infinity;

/** From the best to the worst. */
export const AIR_QUALITY_CLASSES: Readonly<Record<AirQualityScale, readonly AirQualityClass[]>> = {
  us: [
    { upTo: 50, name: "good", color: "#7ccb74" },
    { upTo: 100, name: "moderate", color: "#f3d950" },
    { upTo: 150, name: "unhealthy for sensitive groups", color: "#f59a3e" },
    { upTo: 200, name: "unhealthy", color: "#e8524a" },
    { upTo: 300, name: "very unhealthy", color: "#a765c9" },
    { upTo: WORST, name: "hazardous", color: "#8a2746" },
  ],
  european: [
    { upTo: 20, name: "good", color: "#69d3cc" },
    { upTo: 40, name: "fair", color: "#7ccb74" },
    { upTo: 60, name: "moderate", color: "#f3d950" },
    { upTo: 80, name: "poor", color: "#e8524a" },
    { upTo: 100, name: "very poor", color: "#a32f4c" },
    { upTo: WORST, name: "extremely poor", color: "#a765c9" },
  ],
};

/** Above these the air is bad for some people at least. */
const BAD_ABOVE: Readonly<Record<AirQualityScale, number>> = { us: 100, european: 60 };

export type AirPlace = LonLat & { readonly name: string; readonly isPin: boolean };

/** No number is known. */
export const NO_INDEX = -1;

/** What is known of one place. */
export type AirQualitySeries = {
  readonly place: AirPlace;
  /** For each scale the index of each pollutant in turn, each with a number for every step. */
  readonly parts: Readonly<Record<AirQualityScale, Int16Array>>;
};

export type AirQualitySpan = {
  readonly fromMs: number;
  readonly stepMs: number;
  readonly steps: number;
  readonly series: readonly AirQualitySeries[];
};

export type AirReading = {
  readonly place: AirPlace;
  readonly index: number;
  readonly cause: AirPollutant;
};

/** What the air is like at each place where it is known. The index is that of the worst pollutant. */
export function airQualityAt(
  { fromMs, stepMs, steps, series }: AirQualitySpan,
  utcMs: number,
  scale: AirQualityScale,
): AirReading[] {
  const step = Math.floor((utcMs - fromMs) / stepMs);
  if (step < 0 || step >= steps) return [];
  return series.flatMap(({ place, parts }) => {
    let index = NO_INDEX;
    let cause: AirPollutant = AIR_POLLUTANTS[0];
    for (const [i, pollutant] of AIR_POLLUTANTS.entries()) {
      const part = parts[scale][i * steps + step] ?? NO_INDEX;
      if (part > index) {
        index = part;
        cause = pollutant;
      }
    }
    return index === NO_INDEX ? [] : [{ place, index, cause }];
  });
}

export function airQualityClass(index: number, scale: AirQualityScale): AirQualityClass {
  const classes = AIR_QUALITY_CLASSES[scale];
  return classes.find(({ upTo }) => index <= upTo) ?? classes[classes.length - 1]!;
}

export function isAirBad(index: number, scale: AirQualityScale): boolean {
  return index > BAD_ABOVE[scale];
}

/** The index of the United States ends here. Dust storms go beyond it. */
const US_HIGHEST = 500;

export function airQualityIndexText(index: number, scale: AirQualityScale): string {
  return scale === "us" && index > US_HIGHEST ? `${US_HIGHEST}+` : String(index);
}

/** "Air at Delhi: 191, unhealthy, from fine particles (PM2.5)". */
export function airQualityText({ place, index, cause }: AirReading, scale: AirQualityScale): string {
  const { name } = airQualityClass(index, scale);
  return `Air at ${place.name}: ${airQualityIndexText(index, scale)}, ${name}, from ${AIR_POLLUTANT_NAMES[cause].long}`;
}

/** As many as the free limit of the source allows with room to spare. */
const MOST_CITIES = 200;
const CITIES_APART_KM = 250;

/** Great cities all over the world. `places` has the most important first. */
export function airQualityCities(places: readonly (LonLat & { readonly name: string })[]): AirPlace[] {
  const chosen: AirPlace[] = [];
  for (const { lonDeg, latDeg, name } of places) {
    if (chosen.length === MOST_CITIES) break;
    const city = { lonDeg, latDeg, name, isPin: false };
    if (chosen.every((other) => distanceKm(other, city) >= CITIES_APART_KM)) chosen.push(city);
  }
  return chosen;
}
