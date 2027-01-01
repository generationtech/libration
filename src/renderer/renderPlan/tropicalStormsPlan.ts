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
/** Tropical storms in equirectangular scene space: turning signs, the way they came, and the ways they may go. */

import { pointAhead, type LonLat } from "../../core/greatCircle";
import { createMapLine, type MapLine } from "../../core/mapLine";
import {
  IDENTITY_SCENE_CAMERA,
  sceneDestRectsFromIdentityWorldWrapped,
} from "../../core/sceneCamera";
import { EARTH_FIXED_SCENE_REFERENCE_FRAME } from "../../core/sceneReferenceFrame";
import { nearestEquivalentLongitudeDeg } from "../../core/longitudeContinuity";
import {
  STORM_STRENGTHS,
  stormCategory,
  stormStrength,
  type StormFix,
  type StormQuadrants,
  type StormStrength,
} from "../../core/tropicalStorms";
import type { TropicalStormsPayload } from "../../layers/tropicalStormsPayload";
import { createMapInk, mapCreditItem, mapLineItems, mapTextItem, type MapInk } from "./mapItems";
import { openMapOverlay, type MapOverlay, type MapOverlayOptions } from "./mapOverlay";
import { createPathBuilder } from "./pathBuilder";
import { createDescriptorPathItem } from "./pathItemFactories";
import type { RenderPathDescriptor } from "./pathTypes";
import { copiesNearView, pinNameBoxes } from "./pinNameBoxes";
import { placePointLabels } from "./pointLabels";
import type { RenderPlan } from "./renderPlanTypes";

type Items = RenderPlan["items"][number][];

/** As most weather services have them, a little deeper. */
export const STORM_COLORS: Readonly<Record<StormStrength, string>> = {
  depression: "#6db6ff",
  storm: "#3fe0d0",
  category1: "#fff2a8",
  category2: "#ffd95c",
  category3: "#ffae38",
  category4: "#ff7a30",
  category5: "#ff4b5c",
};
/** That of the plume, so that runs and plume read as one. */
const RUN_COLOR = "#dccbff";
const RUN_ALPHA = 0.3;
const RUN_WIDTH = 0.55;
const OUTCOME_COLOR = "#ffffff";
const TEXT_COLOR = "#f4f1ff";
const DARK = "#0b0f1c";

const TRACK_WIDTH = 1.5;
const DASH_EM = 0.42;
const DOT_EM = 0.21;
/** Of the signs: the weakest storm, and what each step of strength adds. */
const SIGN_EM = 0.52;
const STRONGER_EM = 0.05;
const FORMING_EM = 0.5;
const GLOW = 2.6;
const DAY_LABEL_SIZE = 0.8;
const NAME_MARGIN_EM = 0.4;
/** Of the area that winds of 34, 50, and 64 knots reach. */
const REACH_ALPHA = [0.13, 0.13, 0.16] as const;

export function buildTropicalStormsRenderPlan(
  options: MapOverlayOptions<TropicalStormsPayload>,
): RenderPlan {
  const overlay = openMapOverlay(options);
  if (!overlay) {
    return { items: [] };
  }
  const { payload } = options;
  const { w, opacity, labelSizePx } = overlay;
  return {
    items: [
      ...plumeItems(options),
      ...runItems(payload, overlay),
      ...(payload.presentation.showReach ? reachItems(payload, overlay) : []),
      ...pathItems(payload, overlay),
      ...signItems(payload, overlay),
      mapCreditItem(payload.credit, w, {
        ink: createMapInk(TEXT_COLOR, opacity),
        labelSizePx,
        opacity,
        row: payload.creditRow,
      }),
    ],
  };
}

function plumeItems({
  viewportWidthPx,
  viewportHeightPx,
  camera = IDENTITY_SCENE_CAMERA,
  frame = EARTH_FIXED_SCENE_REFERENCE_FRAME,
  layerOpacity,
  payload: { plume },
}: MapOverlayOptions<TropicalStormsPayload>): Items {
  if (!plume) return [];
  return sceneDestRectsFromIdentityWorldWrapped(viewportWidthPx, viewportHeightPx, camera, frame).map(
    ({ x, y, width, height }) => ({
      kind: "rasterPatch",
      x,
      y,
      destWidth: width,
      destHeight: height,
      ...plume,
      alpha: layerOpacity,
    }),
  );
}

