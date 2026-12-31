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
/** One flight as adsb.lol recorded it (ODbL 1.0), thinned, for the `live-flight` scenario. */

import type { WatchedFlight } from "../core/watchedFlight";
import type { FlightPoint } from "../relay/relayApi";

export const LIVE_FLIGHT_SCENARIO_UTC = "2026-12-31T02:15:15.000Z";

/** Seconds before the last one, longitude, latitude, altitude in feet or null on the ground. */
const RECORDED: readonly (readonly [number, number, number, number | null])[] = [
  [19111, -73.791, 40.642, null],
  [19109, -73.791, 40.642, null],
  [18361, -73.784, 40.635, null],
  [17882, -73.777, 40.63, null],
  [17880, -73.778, 40.631, -25],
  [17849, -73.8, 40.641, 325],
  [17818, -73.827, 40.647, 1300],
  [17786, -73.856, 40.628, 2150],
  [17756, -73.87, 40.6, 3350],
  [17724, -73.838, 40.573, 4125],
  [17685, -73.78, 40.553, 5825],
  [17310, -72.968, 40.57, 18125],
  [16845, -71.745, 40.877, 27875],
  [16376, -70.244, 41.233, 33875],
  [15911, -68.719, 41.691, 39000],
  [15696, -68.018, 41.901, 39000],
  [15500, -67.391, 42.085, 39000],
  [15163, -66.365, 42.511, 39000],
  [14685, -64.921, 43.199, 39000],
  [14212, -63.458, 43.861, 39000],
  [13739, -61.957, 44.507, 39000],
  [13285, -60.481, 45.111, 39000],
  [11977, -56.133, 46.709, 39000],
  [11921, -55.943, 46.773, 39000],
  [11720, -55.257, 47.001, 39000],
  [11245, -53.618, 47.52, 39000],
  [10773, -51.966, 48.01, 39000],
  [10526, -51.075, 48.237, 39000],
  [1546, -15.379, 51.046, 41000],
  [1068, -13.45, 51.075, 41025],
  [600, -11.581, 51.145, 41000],
  [139, -9.789, 51.183, 41000],
  [0, -9.257, 51.19, 41000],
];

export function buildLiveFlightScenario(): WatchedFlight {
  const lastMs = Date.parse(LIVE_FLIGHT_SCENARIO_UTC) - 60_000;
  const points = RECORDED.map(
    ([agoS, lonDeg, latDeg, altitudeFt]): FlightPoint => ({
      atMs: lastMs - agoS * 1000,
      lonDeg,
      latDeg,
      onGround: altitudeFt === null,
      altitudeFt,
    }),
  );
  return {
    provider: "adsbLol",
    label: "LH 401",
    airlineName: "Lufthansa",
    callSign: "DLH401",
    aircraft: "3c6704",
    registration: "D-AIXD",
    typeCode: "A359",
    typeName: "AIRBUS A-350-900",
    points,
    fix: { ...points[points.length - 1]!, speedKt: 524.1, headingDeg: 89.1, climbFtMin: 64 },
  };
}
