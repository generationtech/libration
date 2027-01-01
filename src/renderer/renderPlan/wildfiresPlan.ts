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

import { shownFires } from "../../core/wildfires";
import type { WildfiresPayload } from "../../layers/wildfiresPayload";
import { createMapInk } from "./mapItems";
import { type MapOverlay, type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import { copiesNearView } from "./pinNameBoxes";
import type { RenderPlan } from "./renderPlanTypes";

/** Of a fire of 1 MW on the whole world, in multiples of the text size. */
const RADIUS_EM = 0.034;
/** A fire ten times as strong is a bit more than twice as wide. */
const GROWTH_WITH_POWER = 0.36;
const GROWTH_WITH_MAP = 0.3;
const LARGEST_EM = 0.62;

const EMBER_COLOR = "#ffe3a0";
const EMBER_FROM_MW = 150;
const EMBER_SCALE = 0.45;
const GLOW_FROM_MW = 1000;
const GLOW_SCALE = 2.3;
const GLOW_ALPHA = 0.2;
const EDGE_ALPHA = 0.55;
const EDGE_PX = 0.8;

/** Drawing a path takes longer than its shapes do one by one, once there are thousands in it. */
const SHAPES_PER_PATH = 50;
/** So few are drawn as quickly as a picture of them. */
const DRAWN_ANEW_UP_TO = 500;

/** The last plan for each set of sightings. The same fires are drawn for ten minutes of time. */
const lastPlans = new WeakMap<
  WildfiresPayload["sightings"],
  { view: string; presentation: WildfiresPayload["presentation"]; plan: RenderPlan }
>();

export function buildWildfiresRenderPlan(options: MapOverlayOptions<WildfiresPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { sightings, untilMs, presentation } = options.payload;
  const { w, h, opacity, screen } = overlay;
  const view = [untilMs, w, h, opacity, screen.x(0), screen.y(0), screen.pxPerDeg].join();
  const last = lastPlans.get(sightings);
  if (last?.view === view && last.presentation === presentation) {
    return last.plan;
  }
  const plan = drawFires(options.payload, overlay);
  lastPlans.set(sightings, { view, presentation, plan });
  return plan;
}

type Disc = { readonly x: number; readonly y: number; readonly r: number };

function drawFires(
  { sightings, untilMs, presentation }: WildfiresPayload,
  { screen, w, h, opacity, labelSizePx: sizePx }: MapOverlay,
): RenderPlan {
  const { color, strongOnly } = presentation;
  const perMw = sizePx * RADIUS_EM * (screen.worldWidthPx / w) ** GROWTH_WITH_MAP;
  const edges: Disc[] = [];
  const glows: Disc[] = [];
  const fires: Disc[] = [];
  const embers: Disc[] = [];
  // The strongest come first, and are drawn last.
  for (const { lonDeg, latDeg, powerMw } of [
    ...shownFires(sightings, untilMs, strongOnly, screen.pxPerDeg),
  ].reverse()) {
    const y = screen.y(latDeg);
    const r = Math.min(sizePx * LARGEST_EM, perMw * Math.max(1, powerMw) ** GROWTH_WITH_POWER);
    if (y < -r * GLOW_SCALE || y > h + r * GLOW_SCALE) {
      continue;
    }
    for (const x of copiesNearView(screen, lonDeg, w)) {
      edges.push({ x, y, r: r + EDGE_PX });
      fires.push({ x, y, r });
      if (powerMw >= GLOW_FROM_MW) glows.push({ x, y, r: r * GLOW_SCALE });
      if (powerMw >= EMBER_FROM_MW) embers.push({ x, y, r: r * EMBER_SCALE });
    }
  }
  const ink = createMapInk(color, opacity);
  return {
    isKept: fires.length > DRAWN_ANEW_UP_TO,
    items: [
      ...discs(glows, ink(GLOW_ALPHA)),
      ...discs(edges, `rgba(20, 5, 0, ${EDGE_ALPHA * opacity})`),
      ...discs(fires, ink(0.95)),
      ...discs(embers, createMapInk(EMBER_COLOR, opacity)(0.95)),
    ],
  };
}

function discs(all: readonly Disc[], fill: string): RenderPlan["items"][number][] {
  const items: RenderPlan["items"][number][] = [];
  for (let from = 0; from < all.length; from += SHAPES_PER_PATH) {
    const path = createPathBuilder();
    for (const { x, y, r } of all.slice(from, from + SHAPES_PER_PATH)) {
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, Math.PI * 2);
      path.closePath();
    }
    items.push(createDescriptorPathItem({ pathDescriptor: path.build(), fill }));
  }
  return items;
}
