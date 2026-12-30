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

/** The Moon's orbit around an instant: its distance, the next perigee and apogee, and the next nodes. */

import {
  EclipticGeoMoon,
  Libration,
  NextLunarApsis,
  NextMoonNode,
  NodeEventKind,
  SearchLunarApsis,
  SearchMoonNode,
  SunPosition,
  type NodeEventInfo,
} from "astronomy-engine";
import { lunarEclipsesIntersecting, solarEclipsesIntersecting } from "./eclipse/eclipseAuthority";

export type LunarDistance = {
  /** Between the centres of the Earth and Moon. */
  readonly km: number;
  /** As seen from the Earth's centre. */
  readonly apparentDiameterDeg: number;
};

export type LunarApsis = { readonly utcMs: number; readonly km: number };

export type LunarApsides = {
  readonly perigee: LunarApsis;
  readonly apogee: LunarApsis;
  /** True on the way out to apogee. */
  readonly receding: boolean;
};

export type LunarNode = {
  readonly utcMs: number;
  /** Between the Sun and the nearer end of the line through both nodes, 0 to 90. */
  readonly sunDistanceDeg: number;
  /** The eclipse the Moon makes on this passage, when it is new or full close enough to the node. */
  readonly eclipse: "solar" | "lunar" | null;
};

export type LunarNodes = {
  /** Where the Moon crosses the Earth's orbital plane going north. */
  readonly ascending: LunarNode;
  /** Where it crosses going south. */
  readonly descending: LunarNode;
};

const DAY_MS = 86_400_000;
const SAME_EVENT_MS = 60_000;
/** An eclipse needs the Moon within about 18° of a node, which it covers in less than this. */
const ECLIPSE_NEAR_NODE_MS = 2 * DAY_MS;

export function lunarDistance(utcMs: number): LunarDistance {
  const { dist_km, diam_deg } = Libration(new Date(utcMs));
  return { km: dist_km, apparentDiameterDeg: diam_deg };
}

/**
 * Keeps the last answer of a search for coming events. It holds from the instant searched from until
 * the first of the events, so a frame rarely searches.
 */
function heldUntilFirst<T>(search: (utcMs: number) => { value: T; firstMs: number }) {
  let held: { value: T; fromMs: number; firstMs: number } | null = null;
  return (utcMs: number): T => {
    if (held === null || utcMs < held.fromMs || utcMs >= held.firstMs) {
      held = { ...search(utcMs), fromMs: utcMs };
    }
    return held.value;
  };
}

/**
 * True of an event at the instant searched from. A search from there can find it again, some
 * milliseconds off, and would then be repeated on every frame.
 */
function isBehind(event: Date, utcMs: number): boolean {
  return event.getTime() <= utcMs + SAME_EVENT_MS;
}

export const nextLunarApsides: (utcMs: number) => LunarApsides = heldUntilFirst((utcMs) => {
  let first = SearchLunarApsis(new Date(utcMs));
  if (isBehind(first.time.date, utcMs)) {
    first = NextLunarApsis(first);
  }
  const second = NextLunarApsis(first);
  const [a, b] = [first, second].map((x) => ({ utcMs: x.time.date.getTime(), km: x.dist_km })) as [
    LunarApsis,
    LunarApsis,
  ];
  const receding = first.kind === 1;
  return {
    value: receding ? { perigee: b, apogee: a, receding } : { perigee: a, apogee: b, receding },
    firstMs: a.utcMs,
  };
});

/** From the same catalogue as every other eclipse shown, which covers 1900 to 2100. */
function eclipseNear(nodeMs: number): LunarNode["eclipse"] {
  const from = nodeMs - ECLIPSE_NEAR_NODE_MS;
  const to = nodeMs + ECLIPSE_NEAR_NODE_MS;
  if (solarEclipsesIntersecting(from, to).length > 0) {
    return "solar";
  }
  return lunarEclipsesIntersecting(from, to).length > 0 ? "lunar" : null;
}

function describeNode({ time }: NodeEventInfo): LunarNode {
  const nodeLonDeg = EclipticGeoMoon(time).lon;
  const between = SunPosition(time).elon - nodeLonDeg;
  const sunDistanceDeg = Math.abs(between - 180 * Math.round(between / 180));
  const utcMs = time.date.getTime();
  return {
    utcMs,
    sunDistanceDeg,
    eclipse: eclipseNear(utcMs),
  };
}

export const nextLunarNodes: (utcMs: number) => LunarNodes = heldUntilFirst((utcMs) => {
  let first = SearchMoonNode(new Date(utcMs));
  if (isBehind(first.time.date, utcMs)) {
    first = NextMoonNode(first);
  }
  const [a, b] = [describeNode(first), describeNode(NextMoonNode(first))];
  return {
    value:
      first.kind === NodeEventKind.Ascending
        ? { ascending: a, descending: b }
        : { ascending: b, descending: a },
    firstMs: a.utcMs,
  };
});
