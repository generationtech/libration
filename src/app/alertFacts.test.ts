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
import { NO_ALERTS, type AlertSettings } from "../config/alertSettings";
import { defaultLibrationConfigV2 } from "../config/v2/librationConfig";
import { addCustomPin } from "../config/v2/pins";
import { alertPlaces, sourcesForAlerts } from "./alertFacts";

const ALL: AlertSettings = {
  ...NO_ALERTS,
  earthquakes: { on: true, fromMagnitude: 6 },
  eruptions: { on: true },
  storms: { on: true },
  aurora: { on: true, fromChance: 30 },
  iss: { on: true },
};
const armed = (settings: AlertSettings, hasPlaces: boolean) =>
  Object.entries(sourcesForAlerts(settings, hasPlaces))
    .filter(([, isArmed]) => isArmed)
    .map(([source]) => source);

describe("places of alerts", () => {
  it("are the reference city and the user's own pins that are on", () => {
    const config = defaultLibrationConfigV2();
    config.chrome.displayTime.topBandAnchor = { mode: "auto" };
    expect(alertPlaces(config)).toEqual([]);
    config.chrome.displayTime.topBandAnchor = { mode: "fixedCity", cityId: "city.london" };
    addCustomPin(config, { label: "Cabin", latitude: 61, longitude: 10 });
    addCustomPin(config, { label: "Boat", latitude: 50, longitude: -30 });
    config.pins.custom = config.pins.custom.map((pin) =>
      pin.label === "Boat" ? { ...pin, enabled: false } : pin,
    );
    expect(alertPlaces(config).map(({ name }) => name)).toEqual(["London", "Cabin"]);
  });

  it("count a pin in the reference city once", () => {
    const config = defaultLibrationConfigV2();
    config.chrome.displayTime.topBandAnchor = { mode: "fixedCity", cityId: "city.london" };
    addCustomPin(config, { label: "Home", latitude: 51.6, longitude: -0.1 });
    expect(alertPlaces(config).map(({ name }) => name)).toEqual(["Home"]);
  });
});

describe("sources for alerts", () => {
  it("are none while all is off", () => {
    expect(armed(NO_ALERTS, true)).toEqual([]);
  });

  it("are left alone when they could lead to nothing", () => {
    expect(armed(ALL, true)).toHaveLength(5);
    expect(armed(ALL, false)).toEqual(["earthquakes", "volcanoes"]);
    expect(armed({ ...ALL, where: "near" }, false)).toEqual([]);
    expect(armed({ ...NO_ALERTS, iss: { on: true } }, true)).toEqual(["orbitalTracks"]);
  });
});
