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

/** Reads the fires of a day away from the thread that draws the map. */

import { serveArchiveJobs } from "./archiveWorker";
import { readWildfireDay } from "./wildfireDays";

serveArchiveJobs(readWildfireDay, ({ lonDeg, latDeg, powerMw, minute }) =>
  [lonDeg, latDeg, powerMw, minute].map(({ buffer }) => buffer as ArrayBuffer),
);
