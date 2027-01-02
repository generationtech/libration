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
/** Small glowing cones where volcanoes erupt, in equirectangular scene space. */

import type { VolcanoesPayload } from "../../layers/volcanoesPayload";
import { createMapInk, mapTextItem } from "./mapItems";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPathDescriptor } from "./pathTypes";
import { copiesNearView, pinNameBoxes } from "./pinNameBoxes";
import { placePointLabels } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

/** From the middle of the cone to its foot. */
const CONE_EM = 0.44;
const CRATER_EM = 0.13;
const GLOW_EM = 1.5;
/** A resting one is small, and grows a little with the map. */
const RESTING_EM = 0.17;
const RESTING_LARGEST_EM = 0.32;
const RESTING_GROWTH = 0.35;
const RESTING_COLOR = "#d8cdbf";
const RESTING_ALPHA = 0.8;
/** Drawing a path takes longer than its shapes do one by one, once there are thousands in it. */
const SHAPES_PER_PATH = 50;
const GLOW_ALPHA = 0.5;
const CONE_ALPHA = 0.98;
/** Not that of the cones, which is too deep to read small names in. */
const NAME_COLOR = "#ffe9df";
const NAME_ALPHA = 0.95;
const NAME_MARGIN_EM = 0.5;

export function buildVolcanoesRenderPlan(options: MapOverlayOptions<VolcanoesPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, w, h, opacity, labelSizePx: sizePx } = overlay;
  const { eruptions, resting, pinNames, presentation } = options.payload;
  const conePx = sizePx * CONE_EM;
  const points = eruptions.flatMap(({ lonDeg, latDeg, name }) =>
    copiesNearView(screen, lonDeg, w).map((x) => ({ x, y: screen.y(latDeg), text: name })),
  );
  const names = presentation.showLabels
    ? placePointLabels(points, pinNameBoxes(pinNames, screen, w), {
        sizePx,
        pointRadiusPx: conePx,
        marginPx: sizePx * NAME_MARGIN_EM,
        allPointsDrawn: true,
      })
    : [];
  const ink = createMapInk(presentation.color, opacity);
  const nameInk = createMapInk(NAME_COLOR, opacity);
  const glowPx = sizePx * GLOW_EM;
  const restingPx =
    sizePx *
    Math.min(RESTING_LARGEST_EM, RESTING_EM * (screen.worldWidthPx / w) ** RESTING_GROWTH);
  const restingPoints = resting.flatMap(({ lonDeg, latDeg }) => {
    const y = screen.y(latDeg);
    return y < -restingPx || y > h + restingPx
      ? []
      : copiesNearView(screen, lonDeg, w).map((x) => ({ x, y }));
  });
  return {
    items: [
      // Under everything else of the layer, so that those that erupt stand out.
      ...smallCones(restingPoints, restingPx, {
        fill: createMapInk(RESTING_COLOR, opacity)(RESTING_ALPHA),
        stroke: `rgba(20, 14, 10, ${0.7 * opacity})`,
        strokeWidthPx: Math.max(0.8, sizePx * 0.06),
      }),
      ...points.map(({ x, y }): RenderPlan["items"][number] => ({
        kind: "radialGradientFill",
        x0: x,
        y0: y,
        r0: 0,
        x1: x,
        y1: y,
        r1: glowPx,
        stops: [
          { offset: 0, color: ink(GLOW_ALPHA) },
          { offset: 0.45, color: ink(GLOW_ALPHA * 0.4) },
          { offset: 1, color: ink(0) },
        ],
        clipCx: x,
        clipCy: y,
        clipR: glowPx,
      })),
      ...points.map(({ x, y }) =>
        createDescriptorPathItem({
          pathDescriptor: cone(x, y, conePx, sizePx * CRATER_EM),
          fill: ink(CONE_ALPHA),
          stroke: `rgba(24, 6, 2, ${0.8 * opacity})`,
          strokeWidthPx: Math.max(1, sizePx * 0.09),
        }),
      ),
      ...names.map(({ labelX, labelY, text, align }) =>
        mapTextItem(
          { x: labelX, y: labelY },
          text,
          { fill: nameInk(NAME_ALPHA), sizePx, opacity, align },
        ),
      ),
    ],
  };
}

/** A mountain with its top cut off, as wide as it is high. */
type Point = { readonly x: number; readonly y: number };

function smallCones(
  points: readonly Point[],
  radiusPx: number,
  paint: { readonly fill: string; readonly stroke: string; readonly strokeWidthPx: number },
): RenderPlan["items"][number][] {
  const items: RenderPlan["items"][number][] = [];
  for (let from = 0; from < points.length; from += SHAPES_PER_PATH) {
    const path = createPathBuilder();
    for (const { x, y } of points.slice(from, from + SHAPES_PER_PATH)) {
      addCone(path, x, y, radiusPx, 0);
    }
    items.push(createDescriptorPathItem({ pathDescriptor: path.build(), ...paint }));
  }
  return items;
}

function cone(x: number, y: number, radiusPx: number, craterPx: number): RenderPathDescriptor {
  const path = createPathBuilder();
  addCone(path, x, y, radiusPx, craterPx);
  return path.build();
}

function addCone(
  path: ReturnType<typeof createPathBuilder>,
  x: number,
  y: number,
  radiusPx: number,
  craterPx: number,
): void {
  path.moveTo(x - radiusPx * 1.1, y + radiusPx);
  path.lineTo(x - craterPx, y - radiusPx);
  path.lineTo(x + craterPx, y - radiusPx);
  path.lineTo(x + radiusPx * 1.1, y + radiusPx);
  path.closePath();
}
