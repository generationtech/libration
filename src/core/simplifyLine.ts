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
 * A line with fewer points, nowhere further than `tolerance` from the original (Douglas and Peucker).
 * Points are pairs in one array. A closed line keeps its start and the point furthest from it.
 */
export function simplifyLine<T extends Float32Array | readonly number[]>(
  points: T,
  tolerance: number,
): number[] {
  const last = points.length / 2 - 1;
  const kept = new Set([0, last]);
  const pending: [number, number][] = [[0, last]];
  for (let span = pending.pop(); span; span = pending.pop()) {
    const [from, to] = span;
    const x0 = points[from * 2]!;
    const y0 = points[from * 2 + 1]!;
    const dx = points[to * 2]! - x0;
    const dy = points[to * 2 + 1]! - y0;
    const lengthSquared = dx * dx + dy * dy;
    let furthest = -1;
    let most = tolerance * tolerance;
    for (let i = from + 1; i < to; i++) {
      const px = points[i * 2]! - x0;
      const py = points[i * 2 + 1]! - y0;
      const along =
        lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared));
      const distanceSquared = (px - along * dx) ** 2 + (py - along * dy) ** 2;
      if (distanceSquared > most) {
        most = distanceSquared;
        furthest = i;
      }
    }
    if (furthest >= 0) {
      kept.add(furthest);
      pending.push([from, furthest], [furthest, to]);
    }
  }
  return [...kept].sort((a, b) => a - b).flatMap((i) => [points[i * 2]!, points[i * 2 + 1]!]);
}
