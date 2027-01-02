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

/**
 * What moves, such as the wind, as thin arrows, thicker toward the head. Each keeps to its own short
 * path: it grows out of the start, runs along, and is gone at the end. Where nothing is to move, it
 * lies in the middle.
 */

import { FLOW_STEPS, type FlowField, type FlowKind } from "../../core/flow";
import type { FlowDensityId } from "../../core/flowPresentation";
import {
  blockSizeDeg,
  STREAK_NUMBERS,
  STREAK_STEPS,
  streakReachDeg,
  streaksIn,
  type StreakBlock,
} from "../../core/flowStreaks";
import type { FlowPayload } from "../../layers/flowPayload";
import { openMapOverlay, type MapOverlayOptions } from "./mapOverlay";
import type { MapScreen } from "./mapPaths";
import { createPolygonsItem } from "./pathItemFactories";
import type { RenderPlan } from "./renderPlanTypes";

/** Arrows across one block of the grid, of which the map has about eight across. */
const CELLS: Readonly<Record<FlowDensityId, number>> = { few: 8, normal: 12, many: 16 };
const BLOCKS_ACROSS = 8;
const LEAST_BLOCK_PX = 168;

/** How much of its path an arrow takes up. */
const ARROW_SHARE = 0.55;
/** From the start of a path to its end. The path is longer where the flow is faster, and so the arrow is too. */
const RUN_MS = 3_400;
const EDGE = "rgba(8, 12, 20, ";
const EDGE_ALPHA = 0.5;

type Look = Readonly<{
  /** Half widths, and a length, in multiples of the distance between the arrows. */
  shaft: number;
  head: number;
  headLength: number;
  /** Along the shaft, from the tail to the head, where it gets corners. */
  shaftAt: readonly number[];
  /** How many times as many arrows there are along each side, where what moves is narrow. */
  denser?: number;
}>;
const LOOKS: Readonly<Record<FlowKind, Look>> = {
  wind: { shaft: 0.035, head: 0.13, headLength: 0.34, shaftAt: [0.5, 1] },
  jetStream: { shaft: 0.06, head: 0.19, headLength: 0.5, shaftAt: [0.25, 0.5, 0.75, 1] },
  waves: { shaft: 0.03, head: 0.12, headLength: 0.3, shaftAt: [1] },
  seaCurrents: { shaft: 0.055, head: 0.18, headLength: 0.48, shaftAt: [0.33, 0.67, 1], denser: 1.5 },
};
const EDGE_WIDTH = 0.07;
/** The tail, both sides of the shaft, both ends of the head, and its tip. */
const cornersOf = ({ shaftAt }: Look): number => shaftAt.length * 2 + 4;

/** A canvas takes several times as long to fill a path of thousands of arrows as it does many short ones. */
const MOST_IN_ONE_PATH = 24;

/** The paths last drawn of each field. They are let go with the field. */
const blocksOf = new WeakMap<FlowField, Map<string, StreakBlock>>();
/** More than are ever in view at once, so that a walk across the map does not fill the memory. */
const KEPT_BLOCKS = 400;

type PlacedBlock = Readonly<{ block: StreakBlock; shiftDeg: number }>;

export function buildFlowRenderPlan(options: MapOverlayOptions<FlowPayload>): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) return { items: [] };
  const { kind, flow, motionMs, presentation } = options.payload;
  const { screen, w, h, opacity } = overlay;
  const cells = CELLS[presentation.density] * (LOOKS[kind].denser ?? 1);
  const blockPx = Math.max(LEAST_BLOCK_PX, w / BLOCKS_ACROSS);
  const level = Math.max(1, Math.floor(Math.log2(screen.worldWidthPx / blockPx) + 0.3));
  const placed = blocksInView(kind, flow, level, cells, screen, w, h);
  const gapPx = (blockSizeDeg(level) * screen.pxPerDeg) / cells;
  const draw = arrowWriter(LOOKS[kind], screen, gapPx, motionMs);
  const cornersEach = cornersOf(LOOKS[kind]);

  const items: RenderPlan["items"][number][] = [];
  const add = (placedBlock: PlacedBlock, first: number, end: number, edgePx: number, fill: string) => {
    for (let from = first; from < end; from += MOST_IN_ONE_PATH) {
      const to = Math.min(end, from + MOST_IN_ONE_PATH);
      const points = new Float32Array((to - from) * cornersEach * 2);
      for (let i = from; i < to; i++) draw(placedBlock, i, edgePx, points, (i - from) * cornersEach * 2);
      items.push(createPolygonsItem({ polygons: { points, cornersEach }, fill }));
    }
  };
  // Under all of them, so that none is cut by the edge of another.
  const edge = `${EDGE}${EDGE_ALPHA * opacity})`;
  for (const one of placed) add(one, 0, one.block.phases.length, gapPx * EDGE_WIDTH, edge);
  FLOW_STEPS[kind].forEach(({ color: [r, g, b] }, step) => {
    const fill = `rgba(${r}, ${g}, ${b}, ${opacity})`;
    for (const one of placed) {
      const { stepEnds } = one.block;
      add(one, step === 0 ? 0 : stepEnds[step - 1]!, stepEnds[step]!, 0, fill);
    }
  });
  return { items };
}

