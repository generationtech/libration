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

import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { decodeEarthMap } from "./earthMap";
import { FLIGHT_ROUTES_AIRPORTS, FLIGHT_ROUTES_DENSITY_IDS, withGreatCircles } from "./flightRoutes";

const ends = decodeEarthMap(gunzipSync(readFileSync("src/assets/earth/flight-routes.bin")));

describe("the bundled flight routes", () => {
  it("go only between the airports that are shown with them", () => {
    expect(ends.places).toHaveLength(FLIGHT_ROUTES_AIRPORTS.many);
    for (const id of FLIGHT_ROUTES_DENSITY_IDS) {
      const shown = new Set(
        ends.places
          .slice(0, FLIGHT_ROUTES_AIRPORTS[id])
          .map(({ lonDeg, latDeg }) => `${lonDeg.toFixed(2)} ${latDeg.toFixed(2)}`),
      );
      const strays = ends.lines[id]!.flatMap(({ lonLat: [points] }) =>
        [0, 2].map((i) => `${points![i]!.toFixed(2)} ${points![i + 1]!.toFixed(2)}`),
      ).filter((at) => !shown.has(at));
      expect(strays).toEqual([]);
    }
  });

  it("have places that are right", () => {
    const placeOf = (name: string) => ends.places.find((place) => place.name === name);
    expect(placeOf("London")).toMatchObject({ lonDeg: -0.46, latDeg: 51.47 });
    expect(placeOf("Sydney")).toMatchObject({ lonDeg: 151.18, latDeg: -33.95 });
  });

  it("bend to the shortest way, and go on past the date line", () => {
    const { few } = withGreatCircles(ends).lines;
    expect(few).toHaveLength(ends.lines.few!.length);
    expect(Math.max(...few!.map(({ bounds }) => bounds.north))).toBeGreaterThan(80);
    expect(Math.max(...few!.map(({ bounds }) => bounds.east - bounds.west))).toBeLessThanOrEqual(180);
    expect(few!.some(({ bounds }) => bounds.east > 180 || bounds.west < -180)).toBe(true);
  });
});
