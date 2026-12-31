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

import {
  createArchiveWorkerClient,
  type ArchiveJob,
  type ArchiveReply,
} from "./archiveWorker";
import type {
  CloudsArchiveImage,
  CloudsArchiveRequest,
  LoadCloudsArchiveImage,
} from "./cloudsArchiveImages";

export type CloudsArchiveJob = ArchiveJob<CloudsArchiveRequest>;
export type CloudsArchiveReply = ArchiveReply<CloudsArchiveImage>;

const startWorker = (): Worker =>
  new Worker(new URL("./cloudsArchive.worker.ts", import.meta.url), { type: "module" });

/** Loads images in a worker, started at the first request. */
export function createCloudsArchiveWorkerClient(
  start: () => Worker = startWorker,
): LoadCloudsArchiveImage {
  return createArchiveWorkerClient(start);
}
