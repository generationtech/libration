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
 * Earthquake marker hover (LIB-060).
 * Screen-space hit descriptors and compact-label placement over already-visible
 * markers. Does not fetch, mutate product time, or persist hover state.
 */

import { wrappedLongitudeDeltaDeg } from "./longitudeContinuity";
import {
  EARTH_FIXED_SCENE_REFERENCE_FRAME,
  type SceneReferenceFrame,
} from "./sceneReferenceFrame";
import {
  IDENTITY_SCENE_CAMERA,
  sceneCameraHorizontalWorldCopyOffsets,
  sceneXFromLongitudeDeg,
  sceneXShiftForWorldCopy,
  sceneYFromLatitudeDeg,
  type SceneCamera,
} from "./sceneCamera";

/** Padding added to the painted disc before the minimum hover radius applies. */
export const EARTHQUAKE_HOVER_PADDING_PX = 2;

/** Minimum CSS-pixel hover radius so small M2.5 discs remain usable. */
export const EARTHQUAKE_HOVER_MIN_RADIUS_PX = 7;

/** Gap between disc edge and hover-label anchor. */
export const EARTHQUAKE_HOVER_LABEL_GAP_PX = 6;

const MAX_MARKER_RADIUS_PX = 10;
const SCREEN_MARGIN_PX = 8;
const WIDTH_PER_EM = 0.58;
const HEIGHT_EM = 1.15;

export type EarthquakeHoverFeature = {
  readonly id: string;
  readonly lonDeg: number;
  readonly latDeg: number;
  readonly magnitude?: number;
  readonly eventTimeMs?: number;
  readonly label?: string;
  readonly compactLabel?: string;
  readonly labelFromZoom?: number;
};

/** The label an earthquake keeps at this map zoom without being pointed at, if any. */
export function persistentEarthquakeLabel(
  feature: Pick<EarthquakeHoverFeature, "label" | "compactLabel" | "labelFromZoom">,
  zoom: number,
): string | undefined {
  const zoomedIn = feature.labelFromZoom !== undefined && zoom >= feature.labelFromZoom;
  const label = feature.label ?? (zoomedIn ? feature.compactLabel : undefined);
  return label !== undefined && label.trim() !== "" ? label : undefined;
}

export type EarthquakeHoverHit = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radiusPx: number;
  readonly hitRadiusPx: number;
  readonly magnitude?: number;
  readonly eventTimeMs?: number;
  readonly hasPersistentLabel: boolean;
  readonly compactLabel?: string;
};

export type PlacedEarthquakeHoverLabel = {
  readonly x: number;
  readonly y: number;
  readonly textAlign: "left" | "center" | "right";
  readonly textBaseline: "top" | "middle" | "bottom";
};

export type ScenePointerCss = {
  readonly x: number;
  readonly y: number;
};

/**
 * Painted earthquake disc radius in CSS pixels. Shared by RenderPlan and hit-test
 * so hover targets match what is drawn.
 */
export function earthquakeMarkerRadiusPx(
  magnitude: number | undefined,
  viewportWidthPx: number,
): number {
  const mag =
    magnitude !== undefined && Number.isFinite(magnitude)
      ? Math.max(0, magnitude)
      : 3;
  return Math.min(
    MAX_MARKER_RADIUS_PX,
    Math.max(2.5, (2.2 + mag * 0.85) * Math.max(0.7, viewportWidthPx / 1400)),
  );
}

export function earthquakeMarkerHitRadiusPx(renderedRadiusPx: number): number {
  return Math.max(
    renderedRadiusPx + EARTHQUAKE_HOVER_PADDING_PX,
    EARTHQUAKE_HOVER_MIN_RADIUS_PX,
  );
}

export function projectEarthquakeHoverHits(
  features: readonly EarthquakeHoverFeature[],
  viewportWidthPx: number,
  viewportHeightPx: number,
  camera: SceneCamera = IDENTITY_SCENE_CAMERA,
  frame: SceneReferenceFrame = EARTH_FIXED_SCENE_REFERENCE_FRAME,
): EarthquakeHoverHit[] {
  const w = viewportWidthPx;
  const h = viewportHeightPx;
  if (!(w > 0) || !(h > 0)) {
    return [];
  }
  const hits: EarthquakeHoverHit[] = [];
  const copies = sceneCameraHorizontalWorldCopyOffsets(camera, w);
  for (const feature of features) {
    const radiusPx = earthquakeMarkerRadiusPx(feature.magnitude, w);
    const persistent = persistentEarthquakeLabel(feature, camera.scale) !== undefined;
    const y = sceneYFromLatitudeDeg(feature.latDeg, h, camera, frame);
    const baseX = sceneXFromLongitudeDeg(feature.lonDeg, w, camera, frame);
    for (const k of copies) {
      const x = baseX + sceneXShiftForWorldCopy(w, camera, k);
      if (x < -hitMargin(radiusPx) || x > w + hitMargin(radiusPx)) {
        continue;
      }
      hits.push({
        id: feature.id,
        x,
        y,
        radiusPx,
        hitRadiusPx: earthquakeMarkerHitRadiusPx(radiusPx),
        hasPersistentLabel: persistent,
        ...(feature.magnitude !== undefined ? { magnitude: feature.magnitude } : {}),
        ...(feature.eventTimeMs !== undefined
          ? { eventTimeMs: feature.eventTimeMs }
          : {}),
        ...(feature.compactLabel !== undefined
          ? { compactLabel: feature.compactLabel }
          : {}),
      });
    }
  }
  return hits;
}

