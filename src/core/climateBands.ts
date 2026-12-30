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

/** The bands of climate the Sun makes, and the parallels between them. */

export type ClimateZone = "tropical" | "temperate" | "polar";

export type ClimateBand = {
  readonly name: string;
  readonly zone: ClimateZone;
  readonly northDeg: number;
  readonly southDeg: number;
};

export type ClimateParallel = {
  readonly name: string;
  readonly zone: "tropical" | "polar";
  readonly latDeg: number;
};

/** Both north to south. */
export type ClimateBands = {
  readonly bands: readonly ClimateBand[];
  readonly parallels: readonly ClimateParallel[];
};

/**
 * Between the tropics the Sun can stand overhead. Beyond the polar circles it can stay up, or down, all
 * day. Both limits follow from the tilt of Earth's axis alone; refraction and the size of the Sun, which
 * move the polar ones by most of a degree, are left out as is usual.
 */
export function climateBandsFor(obliquityDeg: number): ClimateBands {
  const tropic = obliquityDeg;
  const circle = 90 - obliquityDeg;
  return {
    bands: [
      { name: "Polar", zone: "polar", northDeg: 90, southDeg: circle },
      { name: "Temperate", zone: "temperate", northDeg: circle, southDeg: tropic },
      { name: "Tropical", zone: "tropical", northDeg: tropic, southDeg: -tropic },
      { name: "Temperate", zone: "temperate", northDeg: -tropic, southDeg: -circle },
      { name: "Polar", zone: "polar", northDeg: -circle, southDeg: -90 },
    ],
    parallels: [
      { name: `Arctic Circle ${angleText(circle)} N`, zone: "polar", latDeg: circle },
      { name: `Tropic of Cancer ${angleText(tropic)} N`, zone: "tropical", latDeg: tropic },
      { name: "Equator", zone: "tropical", latDeg: 0 },
      { name: `Tropic of Capricorn ${angleText(tropic)} S`, zone: "tropical", latDeg: -tropic },
      { name: `Antarctic Circle ${angleText(circle)} S`, zone: "polar", latDeg: -circle },
    ],
  };
}

function angleText(deg: number): string {
  const minutes = Math.round(deg * 60);
  return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, "0")}′`;
}
