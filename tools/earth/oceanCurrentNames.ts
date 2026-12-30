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

import type { MapLabel } from "../../src/core/mapLine";

/** A well-known current: a place on it, how much room its name has around there, and what it is known for. */
export type NamedCurrent = MapLabel & {
  /** The way it goes, east and north. */
  readonly toward: readonly [east: number, north: number];
  /** Left out where it changes along the way. */
  readonly warmth?: "warm" | "cold";
};

/** Most important first. Those with little room show when zoomed in. */
export const OCEAN_CURRENTS: readonly NamedCurrent[] = [
  { text: "Gulf Stream", lonDeg: -65, latDeg: 38, radiusDeg: 30, toward: [1, 0.3], warmth: "warm" },
  { text: "Kuroshio", lonDeg: 138, latDeg: 32.5, radiusDeg: 30, toward: [1, 0.4], warmth: "warm" },
  { text: "Antarctic Circumpolar Current", lonDeg: 80, latDeg: -49, radiusDeg: 30, toward: [1, 0] },
  { text: "Agulhas Current", lonDeg: 29, latDeg: -34, radiusDeg: 30, toward: [-1, -0.7], warmth: "warm" },
  { text: "Humboldt Current", lonDeg: -76, latDeg: -27, radiusDeg: 30, toward: [0.1, 1], warmth: "cold" },
  { text: "California Current", lonDeg: -124, latDeg: 34, radiusDeg: 30, toward: [0.2, -1], warmth: "cold" },
  { text: "Benguela Current", lonDeg: 9, latDeg: -26, radiusDeg: 30, toward: [-0.7, 1], warmth: "cold" },
  { text: "Canary Current", lonDeg: -18, latDeg: 25, radiusDeg: 30, toward: [-1, -0.7], warmth: "cold" },
  { text: "Brazil Current", lonDeg: -47, latDeg: -28, radiusDeg: 30, toward: [-0.6, -1], warmth: "warm" },
  { text: "East Australian Current", lonDeg: 153.5, latDeg: -30, radiusDeg: 30, toward: [0, -1], warmth: "warm" },
  { text: "North Atlantic Current", lonDeg: -35, latDeg: 50, radiusDeg: 30, toward: [1, 0.2], warmth: "warm" },
  { text: "North Pacific Current", lonDeg: -155, latDeg: 43, radiusDeg: 30, toward: [1, -0.1], warmth: "cold" },
  { text: "South Equatorial Current", lonDeg: -115, latDeg: -5, radiusDeg: 30, toward: [-1, -0.1], warmth: "cold" },
  { text: "North Equatorial Current", lonDeg: -140, latDeg: 16, radiusDeg: 30, toward: [-1, 0.2] },
  { text: "Equatorial Countercurrent", lonDeg: -100, latDeg: 5.5, radiusDeg: 30, toward: [1, 0] },
  { text: "Somali Current", lonDeg: 49, latDeg: 6, radiusDeg: 30, toward: [0.6, 1] },
  { text: "Labrador Current", lonDeg: -54, latDeg: 54, radiusDeg: 30, toward: [0.6, -1], warmth: "cold" },
  { text: "Oyashio", lonDeg: 157, latDeg: 47, radiusDeg: 30, toward: [-0.7, -1], warmth: "cold" },
  { text: "Leeuwin Current", lonDeg: 113, latDeg: -28, radiusDeg: 9, toward: [0.1, -1] },
  { text: "Falkland Current", lonDeg: -58, latDeg: -42, radiusDeg: 9, toward: [0.3, 1], warmth: "cold" },
  { text: "Alaska Current", lonDeg: -143, latDeg: 58, radiusDeg: 9, toward: [-1, 0.3], warmth: "warm" },
  { text: "Norwegian Current", lonDeg: 8, latDeg: 66, radiusDeg: 9, toward: [1, 1], warmth: "warm" },
  { text: "East Greenland Current", lonDeg: -33, latDeg: 67, radiusDeg: 9, toward: [-1, -0.7] },
];