function runItems({ runs }: TropicalStormsPayload, { screen, h, widthPx, opacity }: MapOverlay): Items {
  return runs.flatMap((lines) =>
    mapLineItems(lines, screen, h, {
      ink: createMapInk(RUN_COLOR, opacity),
      alpha: RUN_ALPHA,
      widthPx: widthPx * RUN_WIDTH,
      opacity,
      casingAlpha: 0,
    }),
  );
}

/** How far winds reach around each storm, one area within the other. */
function reachItems({ storms }: TropicalStormsPayload, { screen, w, opacity }: MapOverlay): Items {
  return storms.flatMap(({ at }) =>
    (at.reach ?? []).flatMap((quadrants, i) => {
      if (Math.max(...quadrants) <= 0) return [];
      const path = createPathBuilder();
      for (const x of copiesNearView(screen, at.lonDeg, w)) {
        reachOutline(at, quadrants).forEach(({ lonDeg, latDeg }, k) => {
          const px = x + (lonDeg - at.lonDeg) * screen.pxPerDeg;
          if (k === 0) path.moveTo(px, screen.y(latDeg));
          else path.lineTo(px, screen.y(latDeg));
        });
        path.closePath();
      }
      const ink = createMapInk(colorOf(at), opacity);
      return [
        createDescriptorPathItem({
          pathDescriptor: path.build(),
          fill: ink(REACH_ALPHA[i]!),
          stroke: ink(REACH_ALPHA[i]! * 2),
          strokeWidthPx: 1,
        }),
      ];
    }),
  );
}

const KM_PER_NAUTICAL_MILE = 1.852;

/** Each distance holds in the middle of its quadrant, and goes over into the next one. */
function reachOutline(at: StormFix, quadrants: StormQuadrants): LonLat[] {
  const points: LonLat[] = [];
  for (let bearingDeg = 0; bearingDeg < 360; bearingDeg += 6) {
    const quarter = (bearingDeg + 315) / 90;
    const from = Math.floor(quarter);
    const t = (1 - Math.cos((quarter - from) * Math.PI)) / 2;
    const nm = quadrants[from % 4]! * (1 - t) + quadrants[(from + 1) % 4]! * t;
    const { lonDeg, latDeg } = pointAhead(at, bearingDeg, nm * KM_PER_NAUTICAL_MILE);
    points.push({ lonDeg: nearestEquivalentLongitudeDeg(lonDeg, at.lonDeg), latDeg });
  }
  return points;
}

function pathItems({ storms }: TropicalStormsPayload, overlay: MapOverlay): Items {
  const { screen, h, widthPx, opacity, labelSizePx } = overlay;
  const outcomes = storms.flatMap(({ outcome }) => (outcome.length > 1 ? [lineOf(outcome)] : []));
  const byStrength = (paths: readonly (readonly StormFix[])[], dashPx?: number): Items => {
    const lines = linesByStrength(paths);
    return STORM_STRENGTHS.flatMap((strength) =>
      mapLineItems(lines[strength], screen, h, {
        ink: createMapInk(STORM_COLORS[strength], opacity),
        alpha: 0.95,
        widthPx: widthPx * TRACK_WIDTH,
        opacity,
        ...(dashPx ? { dashPx } : {}),
      }),
    );
  };
  return [
    ...mapLineItems(outcomes, screen, h, {
      ink: createMapInk(OUTCOME_COLOR, opacity),
      alpha: 0.75,
      widthPx,
      opacity,
      dashPx: Math.max(2, labelSizePx * DASH_EM * 0.35),
    }),
    ...byStrength(storms.map(({ past }) => past)),
    ...byStrength(
      storms.map(({ forecast }) => forecast),
      labelSizePx * DASH_EM,
    ),
  ];
}

function lineOf(path: readonly StormFix[]): MapLine {
  return createMapLine(Float32Array.from(path.flatMap(({ lonDeg, latDeg }) => [lonDeg, latDeg])));
}

