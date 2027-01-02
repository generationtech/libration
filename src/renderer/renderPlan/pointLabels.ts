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

/** Finds room for names beside points on the map. */

import { MAP_LABEL_CHARACTER_EM } from "./mapItems";

export type LabelBox = {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
};

export function hasRoom(box: LabelBox, taken: readonly LabelBox[], clearPx: number): boolean {
  return taken.every(
    (other) =>
      other.left > box.right + clearPx ||
      other.right < box.left - clearPx ||
      other.top > box.bottom + clearPx ||
      other.bottom < box.top - clearPx,
  );
}

/** Adds a box to what is taken, or is false when something is already there. */
export function takeRoom(box: LabelBox, taken: LabelBox[], clearPx: number): boolean {
  const isFree = hasRoom(box, taken, clearPx);
  if (isFree) {
    taken.push(box);
  }
  return isFree;
}

export type LabelledPoint = { readonly x: number; readonly y: number; readonly text: string };

export type PlacedPoint<P extends LabelledPoint> = P & {
  /** Where the name starts, ends, or has its middle, by `align`. */
  readonly labelX: number;
  readonly labelY: number;
  readonly align: "left" | "right" | "center";
};

const CELL_PX = 64;

/**
 * The points whose names have room, taken in the order given. A name goes to the right of its point, or, if
 * that is not free, to the left, below, or above. A point goes with its name: neither is on another point or
 * name, nor on what is already `taken`. With `allPointsDrawn` the points are there with or without their names,
 * so names keep clear of them all.
 */
export function placePointLabels<P extends LabelledPoint>(
  points: readonly P[],
  taken: readonly LabelBox[],
  {
    sizePx,
    pointRadiusPx,
    marginPx,
    allPointsDrawn = false,
  }: {
    sizePx: number;
    pointRadiusPx: number;
    /** Between one name and the next. */
    marginPx: number;
    allPointsDrawn?: boolean;
  },
): PlacedPoint<P>[] {
  const cells = new Map<string, LabelBox[]>();
  const cellsOf = ({ left, right, top, bottom }: LabelBox): string[] => {
    const keys: string[] = [];
    for (let i = Math.floor(left / CELL_PX); i <= Math.floor(right / CELL_PX); i++) {
      for (let k = Math.floor(top / CELL_PX); k <= Math.floor(bottom / CELL_PX); k++) {
        keys.push(`${i},${k}`);
      }
    }
    return keys;
  };
  const take = (box: LabelBox): void => {
    for (const key of cellsOf(box)) {
      const boxes = cells.get(key);
      if (boxes) {
        boxes.push(box);
      } else {
        cells.set(key, [box]);
      }
    }
  };
  const isFree = (box: LabelBox, sideMarginPx: number, own?: LabelBox): boolean => {
    const wide = { ...box, left: box.left - sideMarginPx, right: box.right + sideMarginPx };
    return cellsOf(wide).every((key) =>
      (cells.get(key) ?? []).every(
        (other) =>
          other === own ||
          other.left >= wide.right ||
          other.right <= wide.left ||
          other.top >= wide.bottom ||
          other.bottom <= wide.top,
      ),
    );
  };
  const boxAround = ({ x, y }: LabelledPoint): LabelBox => ({
    left: x - pointRadiusPx,
    right: x + pointRadiusPx,
    top: y - pointRadiusPx,
    bottom: y + pointRadiusPx,
  });
  taken.forEach(take);
  const drawn = allPointsDrawn ? points.map(boxAround) : [];
  drawn.forEach(take);
  const placed: PlacedPoint<P>[] = [];
  const gapPx = pointRadiusPx + sizePx * 0.35;
  const halfHeightPx = sizePx * 0.62;
  const offsetPx = pointRadiusPx + sizePx * 0.7;
  for (const [i, point] of points.entries()) {
    const { x, y, text } = point;
    const own = drawn[i];
    const pointBox = own ?? boxAround(point);
    if (!own && !isFree(pointBox, 0)) {
      continue;
    }
    const widthPx = text.length * MAP_LABEL_CHARACTER_EM * sizePx;
    const boxFrom = (left: number, labelY: number): LabelBox => ({
      left,
      right: left + widthPx,
      top: labelY - halfHeightPx,
      bottom: labelY + halfHeightPx,
    });
    const ways = [
      { align: "left", labelX: x + gapPx, labelY: y, box: boxFrom(x + gapPx, y) },
      { align: "right", labelX: x - gapPx, labelY: y, box: boxFrom(x - gapPx - widthPx, y) },
      ...[y + offsetPx, y - offsetPx].map((labelY) => ({
        align: "center" as const,
        labelX: x,
        labelY,
        box: boxFrom(x - widthPx / 2, labelY),
      })),
    ] as const;
    const way = ways.find(({ box }) => isFree(box, marginPx, own));
    if (way) {
      if (!own) {
        take(pointBox);
      }
      take(way.box);
      placed.push({ ...point, labelX: way.labelX, labelY: way.labelY, align: way.align });
    }
  }
  return placed;
}
