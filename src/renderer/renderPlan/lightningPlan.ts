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

/** Lightning as bolts, larger where there was more of it, that fade as it gets older. */

import { LIGHTNING_SHOWN_MINUTES, shownLightning } from "../../core/lightning";
import type { LightningPayload } from "../../layers/lightningPayload";
import { createMapInk } from "./mapItems";
import { type MapOverlay, type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import { copiesNearView } from "./pinNameBoxes";
import type { RenderPlan } from "./renderPlanTypes";

/** Half the height of the smallest and the largest bolt, in multiples of the text size. */
const SMALLEST_EM = 0.42;
const LARGEST_EM = 0.95;
const GROWTH_WITH_MAP = 0.2;

/** What is left of its color at the end of the time it is shown. */
const OLDEST_ALPHA = 0.25;
const EDGE_ALPHA = 0.6;
const EDGE_PX = 2;
const GLOW_FROM_STRENGTH = 0.35;
/** Discs in each other, so that the glow has no hard edge. */
const GLOW_SCALES = [2.1, 1.75, 1.4, 1.05];
const GLOW_ALPHA = 0.06;

/** A bolt one unit high above and below its middle. */
const BOLT: readonly (readonly [number, number])[] = [
  [0.28, -1],
  [-0.52, 0.14],
  [-0.06, 0.14],
  [-0.28, 1],
  [0.52, -0.2],
  [0.06, -0.2],
];

/** Drawing a path takes longer than its shapes do one by one, once there are thousands in it. */
const SHAPES_PER_PATH = 50;
/** So few are drawn as quickly as a picture of them. */
const DRAWN_ANEW_UP_TO = 500;

/** The last plan for each set of pictures. The same ones are drawn for five minutes of time. */
const lastPlans = new WeakMap<
  LightningPayload["pictures"],
  { view: string; presentation: LightningPayload["presentation"]; plan: RenderPlan }
>();

export function buildLightningRenderPlan(options: MapOverlayOptions<LightningPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { pictures, presentation } = options.payload;
  const { w, h, opacity, screen } = overlay;
  const view = [w, h, opacity, screen.x(0), screen.y(0), screen.pxPerDeg].join();
  const last = lastPlans.get(pictures);
  if (last?.view === view && last.presentation === presentation) {
    return last.plan;
  }
  const plan = drawBolts(options.payload, overlay);
  lastPlans.set(pictures, { view, presentation, plan });
  return plan;
}

type Bolt = { readonly x: number; readonly y: number; readonly r: number };
type Items = RenderPlan["items"][number][];

function drawBolts(
  { pictures, presentation }: LightningPayload,
  { screen, w, h, opacity, labelSizePx }: MapOverlay,
): RenderPlan {
  const sizePx = labelSizePx * (screen.worldWidthPx / w) ** GROWTH_WITH_MAP;
  const glows: Bolt[] = [];
  const byAge = new Map<number, Bolt[]>();
  // The newest come last, and are drawn over the others.
  for (const { lonDeg, latDeg, strength, minutesOld } of shownLightning(pictures, screen.pxPerDeg)) {
    const y = screen.y(latDeg);
    const r = sizePx * (SMALLEST_EM + (LARGEST_EM - SMALLEST_EM) * strength);
    const reach = r * GLOW_SCALES[0]!;
    if (y < -reach || y > h + reach) {
      continue;
    }
    for (const x of copiesNearView(screen, lonDeg, w)) {
      const bolts = byAge.get(minutesOld) ?? [];
      byAge.set(minutesOld, bolts);
      bolts.push({ x, y, r });
      if (minutesOld === 0 && strength >= GLOW_FROM_STRENGTH) glows.push({ x, y, r });
    }
  }
  const ink = createMapInk(presentation.color, opacity);
  const items: Items = GLOW_SCALES.flatMap((scale) => discs(glows, scale, ink(GLOW_ALPHA)));
  let count = 0;
  for (const [minutesOld, bolts] of byAge) {
    const alpha = 1 - (1 - OLDEST_ALPHA) * (minutesOld / LIGHTNING_SHOWN_MINUTES);
    items.push(...boltItems(bolts, ink(alpha), `rgba(20, 12, 40, ${EDGE_ALPHA * alpha * opacity})`));
    count += bolts.length;
  }
  return { isKept: count > DRAWN_ANEW_UP_TO, items };
}

function discs(all: readonly Bolt[], scale: number, fill: string): Items {
  return inParts(all, (path, { x, y, r }) => {
    path.moveTo(x + r * scale, y);
    path.arc(x, y, r * scale, 0, Math.PI * 2);
  }).map((pathDescriptor) => createDescriptorPathItem({ pathDescriptor, fill }));
}

function boltItems(bolts: readonly Bolt[], fill: string, edge: string): Items {
  const parts = inParts(bolts, (path, { x, y, r }) => {
    for (const [i, [dx, dy]] of BOLT.entries()) {
      if (i === 0) path.moveTo(x + dx * r, y + dy * r);
      else path.lineTo(x + dx * r, y + dy * r);
    }
  });
  return parts.flatMap((pathDescriptor) => [
    createDescriptorPathItem({ pathDescriptor, stroke: edge, strokeWidthPx: EDGE_PX }),
    createDescriptorPathItem({ pathDescriptor, fill }),
  ]);
}

function inParts(
  all: readonly Bolt[],
  add: (path: ReturnType<typeof createPathBuilder>, bolt: Bolt) => void,
): ReturnType<ReturnType<typeof createPathBuilder>["build"]>[] {
  const parts: ReturnType<ReturnType<typeof createPathBuilder>["build"]>[] = [];
  for (let from = 0; from < all.length; from += SHAPES_PER_PATH) {
    const path = createPathBuilder();
    for (const bolt of all.slice(from, from + SHAPES_PER_PATH)) {
      add(path, bolt);
      path.closePath();
    }
    parts.push(path.build());
  }
  return parts;
}
