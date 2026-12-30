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
import {
  DEVICE_PLACE_ID,
  applyStartingPlace,
  longitudeOfTimeZoneDeg,
  startingPlaceInUse,
  startingPlaces,
  suitDevice,
} from "./startingPlace";
import { defaultLibrationConfigV2 } from "./v2/librationConfig";

const NOW = Date.UTC(2030, 5, 15);

const suited = (timeZone: string, hour24 = false) =>
  suitDevice(defaultLibrationConfigV2(), { timeZone, hour24 }, NOW).chrome.displayTime;

describe("starting place", () => {
  it("takes the reference city that keeps the device's time", () => {
    expect(suited("Asia/Tokyo").topBandAnchor).toEqual({ mode: "fixedCity", cityId: "city.tokyo" });
    expect(suited("Asia/Calcutta").topBandAnchor).toEqual({
      mode: "fixedCity",
      cityId: "city.mumbai",
    });
  });

  it("leaves the usual city where it already keeps the device's time", () => {
    expect(suited("America/New_York").topBandAnchor).toEqual(
      defaultLibrationConfigV2().chrome.displayTime.topBandAnchor,
    );
  });

  it("uses the time zone itself where no city keeps its time", () => {
    const displayTime = suited("Europe/Paris", true);
    expect(displayTime).toMatchObject({
      referenceTimeZone: { source: "system" },
      topBandAnchor: { mode: "fixedLongitude", longitudeDeg: 15 },
      topBandMode: "local24",
    });
    expect(startingPlaceInUse(displayTime, "Europe/Paris", NOW)).toBe(DEVICE_PLACE_ID);
    expect(startingPlaces("Europe/Paris")[0]).toEqual({
      id: DEVICE_PLACE_ID,
      label: "Your time zone (Paris)",
    });
    expect(startingPlaces("Asia/Tokyo").some(({ id }) => id === DEVICE_PLACE_ID)).toBe(false);
  });

  it("puts a zone at the meridian of its winter clock", () => {
    expect(longitudeOfTimeZoneDeg("America/Chicago", NOW)).toBe(-90);
    expect(longitudeOfTimeZoneDeg("Pacific/Auckland", NOW)).toBe(180);
    expect(longitudeOfTimeZoneDeg("Pacific/Kiritimati", NOW)).toBe(-150);
    expect(longitudeOfTimeZoneDeg("UTC", NOW)).toBe(0);
  });

  it("lets a chosen city set the clock again", () => {
    const config = defaultLibrationConfigV2();
    config.chrome.displayTime.referenceTimeZone = { source: "fixed", timeZone: "UTC" };
    expect(startingPlaceInUse(config.chrome.displayTime, "UTC", NOW)).toBeNull();
    applyStartingPlace(config, "city.cairo", "UTC", NOW);
    expect(startingPlaceInUse(config.chrome.displayTime, "UTC", NOW)).toBe("city.cairo");
  });
});
