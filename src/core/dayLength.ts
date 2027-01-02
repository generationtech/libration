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

/** How long the Sun is up, by latitude, for one day of the year. */

const RAD = Math.PI / 180;

/**
 * The height of the middle of the Sun when its upper edge is seen on the horizon: half its width, and the bending
 * of its light in the air. What almanacs count as sunrise and sunset.
 */
const SUNRISE_ALTITUDE_DEG = -0.833;
/** Steps in which latitudes are searched. Lines nearer to each other than that could be missed, and are not drawn apart. */
const SEARCH_DEG = 0.25;
const HALVINGS = 30;

/** 0 where the Sun does not rise, 24 where it does not set. */
export function dayLengthHours(latDeg: number, sunLatDeg: number): number {
  const sines = Math.sin(latDeg * RAD) * Math.sin(sunLatDeg * RAD);
  const cosines = Math.cos(latDeg * RAD) * Math.cos(sunLatDeg * RAD);
  const needed = Math.sin(SUNRISE_ALTITUDE_DEG * RAD) - sines;
  if (needed >= cosines) return 0;
  if (needed <= -cosines) return 24;
  return (Math.acos(needed / cosines) / RAD / 180) * 24;
}

export type DayLengthLine = { readonly latDeg: number; readonly hours: number };
export type DayLengthBand = {
  readonly northDeg: number;
  readonly southDeg: number;
  /** Where the Sun does not set, does not rise, or does both. */
  readonly kind: "allDay" | "allNight" | "both";
  /** In the middle of the band. */
  readonly hours: number;
};

export type DayLengths = {
  /** Each latitude with a whole number of hours, from north to south. 0 and 24 are not among them. */
  readonly lines: readonly DayLengthLine[];
  /** From pole to pole, between the lines and the edges of the parts without sunrise or sunset. */
  readonly bands: readonly DayLengthBand[];
};

/** Near the equinoxes both poles have the Sun up all day, so that there can be two latitudes with the same length. */
export function dayLengths(sunLatDeg: number): DayLengths {
  const hoursAt = (latDeg: number) => dayLengthHours(latDeg, sunLatDeg);
  const lines: DayLengthLine[] = [];
  const edges: number[] = [90];
  for (let north = 90; north > -90; north -= SEARCH_DEG) {
    const south = north - SEARCH_DEG;
    const [from, to] = [hoursAt(north), hoursAt(south)];
    for (const hours of levelsBetween(from, to)) {
      const latDeg = crossing(north, south, (latDeg) => hoursAt(latDeg) > hours);
      lines.push({ latDeg, hours });
      edges.push(latDeg);
    }
    for (const hours of [0, 24]) {
      if ((from === hours) !== (to === hours)) {
        edges.push(crossing(north, south, (latDeg) => hoursAt(latDeg) === hours));
      }
    }
  }
  edges.push(-90);
  edges.sort((a, b) => b - a);
  const bands = edges.slice(1).map((southDeg, i) => {
    const northDeg = edges[i]!;
    const hours = hoursAt((northDeg + southDeg) / 2);
    return {
      northDeg,
      southDeg,
      kind: hours === 24 ? "allDay" : hours === 0 ? "allNight" : "both",
      hours,
    } as const;
  });
  return { lines, bands };
}

/** The whole hours from 1 to 23 passed on the way, in the order they are. */
function levelsBetween(from: number, to: number): number[] {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  const levels: number[] = [];
  for (let hours = Math.max(1, Math.floor(low) + 1); hours <= Math.min(23, high); hours++) {
    levels.push(hours);
  }
  return from < to ? levels : levels.reverse();
}

/** Where `is` changes between two latitudes. */
function crossing(northDeg: number, southDeg: number, is: (latDeg: number) => boolean): number {
  const isNorth = is(northDeg);
  let [a, b] = [northDeg, southDeg];
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (a + b) / 2;
    if (is(middle) === isNorth) a = middle;
    else b = middle;
  }
  return (a + b) / 2;
}

/** For a place on the map. */
export function dayLengthText(latDeg: number, sunLatDeg: number): string {
  const hours = dayLengthHours(latDeg, sunLatDeg);
  if (hours === 24) return "The Sun does not set";
  if (hours === 0) return "The Sun does not rise";
  const minutes = Math.round(hours * 60);
  return `Daylight: ${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
