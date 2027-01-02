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

/** Names that stand beside lines on the map, turned the way the lines go. */

import { MAP_LABEL_CHARACTER_EM } from "./mapItems";
import type { MapOverlay } from "./mapOverlay";
import { hasRoom, type LabelBox } from "./pointLabels";
import { copiesOf } from "./viewingAreaItems";

export type NamedLine = {
  readonly name: string;
  /** Longitudes and latitudes in pairs, not wrapped. */
  readonly points: Float64Array;
  /** The name goes to the right of the line as it runs, or to its left. */
  readonly side: "right" | "left";
  /** Where the name is best. It goes to the nearest place in view with room. */
  readonly nearLatDeg: number;
};

export type PlacedLineName = {
  /** Which of the lines it names. */
  readonly line: number;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly rotationRad: number;
};

type Place = Pick<PlacedLineName, "x" | "y" | "rotationRad">;

/** From the line to the middle of the name, in multiples of the text size. */
const BESIDE_EM = 0.8;
/** From one place that is tried to the next. */
const STEP_EM = 1.5;
/** A line bends at most so much along a name. */
const MOST_BEND_EM = 0.3;
const CLEAR_EM = 0.25;
/** From the edge of the view. */
const MARGIN_EM = 0.4;

/** A line on one copy of the world, in pixels, with how far along it each point is. */
type Run = { readonly xs: number[]; readonly ys: number[]; readonly along: number[] };

/** One name for each line, at most. What is placed is added to `taken`. */
export function placeLineNames(
  lines: readonly NamedLine[],
  { screen, w, h }: MapOverlay,
  sizePx: number,
  taken: LabelBox[],
): PlacedLineName[] {
  const runsOf = lines.map(({ points }) =>
    copiesOf(points, screen).map((shift): Run => {
      const run: Run = { xs: [], ys: [], along: [] };
      for (let i = 0; i < points.length; i += 2) {
        const x = screen.x(points[i]!) + shift;
        const y = screen.y(points[i + 1]!);
        const last = run.xs.length - 1;
        run.along.push(
          last < 0 ? 0 : run.along[last]! + Math.hypot(x - run.xs[last]!, y - run.ys[last]!),
        );
        run.xs.push(x);
        run.ys.push(y);
      }
      return run;
    }),
  );
  const allRuns = runsOf.flat();

  return lines.flatMap(({ name, side, nearLatDeg }, line) => {
    const lengthPx = name.length * MAP_LABEL_CHARACTER_EM * sizePx;
    const marginPx = MARGIN_EM * sizePx;
    if (lengthPx === 0) return [];
    for (const { run, at } of placesAlong(runsOf[line]!, screen.y(nearLatDeg), h, sizePx * STEP_EM)) {
      const placed = beside(run, at, lengthPx, side === "right" ? 1 : -1, sizePx);
      if (placed === null) continue;
      const boxes = boxesAlong(placed, lengthPx, sizePx);
      const isInView = boxes.every(
        ({ left, right, top, bottom }) =>
          left >= marginPx && right <= w - marginPx && top >= marginPx && bottom <= h - marginPx,
      );
      if (!isInView || allRuns.some((other) => isCrossed(other, boxes))) continue;
      // The boxes of one name touch, so they are all held against the others before they are added.
      if (!boxes.every((box) => hasRoom(box, taken, sizePx * CLEAR_EM))) continue;
      taken.push(...boxes);
      return [{ line, name, ...placed }];
    }
    return [];
  });
}

/** How far along the runs a name may be, from the best place outward. */
function placesAlong(
  runs: readonly Run[],
  bestY: number,
  heightPx: number,
  stepPx: number,
): { run: Run; at: number; off: number }[] {
  const places: { run: Run; at: number; off: number }[] = [];
  const wanted = Math.max(0, Math.min(heightPx, bestY));
  for (const run of runs) {
    const total = run.along[run.along.length - 1]!;
    // Counted from where the line has the best height, so that a name moves smoothly with its line.
    const start = nearestTo(run, wanted);
    for (let at = start - Math.floor(start / stepPx) * stepPx; at <= total; at += stepPx) {
      places.push({ run, at, off: Math.abs(pointAt(run, at).y - wanted) });
    }
  }
  return places.sort((a, b) => a.off - b.off);
}

