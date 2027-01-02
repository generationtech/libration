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

/** Paints maps of the sea and of dry land away from the thread that draws the map. */

import { serveArchiveJobs } from "./archiveWorker";
import { paintColorMap } from "./colorMapImages";

serveArchiveJobs(paintColorMap, ({ png, grid }) => [
  png.buffer as ArrayBuffer,
  grid.steps.buffer as ArrayBuffer,
]);
