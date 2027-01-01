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
/** As many aircraft as OpenSky hears on a busy day, all made up: its own data may not be passed on (ADR 0060). */

import { distanceKm, greatCircleLonLat, initialBearingDeg, type LonLat } from "../core/greatCircle";
import { type AircraftSnapshot, aircraftSnapshot } from "../core/liveAircraft";
import { AIRCRAFT_KINDS, type RelayAircraftRow } from "../relay/relayApi";

export const LIVE_AIRCRAFT_SCENARIO_UTC = "2026-06-21T15:00:00.000Z";

const COUNT = 8000;
/** Those that stay near where they took off. */
const LOCAL_SHARE = 0.22;

/** Longitude, latitude, and how many of the flights use it. */
const HUBS: readonly (readonly [lonDeg: number, latDeg: number, weight: number])[] = [
  [-84.4, 33.6, 10], [-97, 32.9, 9], [-104.7, 39.9, 8], [-87.9, 42, 9], [-118.4, 33.9, 8],
  [-73.8, 40.6, 9], [-80.3, 25.8, 6], [-122.3, 47.4, 4], [-122.4, 37.6, 5], [-112, 33.4, 4],
  [-71, 42.4, 4], [-79.6, 43.7, 5], [-99.1, 19.4, 5], [-95.3, 30, 5], [-81, 35.2, 4],
  [-46.5, -23.4, 4], [-58.5, -34.8, 2], [-70.8, -33.4, 2], [-74.1, 4.7, 3], [-0.5, 51.5, 10],
  [2.5, 49, 8], [8.6, 50, 8], [4.8, 52.3, 7], [-3.6, 40.5, 6], [2.1, 41.3, 5],
  [12.2, 41.8, 5], [11.8, 48.4, 5], [28.8, 41.3, 8], [16.6, 48.1, 4], [12.6, 55.6, 4],
  [11.1, 60.2, 3], [21, 52.2, 3], [23.9, 37.9, 4], [-9.1, 38.8, 3], [-6.3, 53.4, 3],
  [55.4, 25.3, 8], [51.6, 25.3, 5], [46.7, 24.9, 3], [31.4, 30.1, 2], [39.3, -4, 1],
  [28.2, -26.1, 2], [3.3, 6.6, 1], [77.1, 28.6, 5], [72.9, 19.1, 4], [77.7, 13.2, 3],
  [100.7, 13.7, 5], [104, 1.4, 5], [101.7, 2.7, 4], [106.7, -6.1, 4], [121, 14.5, 2],
  [113.9, 22.3, 4], [121.2, 25.1, 3], [126.4, 37.5, 5], [139.8, 35.5, 7], [135.2, 34.4, 3],
  [151.2, -33.9, 4], [144.8, -37.7, 3], [153.1, -27.4, 2], [174.8, -37, 2], [-157.9, 21.3, 2],
];
const AIRLINES = ["DLH", "BAW", "AFR", "UAL", "DAL", "AAL", "KLM", "UAE", "QTR", "THY", "RYR", "ANA"];

export function buildLiveAircraftScenario(): AircraftSnapshot {
  const random = seededRandom(157);
  const between = (least: number, most: number): number => least + random() * (most - least);
  const hubs = HUBS.flatMap(([lonDeg, latDeg, weight]) =>
    Array.from({ length: weight }, (): LonLat => ({ lonDeg, latDeg })),
  );
  const near = ({ lonDeg, latDeg }: LonLat, deg: number): LonLat => ({
    lonDeg: lonDeg + between(-deg, deg),
    latDeg: latDeg + between(-deg, deg) * 0.8,
  });
  const anyHub = (): LonLat => hubs[Math.floor(random() * hubs.length)]!;

  const local = (at: LonLat, i: number): RelayAircraftRow => {
    const { lonDeg, latDeg } = near(at, 6);
    const isHelicopter = random() < 0.2;
    return [
      address(i),
      random() < 0.8 ? `N${100 + (i % 900)}LB` : null,
      lonDeg,
      latDeg,
      Math.round(between(8, 90)) * 100,
      Math.round(between(80, 170)),
      random() < 0.05 ? null : between(0, 360),
      0,
      Math.round(between(0, 15)),
      AIRCRAFT_KINDS.indexOf(isHelicopter ? "helicopter" : "light"),
    ];
  };
  const airliner = (from: LonLat, i: number): RelayAircraftRow => {
    // Most flights are short.
    const others = Array.from({ length: random() < 0.2 ? 1 : 12 }, () => near(anyHub(), 5));
    const byDistance = others.sort((a, b) => distanceKm(from, a) - distanceKm(from, b));
    const to = byDistance.find((other) => distanceKm(from, other) > 300) ?? near(from, 9);
    const km = distanceKm(from, to);
    const way = greatCircleLonLat([from, to]);
    const steps = way.length / 2 - 1;
    const share = between(0.02, 0.98);
    const step = Math.min(steps - 1, Math.floor(share * steps));
    const part = share * steps - step;
    const point = (k: number): LonLat => ({ lonDeg: way[k * 2]!, latDeg: way[k * 2 + 1]! });
    const a = point(step);
    const b = point(step + 1);
    const at = {
      lonDeg: a.lonDeg + (b.lonDeg - a.lonDeg) * part,
      latDeg: a.latDeg + (b.latDeg - a.latDeg) * part,
    };
    const kmToGround = Math.min(share, 1 - share) * km;
    const height = Math.min(1, kmToGround / 200);
    const isHeavy = km > 5000;
    return [
      address(i),
      `${AIRLINES[i % AIRLINES.length]!}${1 + (i % 1999)}`,
      ((((at.lonDeg + 180) % 360) + 360) % 360) - 180,
      at.latDeg,
      Math.round((height * between(30, 40)) * 10) * 100,
      Math.round(180 + height * 300),
      initialBearingDeg(a, b),
      height === 1 ? 0 : share < 0.5 ? 1800 : -1600,
      Math.round(between(0, 15)),
      AIRCRAFT_KINDS.indexOf(isHeavy ? "heavy" : "other"),
    ];
  };
  return aircraftSnapshot({
    provider: "openSky",
    atMs: Date.parse(LIVE_AIRCRAFT_SCENARIO_UTC) - 60_000,
    aircraft: Array.from({ length: COUNT }, (_, i) =>
      i < COUNT * LOCAL_SHARE ? local(anyHub(), i) : airliner(near(anyHub(), 2), i),
    ),
    asksLeft: null,
  });
}

const address = (i: number): string => (0xf00000 + i).toString(16);

/** The same numbers every time (Mulberry32). */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