/** How far along a run its height is nearest to the one wanted. */
function nearestTo({ ys, along }: Run, y: number): number {
  let best = { off: Infinity, at: 0 };
  for (let i = 1; i < ys.length; i++) {
    const [from, to] = [ys[i - 1]!, ys[i]!];
    const part = from === to ? 0 : Math.max(0, Math.min(1, (y - from) / (to - from)));
    const off = Math.abs(from + (to - from) * part - y);
    if (off < best.off - 1e-6) {
      best = { off, at: along[i - 1]! + (along[i]! - along[i - 1]!) * part };
    }
  }
  return best.at;
}

function pointAt({ xs, ys, along }: Run, at: number): { x: number; y: number } {
  let low = 0;
  let high = along.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (along[middle]! <= at) low = middle;
    else high = middle;
  }
  const length = along[high]! - along[low]!;
  const part = length > 0 ? (at - along[low]!) / length : 0;
  return {
    x: xs[low]! + (xs[high]! - xs[low]!) * part,
    y: ys[low]! + (ys[high]! - ys[low]!) * part,
  };
}

/** Null where the line ends too soon or bends too much. */
function beside(
  run: Run,
  at: number,
  lengthPx: number,
  side: 1 | -1,
  sizePx: number,
): Place | null {
  if (at < lengthPx / 2 || at > run.along[run.along.length - 1]! - lengthPx / 2) return null;
  const from = pointAt(run, at - lengthPx / 2);
  const middle = pointAt(run, at);
  const to = pointAt(run, at + lengthPx / 2);
  const chord = Math.hypot(to.x - from.x, to.y - from.y);
  if (chord < lengthPx / 2) return null;
  const dx = (to.x - from.x) / chord;
  const dy = (to.y - from.y) / chord;
  // To the right of the way the line goes, with y downward.
  const right = { x: -dy, y: dx };
  const bend = (middle.x - (from.x + to.x) / 2) * right.x + (middle.y - (from.y + to.y) / 2) * right.y;
  if (Math.abs(bend) > MOST_BEND_EM * sizePx) return null;
  const off = side * (BESIDE_EM * sizePx);
  const angle = Math.atan2(dy, dx);
  return {
    x: middle.x + right.x * off,
    y: middle.y + right.y * off,
    // Never upside down; upright ones read from the bottom to the top.
    rotationRad: angle >= Math.PI / 2 ? angle - Math.PI : angle < -Math.PI / 2 ? angle + Math.PI : angle,
  };
}

/** Square boxes one after another, for what a turned name covers. */
function boxesAlong(
  { x, y, rotationRad }: Place,
  lengthPx: number,
  sizePx: number,
): LabelBox[] {
  const count = Math.max(1, Math.ceil(lengthPx / sizePx));
  return Array.from({ length: count }, (_, i) => {
    const off = ((i + 0.5) / count - 0.5) * lengthPx;
    const cx = x + Math.cos(rotationRad) * off;
    const cy = y + Math.sin(rotationRad) * off;
    const half = sizePx / 2;
    return { left: cx - half, right: cx + half, top: cy - half, bottom: cy + half };
  });
}

/** Whether a line goes through the middle of the boxes. */
function isCrossed({ xs, ys }: Run, boxes: readonly LabelBox[]): boolean {
  // The boxes are no further apart than they are wide, so nothing passes between them.
  const reach = (boxes[0]!.right - boxes[0]!.left) * 0.52;
  for (let i = 1; i < xs.length; i++) {
    const [ax, ay, bx, by] = [xs[i - 1]!, ys[i - 1]!, xs[i]!, ys[i]!];
    for (const box of boxes) {
      const cx = (box.left + box.right) / 2;
      const cy = (box.top + box.bottom) / 2;
      if (
        cx < Math.min(ax, bx) - reach ||
        cx > Math.max(ax, bx) + reach ||
        cy < Math.min(ay, by) - reach ||
        cy > Math.max(ay, by) + reach
      ) {
        continue;
      }
      const length2 = (bx - ax) ** 2 + (by - ay) ** 2;
      const part =
        length2 > 0
          ? Math.max(0, Math.min(1, ((cx - ax) * (bx - ax) + (cy - ay) * (by - ay)) / length2))
          : 0;
      if (Math.hypot(cx - ax - (bx - ax) * part, cy - ay - (by - ay) * part) < reach) return true;
    }
  }
  return false;
}
