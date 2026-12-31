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

import type { EarthMap } from "./earthMap";
import { greatCircleLonLat } from "./greatCircle";
import { createMapLine, MAP_LINE_DETAIL_DEG } from "./mapLine";
import { simplifyLine } from "./simplifyLine";

export const FLIGHT_ROUTES_DENSITY_IDS = ["few", "normal", "many"] as const;
export type FlightRoutesDensityId = (typeof FLIGHT_ROUTES_DENSITY_IDS)[number];

/**
 * How many airports each shows, best first. In the bundled map a route is of the kind `few` when both its
 * airports are among the first of these, and so on.
 */
export const FLIGHT_ROUTES_AIRPORTS: Readonly<Record<FlightRoutesDensityId, number>> = {
  few: 55,
  normal: 110,
  many: 180,
};

/** The bundled map has only the two ends of each route. This puts in the shortest way between them. */
export function withGreatCircles(map: EarthMap): EarthMap {
  const bend = (ends: Float32Array) =>
    greatCircleLonLat([
      { lonDeg: ends[0]!, latDeg: ends[1]! },
      { lonDeg: ends[2]!, latDeg: ends[3]! },
    ]);
  return {
    ...map,
    lines: Object.fromEntries(
      Object.entries(map.lines).map(([kind, lines]) => [
        kind,
        lines.map(({ lonLat }) =>
          createMapLine(Float32Array.from(simplifyLine(bend(lonLat[0]!), MAP_LINE_DETAIL_DEG[0]))),
        ),
      ]),
    ),
  };
}
