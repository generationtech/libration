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

/** Satellites: a mark for each, and for the ones that matter most their way ahead and the area that sees them. */

import type { DrawnSatellite, SatellitesPayload } from "../../layers/satellitesPayload";
import { addTurnedShape, type AircraftShape, DIAMOND } from "./aircraftShapes";
import { casedStrokeItems, createMapInk, mapTextItem } from "./mapItems";
import { type MapOverlayOptions, openMapOverlay } from "./mapOverlay";
import type { MapScreen } from "./mapPaths";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPathDescriptor } from "./pathTypes";
import { copiesNearView, pinNameBoxes } from "./pinNameBoxes";
import { type LabelledPoint, placePointLabels } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";
import { addLine, copiesOf, viewingAreaEdge, viewingAreaItems } from "./viewingAreaItems";

const PATH_ALPHA = 0.75;
const PATH_WIDTH = 0.8;
/** Of the areas of all others, which overlap in their hundreds. */
const FAINT_EDGE_ALPHA = 0.3;
const FAINT_WIDTH = 0.6;
/** Of their edges, every so many points. */
const FAINT_POINT_STEP = 2;

/** From the middle to the end of a panel, in multiples of the text size. */
const MAIN_RADIUS_EM = 0.78;
/** Of the others, on the whole world. They grow more slowly than the map. */
const RADIUS_EM = 0.36;
const GROWTH = 0.3;
const LARGEST_EM = 0.6;
const SHAPE_FROM_RADIUS_PX = 6;
const SHAPE_ANGLE = -Math.PI / 5;
const EDGE_ALPHA = 0.8;
const EDGE_WIDTH_PX = 2;
/** Drawing a path takes longer than its shapes do one by one, once there are thousands in it. */
const SHAPES_PER_PATH = 50;

/** More than these in view would be a page of text. */
const NAMES_UP_TO = 40;
const NAME_MARGIN_EM = 0.4;
const SMALL_NAME = 0.85;

/** A body with a panel on each side, one unit from its middle to the end of a panel. */
const SATELLITE: readonly AircraftShape[] = [
  rectangle(-1, -0.3, -0.34, 0.3),
  rectangle(-0.36, -0.07, 0.36, 0.07),
  rectangle(-0.2, -0.44, 0.2, 0.44),
  rectangle(0.34, -0.3, 1, 0.3),
];

function rectangle(left: number, top: number, right: number, bottom: number): AircraftShape {
  return [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ];
}

export function buildSatellitesRenderPlan(
  options: MapOverlayOptions<SatellitesPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { screen, w, h, opacity, widthPx, labelSizePx: sizePx } = overlay;
  const { satellites, presentation, pinNames } = options.payload;
  const inkOf = ({ satellite }: DrawnSatellite) =>
    createMapInk(presentation.groups[satellite.group].color, opacity);
  const smallPx = Math.min(
    sizePx * LARGEST_EM,
    sizePx * RADIUS_EM * (screen.worldWidthPx / w) ** GROWTH,
  );
  const mainPx = sizePx * MAIN_RADIUS_EM;
  // The ones that matter most come first, and are drawn last.
  const main = satellites.filter(({ isMain }) => isMain).reverse();
  const others = satellites.filter(({ isMain }) => !isMain);

  const marksOf = (drawn: readonly DrawnSatellite[], radiusPx: number): MarkedPoint[] =>
    drawn.flatMap((one) => {
      const y = screen.y(one.place.latDeg);
      return y < -radiusPx || y > h + radiusPx
        ? []
        : copiesNearView(screen, one.place.lonDeg, w)
            .filter((x) => x > -radiusPx && x < w + radiusPx)
            .map((x) => ({ x, y, text: one.satellite.name, one }));
    });
  const mainMarks = marksOf(main, mainPx);
  const marks = marksOf(others, smallPx);

  const colors = new Map<string, MarkedPoint[]>();
  for (const mark of marks) {
    const color = inkOf(mark.one)(1);
    const same = colors.get(color);
    if (same) same.push(mark);
    else colors.set(color, [mark]);
  }

  const taken = pinNameBoxes(pinNames, screen, w);
  const named = presentation.names
    ? [...mainMarks].reverse().concat(marks.length <= NAMES_UP_TO ? marks : [])
    : [];
  const names = placePointLabels(named, taken, {
    sizePx,
    pointRadiusPx: mainMarks.length > 0 ? mainPx : smallPx,
    marginPx: sizePx * NAME_MARGIN_EM,
    allPointsDrawn: true,
  });

  return {
    items: [
      ...others.flatMap((one) =>
        one.area === null
          ? []
          : [
              createDescriptorPathItem({
                pathDescriptor: viewingAreaEdge(one.area, screen, FAINT_POINT_STEP),
                stroke: inkOf(one)(FAINT_EDGE_ALPHA),
                strokeWidthPx: widthPx * FAINT_WIDTH,
              }),
            ],
      ),
      ...main.flatMap((one) =>
        one.area === null
          ? []
          : viewingAreaItems(one.area, screen, { ink: inkOf(one), widthPx, opacity }),
      ),
      ...main.flatMap((one) =>
        casedStrokeItems(wayAhead(one, screen), {
          ink: inkOf(one),
          alpha: PATH_ALPHA,
          widthPx: widthPx * PATH_WIDTH,
          opacity,
        }),
      ),
      ...[...colors].flatMap(([color, same]) => markItems(same, smallPx, color, opacity)),
      ...mainMarks.flatMap((mark) => markItems([mark], mainPx, inkOf(mark.one)(1), opacity)),
      ...names.map(({ labelX, labelY, text, align, one }) =>
        mapTextItem({ x: labelX, y: labelY }, text, {
          fill: inkOf(one)(one.isMain ? 1 : 0.95),
          sizePx: one.isMain ? sizePx : sizePx * SMALL_NAME,
          opacity,
          align,
        }),
      ),
    ],
  };
}

type MarkedPoint = LabelledPoint & { readonly one: DrawnSatellite };

function markItems(
  marks: readonly MarkedPoint[],
  radiusPx: number,
  fill: string,
  opacity: number,
): RenderPlan["items"][number][] {
  const shapes = radiusPx >= SHAPE_FROM_RADIUS_PX ? SATELLITE : [DIAMOND];
  const items: RenderPlan["items"][number][] = [];
  for (let from = 0; from < marks.length; from += SHAPES_PER_PATH) {
    const path = createPathBuilder();
    for (const { x, y } of marks.slice(from, from + SHAPES_PER_PATH)) {
      for (const shape of shapes) {
        addTurnedShape(path, shape, x, y, radiusPx, shapes === SATELLITE ? SHAPE_ANGLE : 0);
      }
    }
    const pathDescriptor = path.build();
    items.push(
      createDescriptorPathItem({
        pathDescriptor,
        stroke: `rgba(8, 12, 20, ${EDGE_ALPHA * opacity})`,
        strokeWidthPx: EDGE_WIDTH_PX,
      }),
      createDescriptorPathItem({ pathDescriptor, fill }),
    );
  }
  return items;
}

/** From where the satellite is, along its path, which begins a bit before that. */
function wayAhead({ place, path: points }: DrawnSatellite, screen: MapScreen): RenderPathDescriptor {
  const path = createPathBuilder();
  if (points !== null && points.length > 2) {
    const turns = Math.round((points[0]! - place.lonDeg) / 360);
    const way = points.slice();
    way[0] = place.lonDeg + turns * 360;
    way[1] = place.latDeg;
    for (const shift of copiesOf(way, screen)) {
      addLine(path, way, screen, shift, true);
    }
  }
  return path.build();
}