function hitMargin(radiusPx: number): number {
  return earthquakeMarkerHitRadiusPx(radiusPx) + 4;
}

/**
 * One hit: nearest center, then larger magnitude, then newer event, then stable id. If that one
 * lies inside the ring of a larger one, it is drawn as a mere dot there, and the larger one is meant.
 */
export function pickHoveredEarthquakeHit(
  hits: readonly EarthquakeHoverHit[],
  pointerX: number,
  pointerY: number,
): EarthquakeHoverHit | null {
  let best: { hit: EarthquakeHoverHit; dist: number } | null = null;
  for (const hit of hits) {
    const dx = pointerX - hit.x;
    const dy = pointerY - hit.y;
    const dist = Math.hypot(dx, dy);
    if (dist > hit.hitRadiusPx) {
      continue;
    }
    if (best === null || hoverHitIsBetter(hit, dist, best.hit, best.dist)) {
      best = { hit, dist };
    }
  }
  if (best === null) return null;
  const nearest = best.hit;
  return hits.reduce(
    (meant, hit) =>
      Math.hypot(hit.x - nearest.x, hit.y - nearest.y) < hit.radiusPx &&
      Math.hypot(hit.x - pointerX, hit.y - pointerY) <= hit.hitRadiusPx &&
      (hit.magnitude ?? -Infinity) > (meant.magnitude ?? -Infinity)
        ? hit
        : meant,
    nearest,
  );
}

/** The earthquake whose mark was clicked, at the scale the map had then. */
export function earthquakeNear<F extends EarthquakeHoverFeature>(
  features: readonly F[],
  place: { readonly lonDeg: number; readonly latDeg: number },
  degreesPerPixel: number,
  viewportWidthPx: number,
): F | null {
  const hits = features.map((feature): EarthquakeHoverHit => {
    const radiusPx = earthquakeMarkerRadiusPx(feature.magnitude, viewportWidthPx);
    return {
      id: feature.id,
      x: wrappedLongitudeDeltaDeg(place.lonDeg, feature.lonDeg) / degreesPerPixel,
      y: (feature.latDeg - place.latDeg) / degreesPerPixel,
      radiusPx,
      hitRadiusPx: earthquakeMarkerHitRadiusPx(radiusPx),
      hasPersistentLabel: false,
      magnitude: feature.magnitude,
      eventTimeMs: feature.eventTimeMs,
    };
  });
  const picked = pickHoveredEarthquakeHit(hits, 0, 0);
  return features.find(({ id }) => id === picked?.id) ?? null;
}

export type EarthquakeArrangement = {
  /** Ids whose persistent label has room. */
  readonly labelled: ReadonlySet<string>;
  /** Ids drawn with a ring; the rest lie inside a larger event's ring and keep only their centre. */
  readonly ringed: ReadonlySet<string>;
};

/**
 * Shares the space out in a crowded region, such as aftershocks: the largest events keep their
 * ring and label, and smaller ones give way where they would cover them.
 */
