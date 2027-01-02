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
import { normalizeSatellitesPresentation, shownSatelliteGroups } from "./satellitesPresentation";

describe("the look of satellites", () => {
  it("shows Tiangong and Hubble with their areas until something else is chosen", () => {
    const look = normalizeSatellitesPresentation(undefined);
    expect(shownSatelliteGroups(look)).toEqual(["tiangong", "hubble"]);
    expect(look).toMatchObject({ areas: "main", paths: true, names: true });
  });

  it("keeps what was chosen, and repairs what is not valid", () => {
    const look = normalizeSatellitesPresentation({
      groups: { hubble: { shown: false }, weather: { shown: true, color: "#102030" }, navigation: 3 },
      areas: "some",
      names: false,
    });
    expect(shownSatelliteGroups(look)).toEqual(["tiangong", "weather"]);
    expect(look.groups.weather.color).toBe("#102030");
    expect(look).toMatchObject({ areas: "main", paths: true, names: false });
    expect(normalizeSatellitesPresentation(look)).toEqual(look);
  });
});
