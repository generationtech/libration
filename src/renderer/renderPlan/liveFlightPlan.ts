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
/** The watched flight: the way it came, the aircraft turned the way it flies, and its name. */

import { featureLabelSizePx } from "../../config/sceneLabelStyle";
import type { LiveFlightPayload } from "../../layers/liveFlightPayload";
import { circlePathDescriptor } from "./circlePath2D";
import { createMapInk, mapCreditItem, mapLineItems, mapTextItem } from "./mapItems";
import { type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPathDescriptor } from "./pathTypes";
import { copiesNearView, pinNameBoxes } from "./pinNameBoxes";
import { type LabelBox, placePointLabels } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

const COLOR = "#ffd98a";
const TRACK_ALPHA = 0.9;
const GUESSED_ALPHA = 0.8;
const TRACK_WIDTH = 1.25;
/** It crosses deserts and snow as pale as itself. */
const CASING_ALPHA = 0.8;
const DASH_EM = 0.55;
const NAME_MARGIN_EM = 0.5;
/** From the middle of the aircraft to its nose, in multiples of the text size. */
const GLYPH_RADIUS_EM = 1.05;
const LOST_ALPHA = 0.6;
/** Half the text size apart: as far as a name reaches. */
const BOXES_BEHIND = 12;

/** An airliner from above, pointing up, one unit from its middle to its nose. Its right side only. */
const HALF_AIRCRAFT: readonly (readonly [x: number, y: number])[] = [
  [0, -1],
  [0.09, -0.86],
  [0.12, -0.62],
  [0.12, -0.26],
  [0.94, 0.3],
  [0.94, 0.45],
  [0.12, 0.22],
  [0.09, 0.62],
  [0.36, 0.84],
  [0.36, 0.96],
  [0, 0.86],
];
const OUTLINE = [
  ...HALF_AIRCRAFT,
  ...HALF_AIRCRAFT.slice(1, -1)
    .reverse()
    .map(([x, y]) => [-x, y] as const),
];

export function flightGlyphRadiusPx(viewportWidthPx: number): number {
  return featureLabelSizePx(viewportWidthPx) * GLYPH_RADIUS_EM;
}

export function buildLiveFlightRenderPlan(
  options: MapOverlayOptions<LiveFlightPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, w, h, opacity, widthPx, labelSizePx: sizePx } = overlay;
  const { label, position, track, credit, creditRow, pinNames } = options.payload;
  const ink = createMapInk(COLOR, opacity);
  const line = { ink, widthPx: widthPx * TRACK_WIDTH, opacity, casingAlpha: CASING_ALPHA };
  const radiusPx = flightGlyphRadiusPx(w);
  const y = screen.y(position.latDeg);
  const points = copiesNearView(screen, position.lonDeg, w).map((x) => ({
    x,
    y,
    text: position.isLost ? `${label} (last heard)` : label,
  }));
  const angle = screenHeading(position.headingDeg, position.latDeg);
  const trackBoxes = points.flatMap((point) => boxesBehind(point, angle, sizePx));
  const names = placePointLabels(points, [...pinNameBoxes(pinNames, screen, w), ...trackBoxes], {
    sizePx,
    pointRadiusPx: radiusPx,
    marginPx: sizePx * NAME_MARGIN_EM,
    allPointsDrawn: true,
  });
  const alpha = position.isLost ? LOST_ALPHA : 1;
  return {
    items: [
      ...mapLineItems(track.guessed, screen, h, {
        ...line,
        alpha: GUESSED_ALPHA,
        dashPx: sizePx * DASH_EM,
      }),
      ...mapLineItems(track.heard, screen, h, { ...line, alpha: TRACK_ALPHA }),
      ...points.map((point) =>
        createDescriptorPathItem({
          pathDescriptor:
            angle === null
              ? circlePathDescriptor(point.x, point.y, radiusPx * 0.4)
              : aircraftPath(point, radiusPx, angle),
          fill: ink(alpha),
          stroke: `rgba(8, 12, 20, ${0.85 * opacity})`,
          strokeWidthPx: 1.4,
        }),
      ),
      ...names.map(({ labelX, labelY, text, align }) =>
        mapTextItem({ x: labelX, y: labelY }, text, { fill: ink(1), sizePx, opacity, align }),
      ),
      mapCreditItem(credit, w, { ink, labelSizePx: sizePx, opacity, row: creditRow }),
    ],
  };
}

/** Along the last of the track, for the name to keep off. */
function boxesBehind(at: { x: number; y: number }, angle: number | null, sizePx: number): LabelBox[] {
  if (angle === null) {
    return [];
  }
  return Array.from({ length: BOXES_BEHIND }, (_, i) => {
    const px = (i + 1) * sizePx * 0.5;
    const x = at.x - Math.sin(angle) * px;
    const y = at.y + Math.cos(angle) * px;
    return { left: x - 1, right: x + 1, top: y - 1, bottom: y + 1 };
  });
}

/** Clockwise from up, in radians. The map stretches east and west away from the equator, and headings with it. */
function screenHeading(headingDeg: number | null, latDeg: number): number | null {
  if (headingDeg === null) {
    return null;
  }
  const heading = (headingDeg * Math.PI) / 180;
  const stretch = 1 / Math.max(0.01, Math.cos((latDeg * Math.PI) / 180));
  return Math.atan2(Math.sin(heading) * stretch, Math.cos(heading));
}

function aircraftPath(
  at: { x: number; y: number },
  radiusPx: number,
  angle: number,
): RenderPathDescriptor {
  const path = createPathBuilder();
  const cos = Math.cos(angle) * radiusPx;
  const sin = Math.sin(angle) * radiusPx;
  OUTLINE.forEach(([x, y], i) => {
    const to = [at.x + x * cos - y * sin, at.y + x * sin + y * cos] as const;
    if (i === 0) {
      path.moveTo(...to);
    } else {
      path.lineTo(...to);
    }
  });
  path.closePath();
  return path.build();
}
