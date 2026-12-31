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

/** Which airports to show, and between which there are flights. */

import { distanceKm, type LonLat } from "../../src/core/greatCircle";

export type Airport = LonLat & { readonly code: string };
export type Route = readonly [from: string, to: string];

/** An airport counts for less the nearer a better one is, up to this. */
const NEAR_KM = 1500;
/** What is left of its worth next to a better one. */
const LEAST_WORTH = 0.4;
/** Airports nearer than this are taken for the same city, which the best of them stands for. */
const SAME_CITY_KM = 80;

/** Each way counts as the same route, and a flight back to where it began as none. */
export function routesOf(pairs: readonly string[]): Route[] {
  const routes = new Map<string, Route>();
  for (const pair of pairs) {
    const [from, to] = pair.split("-").sort() as [string, string];
    if (from !== to) {
      routes.set(`${from}-${to}`, [from, to]);
    }
  }
  return [...routes.values()];
}

export function countRoutes(routes: readonly Route[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const code of routes.flat()) {
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return counts;
}

/**
 * The best airports, best first: those with many routes, and far from ones already taken. By routes alone,
 * the first hundred would nearly all be in Europe, North America, and China.
 */
export function rankAirports(
  airports: readonly Airport[],
  routeCounts: ReadonlyMap<string, number>,
  count: number,
): Airport[] {
  const left = new Map(airports.map((airport) => [airport, NEAR_KM]));
  const ranked: Airport[] = [];
  const worth = ([{ code }, nearestKm]: [Airport, number]) =>
    Math.sqrt(routeCounts.get(code) ?? 0) *
    (LEAST_WORTH + (1 - LEAST_WORTH) * (nearestKm / NEAR_KM));
  while (ranked.length < count && left.size > 0) {
    const [best] = [...left].reduce((a, b) => (worth(b) > worth(a) ? b : a));
    ranked.push(best);
    left.delete(best);
    for (const [airport, nearestKm] of left) {
      const km = distanceKm(best, airport);
      if (km < SAME_CITY_KM) {
        left.delete(airport);
      } else {
        left.set(airport, Math.min(nearestKm, km));
      }
    }
  }
  return ranked;
}