function blocksInView(
  kind: FlowKind,
  flow: FlowField,
  level: number,
  cells: number,
  screen: MapScreen,
  widthPx: number,
  heightPx: number,
): PlacedBlock[] {
  const sizeDeg = blockSizeDeg(level);
  const reachDeg = streakReachDeg(kind, level, cells) / 2;
  const westDeg = -screen.x(0) / screen.pxPerDeg;
  const eastDeg = westDeg + widthPx / screen.pxPerDeg;
  const pxPerLatDeg = screen.y(0) - screen.y(1);
  const northDeg = screen.y(0) / pxPerLatDeg;
  const southDeg = northDeg - heightPx / pxPerLatDeg;
  const across = 2 ** level;
  const firstRow = Math.max(0, Math.floor((90 - northDeg - reachDeg) / sizeDeg));
  const lastRow = Math.min(across / 2 - 1, Math.floor((90 - southDeg + reachDeg) / sizeDeg));
  const firstColumn = Math.floor((westDeg + 180 - reachDeg) / sizeDeg);
  const lastColumn = Math.floor((eastDeg + 180 + reachDeg) / sizeDeg);
  const placed: PlacedBlock[] = [];
  for (let row = firstRow; row <= lastRow; row++) {
    for (let unwrapped = firstColumn; unwrapped <= lastColumn; unwrapped++) {
      const world = Math.floor(unwrapped / across);
      const column = unwrapped - world * across;
      placed.push({
        block: blockOf(kind, flow, { level, cells, column, row }),
        shiftDeg: world * 360,
      });
    }
  }
  return placed;
}

function blockOf(
  kind: FlowKind,
  flow: FlowField,
  at: Readonly<{ level: number; cells: number; column: number; row: number }>,
): StreakBlock {
  let blocks = blocksOf.get(flow);
  if (!blocks) {
    blocks = new Map();
    blocksOf.set(flow, blocks);
  }
  const key = `${at.cells}:${at.level}:${at.column}:${at.row}`;
  let block = blocks.get(key);
  if (!block) {
    if (blocks.size >= KEPT_BLOCKS) blocks.clear();
    block = streaksIn(kind, flow, at);
    blocks.set(key, block);
  }
  return block;
}

/**
 * Writes the corners of one arrow, wider all around by `edgePx`. It runs twice for each of them in each
 * frame, so it makes no objects.
 */
function arrowWriter(
  look: Look,
  screen: MapScreen,
  gapPx: number,
  motionMs: number | null,
): (placed: PlacedBlock, i: number, edgePx: number, out: Float32Array, at: number) => void {
  const { shaft, head, headLength, shaftAt } = look;
  const corners = cornersOf(look);
  const clock = motionMs === null ? null : motionMs / RUN_MS;
  const x0 = screen.x(0);
  const y0 = screen.y(0);
  const pxPerDeg = screen.pxPerDeg;
  const pxPerLatDeg = y0 - screen.y(1);
  let x = 0;
  let y = 0;
  let alongX = 0;
  let alongY = 0;
  let stepPx = 0;

  return ({ block: { points, phases }, shiftDeg }, i, edgePx, out, at) => {
    const start = i * STREAK_NUMBERS;
    /** To the place some share of the path along it, and which way it goes there. */
    const go = (share: number): void => {
      const step = Math.min(STREAK_STEPS - 1, Math.floor(share * STREAK_STEPS));
      const rest = share * STREAK_STEPS - step;
      const p = start + step * 2;
      const lon = points[p]!;
      const lat = points[p + 1]!;
      const dx = (points[p + 2]! - lon) * pxPerDeg;
      const dy = (lat - points[p + 3]!) * pxPerLatDeg;
      const length = Math.hypot(dx, dy) || 1;
      x = x0 + (lon + shiftDeg) * pxPerDeg + dx * rest;
      y = y0 - lat * pxPerLatDeg + dy * rest;
      alongX = dx / length;
      alongY = dy / length;
      stepPx = length;
    };
    let tipAt = 0.5 + ARROW_SHARE / 2;
    let tailAt = 0.5 - ARROW_SHARE / 2;
    if (clock !== null) {
      const run = (clock + phases[i]!) % 1;
      tipAt = run * (1 + ARROW_SHARE);
      tailAt = Math.max(0, tipAt - ARROW_SHARE);
      tipAt = Math.min(1, tipAt);
    }
    const length = tipAt - tailAt;
    // It is as thin as it is short where it starts and where it ends.
    const size = gapPx * Math.min(1, (length / ARROW_SHARE) * 1.6);
    go(tipAt);
    const headShare = Math.min(length * 0.6, (headLength * size) / (stepPx * STREAK_STEPS));
    const last = at + corners * 2 - 2;
    const middle = at + corners;
    out[middle] = x + alongX * edgePx;
    out[middle + 1] = y + alongY * edgePx;
    go(tailAt);
    out[at] = x - alongX * edgePx;
    out[at + 1] = y - alongY * edgePx;
    for (let corner = 0; corner <= shaftAt.length; corner++) {
      const isHead = corner === shaftAt.length;
      const share = isHead ? 1 : shaftAt[corner]!;
      if (!isHead) go(tailAt + (length - headShare) * share);
      const half = (isHead ? head : shaft * share) * size + edgePx;
      const left = at + 2 + corner * 2;
      const right = last - corner * 2;
      out[left] = x + alongY * half;
      out[left + 1] = y - alongX * half;
      out[right] = x - alongY * half;
      out[right + 1] = y + alongX * half;
    }
  };
}
