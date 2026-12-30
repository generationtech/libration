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

/** Puts lines of the bundled maps on screen. */

import {
  sceneXFromIdentityX,
  sceneYFromIdentityY,
  identityYFromCanonicalLatitudeDeg,
  type SceneCamera,
} from "../../core/sceneCamera";
import { sceneFrameLongitudeDeg, type SceneReferenceFrame } from "../../core/sceneReferenceFrame";
import { MAP_LINE_DETAIL_DEG, type MapLine } from "../../core/mapLine";
import type { MapOutline } from "../../core/timeZoneMapOutline";
import { equirectXFromUnwrappedLon } from "./equirectSeamPath";
import type { PathBuilder } from "./pathBuilder";

export type MapScreen = {
  readonly pxPerDeg: number;
  readonly worldWidthPx: number;
  /** Of an unwrapped longitude, on the first copy of the world. */
  readonly x: (lonDeg: number) => number;
  readonly y: (latDeg: number) => number;
  /** How far to the right of the first copy each one is on which these longitudes are in view. */
  readonly copies: (westDeg: number, eastDeg: number) => number[];
};

/** The map is straight in both directions, so two places tell where all others are. */
export function createMapScreen(
  widthPx: number,
  heightPx: number,
  camera: SceneCamera,
  frame: SceneReferenceFrame,
): MapScreen {
  const xAt = (sceneLonDeg: number) =>
    sceneXFromIdentityX(equirectXFromUnwrappedLon(sceneLonDeg, widthPx), widthPx, camera);
  const yAt = (latDeg: number) =>
    sceneYFromIdentityY(identityYFromCanonicalLatitudeDeg(latDeg, heightPx, frame), heightPx, camera);
  const x0 = xAt(sceneFrameLongitudeDeg(0, frame));
  const pxPerDeg = (xAt(180) - xAt(0)) / 180;
  const y0 = yAt(0);
  const pxPerLatDeg = (yAt(-45) - y0) / 45;
  const worldWidthPx = pxPerDeg * 360;
  const x = (lonDeg: number) => x0 + lonDeg * pxPerDeg;
  return {
    pxPerDeg,
    worldWidthPx,
    x,
    y: (latDeg) => y0 - latDeg * pxPerLatDeg,
    copies: (westDeg, eastDeg) => {
      const first = Math.ceil(-x(eastDeg) / worldWidthPx);
      const last = Math.floor((widthPx - x(westDeg)) / worldWidthPx);
      return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => (first + i) * worldWidthPx);
    },
  };
}

/** The coarsest version of the lines that looks the same at this scale. */
export function mapLineDetail({ pxPerDeg }: MapScreen): number {
  let detail = 0;
  MAP_LINE_DETAIL_DEG.forEach((toleranceDeg, i) => {
    if (toleranceDeg * pxPerDeg <= 0.85) {
      detail = i;
    }
  });
  return detail;
}

/** Adds every part of the lines that may be in view. */
export function addMapLines(
  path: PathBuilder,
  lines: readonly MapLine[],
  screen: MapScreen,
  heightPx: number,
  dashPx = 0,
): void {
  const detail = mapLineDetail(screen);
  for (const line of lines) {
    const { west, east, north, south } = line.bounds;
    if (screen.y(south) < 0 || screen.y(north) > heightPx) {
      continue;
    }
    const points = line.lonLat[detail]!;
    for (const shift of screen.copies(west, east)) {
      const add = dashPx > 0 ? createDashes(path, dashPx) : path;
      for (let i = 0; i < points.length; i += 2) {
        const x = screen.x(points[i]!) + shift;
        const y = screen.y(points[i + 1]!);
        if (i === 0) {
          add.moveTo(x, y);
        } else {
          add.lineTo(x, y);
        }
      }
    }
  }
}

