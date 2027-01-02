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

/** The area in which something in space stands above the horizon, on every copy of the world in view. */

import type { ViewingArea } from "../../core/viewingArea";
import { casedStrokeItems, type createMapInk } from "./mapItems";
import type { MapScreen } from "./mapPaths";
import { createPathBuilder, type PathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPathDescriptor } from "./pathTypes";
import type { RenderPlan } from "./renderPlanTypes";

const FILL_ALPHA = 0.1;
const EDGE_ALPHA = 0.8;

export function viewingAreaItems(
  area: ViewingArea,
  screen: MapScreen,
  look: { ink: ReturnType<typeof createMapInk>; widthPx: number; opacity: number },
): RenderPlan["items"][number][] {
  return [
    createDescriptorPathItem({
      pathDescriptor: areaInside(area, screen),
      fill: look.ink(FILL_ALPHA),
    }),
    ...casedStrokeItems(viewingAreaEdge(area, screen), { ...look, alpha: EDGE_ALPHA }),
  ];
}

export function viewingAreaEdge({ edge, pole }: ViewingArea, screen: MapScreen, step = 1): RenderPathDescriptor {
  const path = createPathBuilder();
  for (const shift of copiesOf(edge, screen)) {
    addLine(path, edge, screen, shift, true, step);
    if (pole === null) path.closePath();
  }
  return path.build();
}

function areaInside(area: ViewingArea, screen: MapScreen): RenderPathDescriptor {
  const path = createPathBuilder();
  addArea(path, area, screen);
  return path.build();
}

/** What lies in one area and not in another that is wholly in it. */
export function areaBetween(outer: ViewingArea, inner: ViewingArea, screen: MapScreen): RenderPathDescriptor {
  const path = createPathBuilder();
  addArea(path, outer, screen);
  // Going around the other way, it takes its part out of what is filled.
  addArea(path, { ...inner, edge: backward(inner.edge) }, screen);
  return path.build();
}

function backward(points: Float64Array): Float64Array {
  const last = points.length - 2;
  return points.map((_, i) => points[last - (i & ~1) + (i & 1)]!);
}

function addArea(path: PathBuilder, { edge, pole }: ViewingArea, screen: MapScreen): void {
  const shifts = copiesOf(edge, screen);
  if (pole === null) {
    for (const shift of shifts) {
      addLine(path, edge, screen, shift, true);
      path.closePath();
    }
  } else if (shifts.length > 0) {
    // The edge goes on from one copy of the world to the next, so together they are one area along the pole.
    const isEastward = edge[0]! < edge[edge.length - 2]!;
    const inOrder = isEastward ? shifts : [...shifts].reverse();
    inOrder.forEach((shift, i) => addLine(path, edge, screen, shift, i === 0));
    const y = screen.y(pole);
    path.lineTo(screen.x(edge[edge.length - 2]!) + inOrder[inOrder.length - 1]!, y);
    path.lineTo(screen.x(edge[0]!) + inOrder[0]!, y);
    path.closePath();
  }
}

/** Where the copies of a line on the worlds in view are, as shifts in pixels. */
export function copiesOf(points: Float64Array, screen: MapScreen): number[] {
  let west = Infinity;
  let east = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    west = Math.min(west, points[i]!);
    east = Math.max(east, points[i]!);
  }
  return screen.copies(west, east);
}

export function addLine(
  path: PathBuilder,
  points: Float64Array,
  screen: MapScreen,
  shift: number,
  isStart: boolean,
  step = 1,
): void {
  for (let i = 0; i < points.length; i += 2 * step) {
    const x = screen.x(points[i]!) + shift;
    const y = screen.y(points[i + 1]!);
    if (i === 0 && isStart) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
}
