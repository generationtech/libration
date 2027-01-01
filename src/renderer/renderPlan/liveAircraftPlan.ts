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
/** Thousands of aircraft: darts on the whole world, their own shapes close up, and names where there is room. */

import type { LiveAircraft } from "../../core/liveAircraft";
import type { LiveAircraftPayload } from "../../layers/liveAircraftPayload";
import type { AircraftKind } from "../../relay/relayApi";
import {
  AIRLINER,
  type AircraftShape,
  addTurnedShape,
  DART,
  DIAMOND,
  HELICOPTER,
  LIGHT_AIRCRAFT,
  screenHeading,
} from "./aircraftShapes";
import { createMapInk, mapCreditItem, mapTextItem } from "./mapItems";
import { type MapOverlay, type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import { pinNameBoxes } from "./pinNameBoxes";
import { type LabelledPoint, placePointLabels } from "./pointLabels";
import type { RenderPathDescriptor } from "./pathTypes";
import type { RenderPlan } from "./renderPlanTypes";

/** By altitude: warm near the ground, pale where airliners cruise. */
const BANDS: readonly { readonly belowFt: number; readonly color: string }[] = [
  { belowFt: 10_000, color: "#ffa04a" },
  { belowFt: 28_000, color: "#ffd98a" },
  { belowFt: Infinity, color: "#f2f6ff" },
];
/** Of one whose altitude is not known. */
const MIDDLE_BAND = 1;
const CREDIT_COLOR = "#ffd98a";

/** From the middle to the nose on the whole world, in multiples of the text size. */
const WORLD_RADIUS_EM = 0.19;
/** They grow more slowly than the map. */
const GROWTH = 0.55;
const SHAPE_FROM_RADIUS_PX = 4.6;
const EDGE_ALPHA = 0.7;
const EDGE_WIDTH_PX = 1.6;
/** Of a dart and what lies behind it. Filling thousands of shapes takes less than half as long as lining them. */
const DART_EDGE_SCALE = 1.36;
/** Drawing a path takes longer than its shapes do one by one, once there are thousands in it. */
const SHAPES_PER_PATH = 50;
/** So few are drawn as quickly as a picture of them. */
const DRAWN_ANEW_UP_TO = 1000;
const NAMES_UP_TO = 120;
const NAME_MARGIN_EM = 0.4;

const SIZES: Record<AircraftKind, number> = { other: 1, light: 0.8, heavy: 1.2, helicopter: 0.85 };
const SHAPES: Record<AircraftKind, AircraftShape> = {
  other: AIRLINER,
  light: LIGHT_AIRCRAFT,
  heavy: AIRLINER,
  helicopter: HELICOPTER,
};

/**
 * The last plan for each set of places, which belong to one layer with one credit and one set of pins.
 * While nothing moves, the same thousands of shapes are drawn again.
 */
const lastPlans = new WeakMap<Float64Array, { view: string; plan: RenderPlan }>();

export function buildLiveAircraftRenderPlan(
  options: MapOverlayOptions<LiveAircraftPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { lonLat } = options.payload;
  const { w, h, opacity, screen } = overlay;
  const view = [w, h, opacity, screen.x(0), screen.y(0), screen.pxPerDeg].join();
  const last = lastPlans.get(lonLat);
  if (last?.view === view) {
    return last.plan;
  }
  const plan = drawAircraft(options.payload, overlay);
  lastPlans.set(lonLat, { view, plan });
  return plan;
}

function drawAircraft(
  { aircraft, lonLat, credit, creditRow, pinNames }: LiveAircraftPayload,
  { screen, w, h, opacity, labelSizePx: sizePx }: MapOverlay,
): RenderPlan {
  const radiusPx = sizePx * WORLD_RADIUS_EM * (screen.worldWidthPx / w) ** GROWTH;
  const isShaped = radiusPx >= SHAPE_FROM_RADIUS_PX;
  type Drawn = { readonly shapes: RenderPathDescriptor; readonly edges: RenderPathDescriptor };
  const drawn = BANDS.map((): Drawn[] => []);
  const paths = BANDS.map(createPathBuilder);
  const edges = BANDS.map(createPathBuilder);
  const inPath = BANDS.map(() => 0);
  const finishPath = (band: number): void => {
    if (inPath[band] !== 0) {
      drawn[band]!.push({ shapes: paths[band]!.build(), edges: edges[band]!.build() });
      paths[band] = createPathBuilder();
      edges[band] = createPathBuilder();
      inPath[band] = 0;
    }
  };
  const named: LabelledPoint[] = [];
  let count = 0;
  for (let i = 0; i < aircraft.length; i++) {
    const one = aircraft[i]!;
    const latDeg = lonLat[i * 2 + 1]!;
    const y = screen.y(latDeg);
    if (y < -radiusPx || y > h + radiusPx) {
      continue;
    }
    const firstX = screen.x(lonLat[i * 2]!) % screen.worldWidthPx;
    const angle = screenHeading(one.headingDeg, latDeg);
    const band = bandOf(one);
    const shape = angle === null ? DIAMOND : isShaped ? SHAPES[one.kind] : DART;
    for (let x = firstX - screen.worldWidthPx; x <= w + radiusPx; x += screen.worldWidthPx) {
      if (x < -radiusPx) {
        continue;
      }
      if (inPath[band] === SHAPES_PER_PATH) {
        finishPath(band);
      }
      inPath[band]!++;
      const sizeToNosePx = radiusPx * SIZES[one.kind];
      addTurnedShape(paths[band]!, shape, x, y, sizeToNosePx, angle ?? 0);
      if (!isShaped) {
        addTurnedShape(edges[band]!, shape, x, y, sizeToNosePx * DART_EDGE_SCALE, angle ?? 0);
      }
      count++;
      if (count <= NAMES_UP_TO && one.callSign !== null) {
        named.push({ x, y, text: one.callSign });
      }
    }
  }
  BANDS.forEach((_, band) => finishPath(band));
  const names =
    isShaped && count <= NAMES_UP_TO
      ? placePointLabels(named, pinNameBoxes(pinNames, screen, w), {
          sizePx: sizePx * 0.9,
          pointRadiusPx: radiusPx,
          marginPx: sizePx * NAME_MARGIN_EM,
          allPointsDrawn: true,
        })
      : [];
  const ink = createMapInk(CREDIT_COLOR, opacity);
  const edgeColor = `rgba(8, 12, 20, ${EDGE_ALPHA * opacity})`;
  return {
    isKept: count > DRAWN_ANEW_UP_TO,
    items: [
      ...drawn.flatMap((parts, band) => {
        const fill = createMapInk(BANDS[band]!.color, opacity)(1);
        return parts.flatMap(({ shapes, edges }) => [
          isShaped
            ? createDescriptorPathItem({
                pathDescriptor: shapes,
                stroke: edgeColor,
                strokeWidthPx: EDGE_WIDTH_PX,
              })
            : createDescriptorPathItem({ pathDescriptor: edges, fill: edgeColor }),
          createDescriptorPathItem({ pathDescriptor: shapes, fill }),
        ]);
      }),
      ...names.map(({ labelX, labelY, text, align }) =>
        mapTextItem({ x: labelX, y: labelY }, text, {
          fill: ink(0.95),
          sizePx: sizePx * 0.9,
          opacity,
          align,
        }),
      ),
      mapCreditItem(credit, w, { ink, labelSizePx: sizePx, opacity, row: creditRow }),
    ],
  };
}

function bandOf({ altitudeFt }: LiveAircraft): number {
  return altitudeFt === null
    ? MIDDLE_BAND
    : BANDS.findIndex(({ belowFt }) => altitudeFt < belowFt);
}
