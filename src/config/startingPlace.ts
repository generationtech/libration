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

/** Where a person probably is and how they write the hour, from what the browser says without asking. */

import type { DisplayTimeConfig } from "./appConfig";
import { applyTopBandModeToLibrationDraft } from "./chromeDisplayTimeCommit";
import type { LibrationConfigV2 } from "./v2/librationConfig";
import { REFERENCE_CITIES } from "../data/referenceCities";
import { utcOffsetHoursForTimeZone } from "../core/timeZoneOffset";

/** The place is the device's time zone, for people far from every reference city. */
export const DEVICE_PLACE_ID = "device";

export type StartingPlace = { id: string; label: string };

/** The old name, which some browsers still give. */
const CURRENT_ZONE_NAMES: Readonly<Record<string, string>> = { "Asia/Calcutta": "Asia/Kolkata" };

const currentZoneName = (timeZone: string) => CURRENT_ZONE_NAMES[timeZone] ?? timeZone;

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The middle of the zone by its winter clock, since a zone has no longitude of its own. */
export function longitudeOfTimeZoneDeg(timeZone: string, nowMs: number): number {
  const year = new Date(nowMs).getUTCFullYear();
  const standardHours = Math.min(
    utcOffsetHoursForTimeZone(Date.UTC(year, 0, 1), timeZone),
    utcOffsetHoursForTimeZone(Date.UTC(year, 6, 1), timeZone),
  );
  const longitudeDeg = standardHours * 15;
  return longitudeDeg > 180 ? longitudeDeg - 360 : longitudeDeg;
}

function placeNameOfTimeZone(timeZone: string): string {
  return timeZone.slice(timeZone.lastIndexOf("/") + 1).replace(/_/g, " ");
}

/** The reference cities, after the device's own time zone when no city keeps its time. */
export function startingPlaces(timeZone: string): StartingPlace[] {
  const cities = REFERENCE_CITIES.map(({ id, name }) => ({ id, label: name }));
  return REFERENCE_CITIES.some((city) => city.timeZone === currentZoneName(timeZone))
    ? cities
    : [
        { id: DEVICE_PLACE_ID, label: `Your time zone (${placeNameOfTimeZone(timeZone)})` },
        ...cities,
      ];
}

export function applyStartingPlace(
  draft: LibrationConfigV2,
  placeId: string,
  timeZone: string,
  nowMs: number,
): void {
  const { displayTime } = draft.chrome;
  // A chosen zone would go on setting the clock, whatever the place.
  displayTime.referenceTimeZone = { source: "system" };
  displayTime.topBandAnchor =
    placeId === DEVICE_PLACE_ID
      ? { mode: "fixedLongitude", longitudeDeg: longitudeOfTimeZoneDeg(timeZone, nowMs) }
      : { mode: "fixedCity", cityId: placeId };
}

/** The place in use, or null when the settings say something this list cannot. */
export function startingPlaceInUse(
  { referenceTimeZone, topBandAnchor }: DisplayTimeConfig,
  timeZone: string,
  nowMs: number,
): string | null {
  if (referenceTimeZone.source !== "system") {
    return null;
  }
  if (topBandAnchor.mode === "fixedCity") {
    return topBandAnchor.cityId;
  }
  return topBandAnchor.mode === "fixedLongitude" &&
    topBandAnchor.longitudeDeg === longitudeOfTimeZoneDeg(timeZone, nowMs)
    ? DEVICE_PLACE_ID
    : null;
}

export type DeviceHabits = { timeZone: string; hour24: boolean };

export function deviceHabits(): DeviceHabits {
  const { hour12 } = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions();
  return { timeZone: deviceTimeZone(), hour24: hour12 === false };
}

/** Changes settings nobody has chosen yet to suit the device. A city that already keeps its time stays. */
export function suitDevice(
  config: LibrationConfigV2,
  { timeZone, hour24 }: DeviceHabits,
  nowMs: number,
): LibrationConfigV2 {
  const zone = currentZoneName(timeZone);
  const { topBandAnchor } = config.chrome.displayTime;
  const cityNow = REFERENCE_CITIES.find(
    (city) => topBandAnchor.mode === "fixedCity" && city.id === topBandAnchor.cityId,
  );
  if (cityNow?.timeZone !== zone) {
    const city = REFERENCE_CITIES.find((c) => c.timeZone === zone);
    applyStartingPlace(config, city?.id ?? DEVICE_PLACE_ID, timeZone, nowMs);
  }
  applyTopBandModeToLibrationDraft(config, hour24 ? "local24" : "local12");
  return config;
}
