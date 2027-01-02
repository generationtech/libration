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

import { describe, expect, it } from "vitest";
import { DEFAULT_APP_CONFIG } from "../config/appConfig";
import { airQualityPins } from "./airQualityPlaces";

const pin = (n: number, enabled = true) => ({
  id: String(n),
  label: n === 0 ? " " : `Pin ${n}`,
  latitude: 10,
  longitude: n,
  enabled,
});

describe("places for the air quality", () => {
  it("are the user's own pins, then the pinned cities, without those that are off", () => {
    const places = airQualityPins({
      ...DEFAULT_APP_CONFIG,
      visibleCityIds: DEFAULT_APP_CONFIG.visibleCityIds.slice(0, 1),
      customPins: [pin(0), pin(1, false), pin(2)],
    });
    expect(places).toHaveLength(3);
    expect(places.slice(0, 2).map(({ name }) => name)).toEqual(["your pin", "Pin 2"]);
    expect(places.every(({ isPin }) => isPin)).toBe(true);
  });

  it("are no more than the free limit allows", () => {
    const customPins = Array.from({ length: 60 }, (_, n) => pin(n));
    expect(airQualityPins({ ...DEFAULT_APP_CONFIG, customPins })).toHaveLength(40);
  });
});
