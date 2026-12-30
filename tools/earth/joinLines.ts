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
 * Joins lines of a kind end to end, turning them round where needed unless `mayTurn` is false. Where
 * more than two ends meet, the lines stay apart. Longitudes of the result do not jump at 180°.
 */
export function joinLines(
  lines: readonly EarthLine[],
  { mayTurn = true }: { mayTurn?: boolean } = {},
): EarthLine[] {
  const kinds = [...new Set(lines.map((line) => line.kind))];
  return kinds.flatMap((kind) =>
    joinAll(
      lines.filter((line) => line.kind === kind).map(({ lonLat }) => unwrapped(lonLat)),
      mayTurn,
    ).map((lonLat) => ({ kind, lonLat })),
  );
}

function joinAll(lines: readonly (readonly number[])[], mayTurn: boolean): number[][] {
  const linesAt = new Map<string, number[]>();
  lines.forEach((line, i) => {
    for (const end of [startOf(line), endOf(line)]) {
      linesAt.set(end, [...(linesAt.get(end) ?? []), i]);
    }
  });
  const isUsed = lines.map(() => false);
  /** Follows the lines on from the end of `joined`, which goes backward when `isBack`. */
  const extend = (joined: number[], isBack: boolean): void => {
    for (;;) {
      const end = endOf(joined);
      const here = linesAt.get(end)!;
      const next = here.length === 2 ? here.find((i) => !isUsed[i]) : undefined;
      if (next === undefined) {
        return;
      }
      const line = isBack ? reversed(lines[next]!) : lines[next]!;
      const isTurned = startOf(line) !== end;
      if (isTurned && !mayTurn) {
        return;
      }
      isUsed[next] = true;
      append(joined, isTurned ? reversed(line) : line);
    }
  };
  const result: number[][] = [];
  lines.forEach((line, i) => {
    if (isUsed[i]) {
      return;
    }
    isUsed[i] = true;
    const forward = [...line];
    extend(forward, false);
    const back = reversed(forward);
    extend(back, true);
    result.push(reversed(back));
  });
  return result;
}

/** Adds all but the first point, which is where `joined` ends, give or take whole turns. */
function append(joined: number[], line: readonly number[]): void {
  const shift = joined[joined.length - 2]! - line[0]!;
  const turns = Math.round(shift / 360) * 360;
  for (let i = 2; i < line.length; i += 2) {
    joined.push(line[i]! + turns, line[i + 1]!);
  }
}

function unwrapped(line: readonly number[]): number[] {
  const points = [...line];
  for (let i = 2; i < points.length; i += 2) {
    points[i] = points[i]! + Math.round((points[i - 2]! - points[i]!) / 360) * 360;
  }
  return points;
}

const startOf = (line: readonly number[]): string => keyOf(line[0]!, line[1]!);
const endOf = (line: readonly number[]): string =>
  keyOf(line[line.length - 2]!, line[line.length - 1]!);

function keyOf(lon: number, lat: number): string {
  const east = (((lon + 180) % 360) + 360) % 360;
  return `${east.toFixed(5)},${lat.toFixed(5)}`;
}

function reversed(line: readonly number[]): number[] {
  const points: number[] = [];
  for (let i = line.length - 2; i >= 0; i -= 2) {
    points.push(line[i]!, line[i + 1]!);
  }
  return points;
}
