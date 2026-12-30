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

/** Where the city pins and their names are, for other names to keep clear of. */

import type { DrawnPinNames } from "../../layers/cityLabelsPayload";
import { cityPinDiscRadiusPx, cityPinNameLabelScreenBox } from "../../layers/cityPinsPayload";
import type { MapScreen } from "./mapPaths";
import type { LabelBox } from "./pointLabels";

/** Names are placed this far outside the view too, so that the ones in view do not change as it moves. */
export const PLACED_OUTSIDE_VIEW_PX = 260;

export function pinNameBoxes(
  { pins, scale }: DrawnPinNames,
  screen: MapScreen,
  viewportWidthPx: number,
): LabelBox[] {
  return pins.flatMap(({ lonDeg, latDeg, name, hasTime }) =>
    copiesNearView(screen, lonDeg, viewportWidthPx).map((pinX) => {
      const pinY = screen.y(latDeg);
      const box = cityPinNameLabelScreenBox({ pinX, pinY, name, viewportWidthPx, scale });
      // With a second line both are centered on the pin together, each half its height further out.
      const extraPx = hasTime ? (box.bottom - box.top) * 0.55 : 0;
      return {
        left: pinX - cityPinDiscRadiusPx(viewportWidthPx, scale),
        right: box.right,
        top: box.top - extraPx,
        bottom: box.bottom + extraPx,
      };
    }),
  );
}

export function copiesNearView(screen: MapScreen, lonDeg: number, widthPx: number): number[] {
  const marginDeg = PLACED_OUTSIDE_VIEW_PX / screen.pxPerDeg;
  return screen
    .copies(lonDeg - marginDeg, lonDeg + marginDeg)
    .map((shift) => screen.x(lonDeg) + shift)
    .filter((x) => x > -PLACED_OUTSIDE_VIEW_PX && x < widthPx + PLACED_OUTSIDE_VIEW_PX);
}
