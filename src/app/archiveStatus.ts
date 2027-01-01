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

/** What the Config panel says about each live layer while another time is shown. */

import type { ArchiveStatus } from "../lifecycle";

export type ArchivedLayer = "iss" | "earthquakes" | "earlierEarthquakes" | "clouds";
export type ArchiveStatuses = Readonly<Record<ArchivedLayer, ArchiveStatus | null>>;

export const NO_ARCHIVE_STATUSES: ArchiveStatuses = {
  iss: null,
  earthquakes: null,
  earlierEarthquakes: null,
  clouds: null,
};

const COPY: Readonly<Record<ArchivedLayer, Readonly<Record<ArchiveStatus, string>>>> = {
  earthquakes: {
    shown: "Earthquakes of the time shown, from the USGS catalogue.",
    loading: "Loading past earthquakes…",
    error: "The USGS catalogue could not be read. Trying again shortly.",
    missing: "The USGS catalogue has no earthquakes for this time.",
    before: "The USGS catalogue does not go back this far.",
    future: "Earthquakes cannot be shown for a time that has not happened yet.",
    fast: "Earthquakes are not shown at this speed.",
  },
  earlierEarthquakes: {
    shown: "Older ones come from the USGS catalogue.",
    loading: "Loading earthquakes older than a day…",
    error: "Earthquakes older than a day could not be read. Trying again shortly.",
    missing: "The USGS catalogue has no older earthquakes for this time.",
    before: "The USGS catalogue does not go back this far.",
    future: "Earthquakes cannot be shown for a time that has not happened yet.",
    fast: "Earthquakes older than a day are not shown at this speed.",
  },
  iss: {
    shown: "The ISS at the time shown, from archived orbital data.",
    loading: "Loading the ISS orbit for this time…",
    error: "The ISS orbit archive could not be read. Trying again shortly.",
    missing: "No ISS orbit is known near this time.",
    before: "The ISS had not been launched yet.",
    future: "The ISS orbit is only known about a day ahead.",
    fast: "The ISS moves too fast to show at this speed.",
  },
  clouds: {
    shown: "Clouds of the time shown, from archived satellite images.",
    loading: "Loading past clouds…",
    error: "The satellite image archive could not be read. Trying again shortly.",
    missing: "There are no satellite images for this time.",
    before: "The satellite image archive does not go back this far.",
    future: "Clouds cannot be shown for a time that has not happened yet.",
    fast: "Clouds are not shown at this speed.",
  },
};

export function archiveStatusCopy(layer: ArchivedLayer, status: ArchiveStatus): string {
  return COPY[layer][status];
}