export function arrangeEarthquakeMarkers(options: {
  features: readonly EarthquakeHoverFeature[];
  viewportWidthPx: number;
  viewportHeightPx: number;
  labelSizePx: number;
  camera?: SceneCamera;
  frame?: SceneReferenceFrame;
}): EarthquakeArrangement {
  const { features, viewportWidthPx: w, viewportHeightPx: h, labelSizePx } = options;
  const camera = options.camera ?? IDENTITY_SCENE_CAMERA;
  const labels = new Map<string, string>();
  for (const feature of features) {
    const label = persistentEarthquakeLabel(feature, camera.scale);
    if (label !== undefined) labels.set(feature.id, label);
  }
  const places = new Map<string, EarthquakeHoverHit[]>();
  for (const hit of projectEarthquakeHoverHits(features, w, h, camera, options.frame)) {
    if (hit.y < -hit.radiusPx || hit.y > h + hit.radiusPx) continue;
    const known = places.get(hit.id);
    if (known) known.push(hit);
    else places.set(hit.id, [hit]);
  }

  const labelled = new Set<string>();
  const ringed = new Set<string>();
  const rings = createRingIndex();
  const boxes: LabelBox[] = [];
  const largestFirst = [...places.values()].sort((a, b) =>
    hoverHitIsBetter(a[0]!, 0, b[0]!, 0) ? -1 : 1,
  );
  for (const hits of largestFirst) {
    const id = hits[0]!.id;
    if (!hits.some(rings.cover)) {
      ringed.add(id);
      hits.forEach(rings.add);
    }
    const label = labels.get(id);
    if (label === undefined) continue;
    const wanted = hits.map((hit) => {
      const at = persistentEarthquakeLabelPoint(hit.x, hit.y, hit.radiusPx, labelSizePx);
      return estimateLabelBox(at.x, at.y, label, labelSizePx, "left", "top");
    });
    if (wanted.some((box) => boxes.some((taken) => boxesOverlap(box, taken)))) continue;
    labelled.add(id);
    boxes.push(...wanted);
  }
  return { labelled, ringed };
}

/** Rings by where they are, since a month has too many to compare each with all others. */
function createRingIndex() {
  const cells = new Map<number, EarthquakeHoverHit[]>();
  const cellOf = (px: number): number => Math.floor(px / MAX_MARKER_RADIUS_PX);
  const keyOf = (column: number, row: number): number => column * 100_000 + row;
  return {
    add(ring: EarthquakeHoverHit): void {
      const key = keyOf(cellOf(ring.x), cellOf(ring.y));
      const known = cells.get(key);
      if (known) known.push(ring);
      else cells.set(key, [ring]);
    },
    cover(hit: EarthquakeHoverHit): boolean {
      for (let column = cellOf(hit.x) - 1; column <= cellOf(hit.x) + 1; column++) {
        for (let row = cellOf(hit.y) - 1; row <= cellOf(hit.y) + 1; row++) {
          const near = cells.get(keyOf(column, row));
          if (near?.some((ring) => Math.hypot(hit.x - ring.x, hit.y - ring.y) < ring.radiusPx)) {
            return true;
          }
        }
      }
      return false;
    },
  };
}

/** Top left corner of a persistent label. */
export function persistentEarthquakeLabelPoint(
  x: number,
  y: number,
  radiusPx: number,
  labelSizePx: number,
): { x: number; y: number } {
  return { x: x + radiusPx + 4, y: y - labelSizePx * 0.35 };
}

type LabelBox = { left: number; right: number; top: number; bottom: number };

function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function hoverHitIsBetter(
  candidate: EarthquakeHoverHit,
  candidateDist: number,
  incumbent: EarthquakeHoverHit,
  incumbentDist: number,
): boolean {
  if (candidateDist !== incumbentDist) {
    return candidateDist < incumbentDist;
  }
  const magA = candidate.magnitude ?? Number.NEGATIVE_INFINITY;
  const magB = incumbent.magnitude ?? Number.NEGATIVE_INFINITY;
  if (magA !== magB) {
    return magA > magB;
  }
  const tA = candidate.eventTimeMs ?? Number.NEGATIVE_INFINITY;
  const tB = incumbent.eventTimeMs ?? Number.NEGATIVE_INFINITY;
  if (tA !== tB) {
    return tA > tB;
  }
  return candidate.id < incumbent.id;
}

export function resolveEarthquakeHoverId(options: {
  features: readonly EarthquakeHoverFeature[];
  pointerSceneCss: ScenePointerCss | null;
  viewportWidthPx: number;
  viewportHeightPx: number;
  showLabelOnHover: boolean;
  camera?: SceneCamera;
  sceneReferenceFrame?: SceneReferenceFrame;
}): string | null {
  if (!options.showLabelOnHover || options.pointerSceneCss === null) {
    return null;
  }
  const hits = projectEarthquakeHoverHits(
    options.features,
    options.viewportWidthPx,
    options.viewportHeightPx,
    options.camera ?? IDENTITY_SCENE_CAMERA,
    options.sceneReferenceFrame ?? EARTH_FIXED_SCENE_REFERENCE_FRAME,
  );
  const picked = pickHoveredEarthquakeHit(
    hits,
    options.pointerSceneCss.x,
    options.pointerSceneCss.y,
  );
  return picked?.id ?? null;
}

