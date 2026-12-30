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

/** The outline of some areas of a time zone map taken together, for filling them. */

import { NO_AREA, type TimeZoneMap, type TimeZoneMapLine } from "./timeZoneMap";

/** A line of the map as part of an outline: which way it is followed, and how far east it is moved. */
export type OutlineStep = {
  readonly line: TimeZoneMapLine;
  readonly isReversed: boolean;
  readonly shiftDeg: 0 | 360;
};

/** A closed run of steps with the areas on its left. Holes run the other way around. */
export type MapOutline = {
  readonly steps: readonly OutlineStep[];
  readonly bounds: TimeZoneMapLine["bounds"];
};

/**
 * Everything around the chosen areas, on a map from -180 to 180. What is at 180° is cut there, so an
 * area that goes on has an edge on both sides of the map.
 */
export function outlineAreas(map: TimeZoneMap, isChosen: (area: number) => boolean): MapOutline[] {
  const has = (area: number) => area !== NO_AREA && isChosen(area);
  const steps: OutlineStep[] = [];
  const add = (line: TimeZoneMapLine, left: number, right: number, shiftDeg: 0 | 360): void => {
    if (has(left) !== has(right)) {
      steps.push({ line, isReversed: !has(left), shiftDeg });
    }
  };
  for (const line of map.lines) {
    const { left, right } = line;
    if (line.bounds.east > -180) {
      add(line, left, right, 0);
      continue;
    }
    // The cut: one side is at the west end of the map, the other at the east end. Going south, east is left.
    const points = line.lonLat[0]!;
    const goesSouth = points[1]! > points[points.length - 1]!;
    add(line, goesSouth ? left : NO_AREA, goesSouth ? NO_AREA : right, 0);
    add(line, goesSouth ? NO_AREA : left, goesSouth ? right : NO_AREA, 360);
  }

  const from = new Map<string, OutlineStep[]>();
  for (const step of steps) {
    const key = endOf(step, "start");
    from.set(key, [...(from.get(key) ?? []), step]);
  }
  const outlines: MapOutline[] = [];
  for (const starts of from.values()) {
    for (let next = starts.pop(); next; next = starts.pop()) {
      const run: OutlineStep[] = [];
      for (let step: OutlineStep | undefined = next; step; ) {
        run.push(step);
        step = from.get(endOf(step, "end"))?.pop();
      }
      outlines.push({ steps: run, bounds: boundsOf(run) });
    }
  }
  return outlines;
}

function endOf({ line, isReversed, shiftDeg }: OutlineStep, end: "start" | "end"): string {
  const points = line.lonLat[0]!;
  const i = (end === "start") === isReversed ? points.length - 2 : 0;
  return `${points[i]! + shiftDeg},${points[i + 1]!}`;
}

function boundsOf(steps: readonly OutlineStep[]): TimeZoneMapLine["bounds"] {
  const each = steps.map(({ line: { bounds }, shiftDeg }) => ({
    ...bounds,
    west: bounds.west + shiftDeg,
    east: bounds.east + shiftDeg,
  }));
  return {
    west: Math.min(...each.map((b) => b.west)),
    east: Math.max(...each.map((b) => b.east)),
    north: Math.max(...each.map((b) => b.north)),
    south: Math.min(...each.map((b) => b.south)),
  };
}
