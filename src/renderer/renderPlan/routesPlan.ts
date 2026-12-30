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

/** Routes in equirectangular scene space, each with its name and length beside it. */

import { parseCssColorToRgba8888 } from "../../color/contrastForegroundOnCssBackground";
import type { MapLine } from "../../core/mapLine";
import type { MapRoute, RoutesPayload } from "../../layers/routesPayload";
import { circlePathDescriptor } from "./circlePath2D";
import { createMapInk, MAP_LABEL_CHARACTER_EM, mapLineItems, mapTextItem } from "./mapItems";
import { openMapOverlay, type MapOverlay, type MapOverlayOptions } from "./mapOverlay";
import { createDescriptorPathItem } from "./pathItemFactories";
import { copiesNearView, pinNameBoxes } from "./pinNameBoxes";
import type { LabelBox } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

const LINE_ALPHA = 0.9;
const LABEL_ALPHA = 0.95;
const STOP_RADIUS_EM = 0.2;
/** How far along a route its label may be, the best place first. */
const LABEL_AT = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74];
const LABEL_GAP_EM = 0.45;
/** Text is thinner than it looks as a line, so it is this much paler. */
const LABEL_PALER = 0.45;
/** The clock and the toolbar lie over the foot of the map. */
const LABELS_DOWN_TO = 0.87;

export function buildRoutesRenderPlan(options: MapOverlayOptions<RoutesPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, w, h, opacity, widthPx, labelSizePx } = overlay;
  const { routes, pinNames, presentation } = options.payload;
  const ink = createMapInk(presentation.strokeColor, opacity);
  const labelInk = createMapInk(paler(presentation.strokeColor), opacity);
  const labels: { x: number; y: number; text: string }[] = [];
  if (presentation.showLabels) {
    const taken = pinNameBoxes(pinNames, screen, w);
    const linePoints = routes.flatMap(({ line }) => pointsInView(line, overlay));
    for (const route of routes) {
      const label = placeRouteLabel(route, overlay, taken, linePoints);
      if (label) {
        taken.push(label.box);
        labels.push({ ...label, text: route.text });
      }
    }
  }
  return {
    items: [
      ...mapLineItems(
        routes.map(({ line }) => line),
        screen,
        h,
        { ink, alpha: LINE_ALPHA, widthPx, opacity },
      ),
      ...routes
        .flatMap(({ stops }) => stops)
        .flatMap(({ lonDeg, latDeg }) =>
          copiesNearView(screen, lonDeg, w).map((x) =>
            createDescriptorPathItem({
              pathDescriptor: circlePathDescriptor(
                x,
                screen.y(latDeg),
                labelSizePx * STOP_RADIUS_EM,
              ),
              fill: ink(1),
            }),
          ),
        ),
      ...labels.map(({ x, y, text }) =>
        mapTextItem({ x, y }, text, { fill: labelInk(LABEL_ALPHA), sizePx: labelSizePx, opacity }),
      ),
    ],
  };
}

function paler(css: string): string {
  const { r, g, b } = parseCssColorToRgba8888(css) ?? { r: 255, g: 255, b: 255 };
  const [red, green, blue] = [r, g, b].map((c) => Math.round(c + (255 - c) * LABEL_PALER));
  return `rgb(${red}, ${green}, ${blue})`;
}

function pointsInView({ lonLat, bounds }: MapLine, { screen, w }: MapOverlay): [number, number][] {
  const points = lonLat[0]!;
  return screen.copies(bounds.west, bounds.east).flatMap((shift) =>
    Array.from({ length: points.length / 2 }, (_, i): [number, number] => [
      screen.x(points[i * 2]!) + shift,
      screen.y(points[i * 2 + 1]!),
    ]).filter(([x]) => x >= 0 && x <= w),
  );
}

/**
 * The first place along the route where the label is in view and on nothing else. It goes on the side of the
 * nearer pole, since the shortest way bends that way and so away from the label, or else on the other.
 */
function placeRouteLabel(
  { line, text }: MapRoute,
  { screen, w, h, labelSizePx }: MapOverlay,
  taken: readonly LabelBox[],
  linePoints: readonly (readonly [number, number])[],
): { x: number; y: number; box: LabelBox } | null {
  const points = line.lonLat[0]!;
  const last = points.length / 2 - 1;
  const halfWidth = (text.length * MAP_LABEL_CHARACTER_EM * labelSizePx) / 2;
  const halfHeight = labelSizePx * 0.62;
  for (const at of LABEL_AT) {
    const i = Math.min(last - 1, Math.floor(last * at));
    const lon = points[i * 2]!;
    const lat = points[i * 2 + 1]!;
    const dx = points[i * 2 + 2]! - lon;
    const dy = lat - points[i * 2 + 3]!;
    const length = Math.hypot(dx, dy) || 1;
    // Of the two ways straight off the line, the one up the screen.
    const nx = (dy / length) * (dx >= 0 ? 1 : -1);
    const ny = -Math.abs(dx) / length;
    const offPx =
      halfWidth * Math.abs(nx) + halfHeight * Math.abs(ny) + labelSizePx * LABEL_GAP_EM;
    for (const side of lat >= 0 ? [1, -1] : [-1, 1]) {
      const y = screen.y(lat) + side * ny * offPx;
      for (const shift of screen.copies(lon, lon)) {
        const x = screen.x(lon) + shift + side * nx * offPx;
        const box = {
          left: x - halfWidth,
          right: x + halfWidth,
          top: y - halfHeight,
          bottom: y + halfHeight,
        };
        const isInView = box.left >= 0 && box.right <= w && box.top >= 0 && box.bottom <= h * LABELS_DOWN_TO;
        const isFree =
          taken.every(
            (other) =>
              other.left >= box.right ||
              other.right <= box.left ||
              other.top >= box.bottom ||
              other.bottom <= box.top,
          ) &&
          linePoints.every(
            ([px, py]) => px < box.left || px > box.right || py < box.top || py > box.bottom,
          );
        if (isInView && isFree) {
          return { x, y, box };
        }
      }
    }
  }
  return null;
}