/** Cuts paths where the strength changes. */
function linesByStrength(
  paths: readonly (readonly StormFix[])[],
): Record<StormStrength, MapLine[]> {
  const lines = Object.fromEntries(STORM_STRENGTHS.map((strength) => [strength, []])) as unknown as Record<
    StormStrength,
    MapLine[]
  >;
  for (const path of paths) {
    for (let start = 0; start < path.length - 1; ) {
      const strength = stormStrength(path[start]!.windKt);
      let end = start + 1;
      while (end < path.length - 1 && stormStrength(path[end]!.windKt) === strength) end++;
      lines[strength].push(lineOf(path.slice(start, end + 1)));
      start = end;
    }
  }
  return lines;
}

function colorOf({ windKt }: StormFix): string {
  return STORM_COLORS[stormStrength(windKt)];
}

/** The signs of the storms, of those that may form, and of each day of a forecast, with their names. */
function signItems(payload: TropicalStormsPayload, { screen, w, opacity, labelSizePx }: MapOverlay): Items {
  const { storms, forming, turn, pinNames, presentation } = payload;
  const copies = (at: { lonDeg: number; latDeg: number }): { x: number; y: number }[] =>
    copiesNearView(screen, at.lonDeg, w).map((x) => ({ x, y: screen.y(at.latDeg) }));
  const textInk = createMapInk(TEXT_COLOR, opacity);
  const darkInk = createMapInk(DARK, opacity);

  const signs = storms.flatMap(({ storm, at }) => {
    const strength = stormStrength(at.windKt);
    const radiusPx = labelSizePx * (SIGN_EM + STRONGER_EM * STORM_STRENGTHS.indexOf(strength));
    return copies(at).map((place) => ({
      ...place,
      text: storm.name,
      strength,
      radiusPx,
      isSouth: at.latDeg < 0,
    }));
  });
  const formingSigns = forming.flatMap((storm) =>
    copies(storm).map((place) => ({
      ...place,
      text: `May form · ${Math.round(storm.chance * 20) * 5}%`,
    })),
  );
  const dayMarks = storms.flatMap(({ days }) =>
    days.flatMap((at, i) =>
      copies(at).map((place) => ({ ...place, text: `${(i + 1) * 24} h`, color: colorOf(at) })),
    ),
  );

  const taken = pinNameBoxes(pinNames, screen, w);
  const names = presentation.showLabels
    ? placePointLabels([...signs, ...formingSigns], taken, {
        sizePx: labelSizePx,
        pointRadiusPx: labelSizePx * 0.95,
        marginPx: labelSizePx * NAME_MARGIN_EM,
        allPointsDrawn: true,
      })
    : [];
  const daySizePx = labelSizePx * DAY_LABEL_SIZE;
  const dayNames = presentation.showLabels
    ? placePointLabels(
        dayMarks,
        [
          ...taken,
          ...signs.map(({ x, y, radiusPx }) => boxAround(x, y, radiusPx * 1.6, radiusPx * 1.6)),
          ...names.map(({ labelX, labelY, text, align }) => {
            const halfWidth = (text.length * labelSizePx * 0.56) / 2;
            const middleX = labelX + (align === "left" ? halfWidth : align === "right" ? -halfWidth : 0);
            return boxAround(middleX, labelY, halfWidth, labelSizePx * 0.6);
          }),
        ],
        {
          sizePx: daySizePx,
          pointRadiusPx: labelSizePx * DOT_EM,
          marginPx: daySizePx * 0.3,
          allPointsDrawn: true,
        },
      )
    : [];

  return [
    ...dayMarks.map(({ x, y, color }) => {
      const dot = createPathBuilder();
      dot.arc(x, y, labelSizePx * DOT_EM, 0, 2 * Math.PI);
      return createDescriptorPathItem({
        pathDescriptor: dot.build(),
        fill: createMapInk(color, opacity)(1),
        stroke: darkInk(0.8),
        strokeWidthPx: Math.max(1, labelSizePx * 0.07),
      });
    }),
    ...formingSigns.map(({ x, y }) => {
      const ring = createPathBuilder();
      ring.arc(x, y, labelSizePx * FORMING_EM, 0, 2 * Math.PI);
      return createDescriptorPathItem({
        pathDescriptor: ring.build(),
        fill: darkInk(0.35),
        stroke: createMapInk(RUN_COLOR, opacity)(0.95),
        strokeWidthPx: Math.max(1.5, labelSizePx * 0.13),
      });
    }),
    ...signs.flatMap((sign) => stormSign(sign, turn, { opacity, darkInk })),
    ...names.map(({ labelX, labelY, text, align }) =>
      mapTextItem({ x: labelX, y: labelY }, text, {
        fill: textInk(0.97),
        sizePx: labelSizePx,
        opacity,
        align,
      }),
    ),
    ...dayNames.map(({ labelX, labelY, text, align }) =>
      mapTextItem({ x: labelX, y: labelY }, text, {
        fill: textInk(0.85),
        sizePx: daySizePx,
        opacity,
        align,
      }),
    ),
  ];
}

