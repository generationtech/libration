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

/** Loads the bundled time zone files, each when it is first needed. */

import gridUrl from "../assets/timezones/time-zone-grid.bin?url";
import mapUrl from "../assets/timezones/time-zone-map.bin?url";
import { decodeTimeZoneGrid } from "../core/timeZoneGrid";
import { decodeTimeZoneMap } from "../core/timeZoneMap";
import { onceLoaded } from "./bundledFile";

export const loadTimeZoneGrid = onceLoaded(gridUrl, decodeTimeZoneGrid);
export const loadTimeZoneMap = onceLoaded(mapUrl, decodeTimeZoneMap);