/** Adds every outline that may be in view, closed. To be filled, holes and all, as one path. */
export function addMapOutlines(
  path: PathBuilder,
  outlines: readonly MapOutline[],
  screen: MapScreen,
  heightPx: number,
): void {
  const detail = mapLineDetail(screen);
  for (const { steps, bounds } of outlines) {
    if (screen.y(bounds.south) < 0 || screen.y(bounds.north) > heightPx) {
      continue;
    }
    for (const shift of screen.copies(bounds.west, bounds.east)) {
      let isStarted = false;
      for (const { line, isReversed, shiftDeg } of steps) {
        const points = line.lonLat[detail]!;
        for (let i = 0; i < points.length; i += 2) {
          const at = isReversed ? points.length - 2 - i : i;
          const x = screen.x(points[at]! + shiftDeg) + shift;
          const y = screen.y(points[at + 1]!);
          if (!isStarted) {
            path.moveTo(x, y);
            isStarted = true;
          } else if (i > 0) {
            // The first point of a step is the last of the one before.
            path.lineTo(x, y);
          }
        }
      }
      if (isStarted) {
        path.closePath();
      }
    }
  }
}

/** A place on a line, and the way it goes there, as a step of one pixel. */
export type MapLineMark = {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
};

/** Calls `add` along the lines, each `gapPx` on screen. A line shorter than half of that gets none. */
export function addMapLineMarks(
  lines: readonly MapLine[],
  screen: MapScreen,
  { widthPx, heightPx, gapPx }: { widthPx: number; heightPx: number; gapPx: number },
  add: (mark: MapLineMark) => void,
): void {
  const detail = mapLineDetail(screen);
  for (const { lonLat, bounds } of lines) {
    if (screen.y(bounds.north) > heightPx || screen.y(bounds.south) < 0) {
      continue;
    }
    const points = lonLat[detail]!;
    const xs: number[] = [];
    const ys: number[] = [];
    let lengthPx = 0;
    for (let i = 0; i < points.length; i += 2) {
      xs.push(screen.x(points[i]!));
      ys.push(screen.y(points[i + 1]!));
      if (i > 0) {
        const k = i / 2;
        lengthPx += Math.hypot(xs[k]! - xs[k - 1]!, ys[k]! - ys[k - 1]!);
      }
    }
    const count = Math.round(lengthPx / gapPx);
    const shifts = screen.copies(bounds.west, bounds.east);
    let donePx = 0;
    let marked = 0;
    for (let k = 1; k < xs.length; k++) {
      const stepPx = Math.hypot(xs[k]! - xs[k - 1]!, ys[k]! - ys[k - 1]!);
      const dx = (xs[k]! - xs[k - 1]!) / stepPx;
      const dy = (ys[k]! - ys[k - 1]!) / stepPx;
      for (; marked < count; marked++) {
        const alongPx = ((marked + 0.5) * lengthPx) / count - donePx;
        if (!(alongPx <= stepPx)) {
          break;
        }
        const x = xs[k - 1]! + dx * alongPx;
        const y = ys[k - 1]! + dy * alongPx;
        for (const shift of shifts) {
          if (x + shift > -gapPx && x + shift < widthPx + gapPx && y > -gapPx && y < heightPx + gapPx) {
            add({ x: x + shift, y, dx, dy });
          }
        }
      }
      donePx += stepPx;
    }
  }
}

/** Draws a line as dashes with gaps as long as they are. The first starts where the line does. */
function createDashes(
  path: PathBuilder,
  dashPx: number,
): { moveTo: (x: number, y: number) => void; lineTo: (x: number, y: number) => void } {
  let from = { x: 0, y: 0 };
  let isDrawn = true;
  let leftPx = dashPx;
  return {
    moveTo: (x, y) => {
      from = { x, y };
      path.moveTo(x, y);
    },
    lineTo: (x, y) => {
      const lengthPx = Math.hypot(x - from.x, y - from.y);
      let donePx = 0;
      while (lengthPx - donePx > leftPx) {
        donePx += leftPx;
        const along = donePx / lengthPx;
        const at = { x: from.x + (x - from.x) * along, y: from.y + (y - from.y) * along };
        if (isDrawn) {
          path.lineTo(at.x, at.y);
        } else {
          path.moveTo(at.x, at.y);
        }
        isDrawn = !isDrawn;
        leftPx = dashPx;
      }
      leftPx -= lengthPx - donePx;
      if (isDrawn) {
        path.lineTo(x, y);
      }
      from = { x, y };
    },
  };
}
