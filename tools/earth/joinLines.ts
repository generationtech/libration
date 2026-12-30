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

import type { EarthLine } from "./earthMapFile";

/**
 * Joins lines of a kind end to end, turning them round where needed. Where more than two ends meet, the
 * lines stay apart.
 */
export function joinLines(lines: readonly EarthLine[]): EarthLine[] {
  const kinds = [...new Set(lines.map((line) => line.kind))];
  return kinds.flatMap((kind) =>
    joinAll(lines.filter((line) => line.kind === kind).map(({ lonLat }) => lonLat)).map(
      (lonLat) => ({ kind, lonLat }),
    ),
  );
}

function joinAll(lines: readonly (readonly number[])[]): number[][] {
  const linesAt = new Map<string, number[]>();
  lines.forEach((line, i) => {
    for (const end of [startOf(line), endOf(line)]) {
      linesAt.set(end, [...(linesAt.get(end) ?? []), i]);
    }
  });
  const isUsed = lines.map(() => false);
  /** Follows the lines on from the end of `joined`. */
  const extend = (joined: number[]): void => {
    for (;;) {
      const end = endOf(joined);
      const here = linesAt.get(end)!;
      const next = here.length === 2 ? here.find((i) => !isUsed[i]) : undefined;
      if (next === undefined) {
        return;
      }
      isUsed[next] = true;
      const line = lines[next]!;
      joined.push(...(startOf(line) === end ? line : reversed(line)).slice(2));
    }
  };
  const result: number[][] = [];
  lines.forEach((line, i) => {
    if (isUsed[i]) {
      return;
    }
    isUsed[i] = true;
    const joined = [...line];
    extend(joined);
    const whole = reversed(joined);
    extend(whole);
    result.push(whole);
  });
  return result;
}

const startOf = (line: readonly number[]): string => keyOf(line[0]!, line[1]!);
const endOf = (line: readonly number[]): string => keyOf(line[line.length - 2]!, line[line.length - 1]!);
const keyOf = (lon: number, lat: number): string => `${lon.toFixed(5)},${lat.toFixed(5)}`;

function reversed(line: readonly number[]): number[] {
  const points: number[] = [];
  for (let i = line.length - 2; i >= 0; i -= 2) {
    points.push(line[i]!, line[i + 1]!);
  }
  return points;
}