function boxAround(x: number, y: number, halfWidth: number, halfHeight: number) {
  return { left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight };
}

/** A disc with two arms, as on weather maps: turning, with its category in it, and open when it is weaker. */
function stormSign(
  {
    x,
    y,
    radiusPx,
    strength,
    isSouth,
  }: { x: number; y: number; radiusPx: number; strength: StormStrength; isSouth: boolean },
  turn: number,
  { opacity, darkInk }: { opacity: number; darkInk: MapInk },
): Items {
  const ink = createMapInk(STORM_COLORS[strength], opacity);
  const category = stormCategory(strength);
  const glowPx = radiusPx * GLOW;
  const eye = createPathBuilder();
  eye.arc(x, y, radiusPx * 0.5, 0, 2 * Math.PI);
  // Storms turn clockwise in the south, and their arms trail behind.
  const turnsBy = isSouth ? 1 : -1;
  return [
    {
      kind: "radialGradientFill",
      x0: x,
      y0: y,
      r0: 0,
      x1: x,
      y1: y,
      r1: glowPx,
      stops: [
        { offset: 0, color: ink(0.5) },
        { offset: 0.45, color: ink(0.2) },
        { offset: 1, color: ink(0) },
      ],
      clipCx: x,
      clipCy: y,
      clipR: glowPx,
    },
    createDescriptorPathItem({
      pathDescriptor: signOutline(x, y, radiusPx, turnsBy * turn, -turnsBy, strength !== "depression"),
      fill: ink(1),
      stroke: darkInk(0.8),
      strokeWidthPx: Math.max(1, radiusPx * 0.14),
    }),
    ...(category > 0
      ? [
          mapTextItem({ x, y }, String(category), {
            fill: darkInk(1),
            sizePx: radiusPx * 1.45,
            opacity: 0,
          }),
        ]
      : [createDescriptorPathItem({ pathDescriptor: eye.build(), fill: darkInk(0.9) })]),
  ];
}

/** How far an arm goes round, and how far out its tip is. */
const ARM_TURN = 1.9;
const ARM_REACH = 1.75;
const ARM_STEPS = 10;

/** One outline around the disc and both arms. */
function signOutline(
  x: number,
  y: number,
  radiusPx: number,
  startAngle: number,
  armSide: number,
  hasArms: boolean,
): RenderPathDescriptor {
  const path = createPathBuilder();
  if (!hasArms) {
    path.arc(x, y, radiusPx, 0, 2 * Math.PI);
    return path.build();
  }
  let isFirst = true;
  const add = (angle: number, distance: number): void => {
    const px = x + Math.cos(startAngle + armSide * angle) * radiusPx * distance;
    const py = y + Math.sin(startAngle + armSide * angle) * radiusPx * distance;
    if (isFirst) path.moveTo(px, py);
    else path.lineTo(px, py);
    isFirst = false;
  };
  for (const arm of [0, Math.PI]) {
    // Out along the back of the arm to its tip, in along its front, and on round the disc.
    for (let i = 0; i <= ARM_STEPS; i++) {
      const t = i / ARM_STEPS;
      add(arm + ARM_TURN * t, 1 + (ARM_REACH - 1) * Math.sin((t * Math.PI) / 2));
    }
    for (let i = ARM_STEPS - 1; i >= 0; i--) {
      const t = i / ARM_STEPS;
      add(arm + ARM_TURN * (0.45 + 0.55 * t), 1 + (ARM_REACH - 1) * t ** 2.4);
    }
    for (let angle = ARM_TURN * 0.45 + 0.2; angle < Math.PI; angle += 0.2) add(arm + angle, 1);
  }
  path.closePath();
  return path.build();
}