function estimateLabelBox(
  x: number,
  y: number,
  text: string,
  sizePx: number,
  textAlign: PlacedEarthquakeHoverLabel["textAlign"],
  textBaseline: PlacedEarthquakeHoverLabel["textBaseline"],
): LabelBox {
  const width = Math.max(sizePx, text.length * sizePx * WIDTH_PER_EM);
  const height = sizePx * HEIGHT_EM;
  let left = x - width / 2;
  if (textAlign === "left") {
    left = x;
  } else if (textAlign === "right") {
    left = x - width;
  }
  let top = y - height / 2;
  if (textBaseline === "top") {
    top = y;
  } else if (textBaseline === "bottom") {
    top = y - height;
  }
  return { left, right: left + width, top, bottom: top + height };
}

function boxOffScreen(
  box: LabelBox,
  viewportWidthPx: number,
  viewportHeightPx: number,
): boolean {
  return (
    box.left < SCREEN_MARGIN_PX ||
    box.top < SCREEN_MARGIN_PX ||
    box.right > viewportWidthPx - SCREEN_MARGIN_PX ||
    box.bottom > viewportHeightPx - SCREEN_MARGIN_PX
  );
}

function discIntersectsBox(
  cx: number,
  cy: number,
  radiusPx: number,
  box: LabelBox,
): boolean {
  const nearestX = Math.max(box.left, Math.min(cx, box.right));
  const nearestY = Math.max(box.top, Math.min(cy, box.bottom));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < radiusPx * radiusPx;
}

type HoverLabelCandidate = {
  readonly dx: number;
  readonly dy: number;
  readonly textAlign: PlacedEarthquakeHoverLabel["textAlign"];
  readonly textBaseline: PlacedEarthquakeHoverLabel["textBaseline"];
};

function hoverLabelCandidates(radiusPx: number): readonly HoverLabelCandidate[] {
  const offset = radiusPx + EARTHQUAKE_HOVER_LABEL_GAP_PX;
  return [
    { dx: offset, dy: 0, textAlign: "left", textBaseline: "middle" },
    { dx: -offset, dy: 0, textAlign: "right", textBaseline: "middle" },
    { dx: 0, dy: -offset, textAlign: "center", textBaseline: "bottom" },
    { dx: 0, dy: offset, textAlign: "center", textBaseline: "top" },
  ];
}

function clampHoverLabelPoint(
  x: number,
  y: number,
  text: string,
  sizePx: number,
  textAlign: PlacedEarthquakeHoverLabel["textAlign"],
  textBaseline: PlacedEarthquakeHoverLabel["textBaseline"],
  viewportWidthPx: number,
  viewportHeightPx: number,
): { x: number; y: number } {
  const box = estimateLabelBox(x, y, text, sizePx, textAlign, textBaseline);
  let nx = x;
  let ny = y;
  if (box.left < SCREEN_MARGIN_PX) {
    nx += SCREEN_MARGIN_PX - box.left;
  }
  if (box.right > viewportWidthPx - SCREEN_MARGIN_PX) {
    nx -= box.right - (viewportWidthPx - SCREEN_MARGIN_PX);
  }
  if (box.top < SCREEN_MARGIN_PX) {
    ny += SCREEN_MARGIN_PX - box.top;
  }
  if (box.bottom > viewportHeightPx - SCREEN_MARGIN_PX) {
    ny -= box.bottom - (viewportHeightPx - SCREEN_MARGIN_PX);
  }
  return { x: nx, y: ny };
}

/**
 * Right, left, above, below — avoid the marker disc and screen edges.
 * Not a general collision engine.
 */
export function placeEarthquakeHoverLabel(args: {
  readonly originX: number;
  readonly originY: number;
  readonly radiusPx: number;
  readonly text: string;
  readonly sizePx: number;
  readonly viewportWidthPx: number;
  readonly viewportHeightPx: number;
}): PlacedEarthquakeHoverLabel {
  const candidates = hoverLabelCandidates(args.radiusPx);
  for (const candidate of candidates) {
    const x = args.originX + candidate.dx;
    const y = args.originY + candidate.dy;
    const box = estimateLabelBox(
      x,
      y,
      args.text,
      args.sizePx,
      candidate.textAlign,
      candidate.textBaseline,
    );
    if (boxOffScreen(box, args.viewportWidthPx, args.viewportHeightPx)) {
      continue;
    }
    if (discIntersectsBox(args.originX, args.originY, args.radiusPx, box)) {
      continue;
    }
    return {
      x,
      y,
      textAlign: candidate.textAlign,
      textBaseline: candidate.textBaseline,
    };
  }
  const fallback = candidates[0]!;
  const clamped = clampHoverLabelPoint(
    args.originX + fallback.dx,
    args.originY + fallback.dy,
    args.text,
    args.sizePx,
    fallback.textAlign,
    fallback.textBaseline,
    args.viewportWidthPx,
    args.viewportHeightPx,
  );
  return {
    x: clamped.x,
    y: clamped.y,
    textAlign: fallback.textAlign,
    textBaseline: fallback.textBaseline,
  };
}
