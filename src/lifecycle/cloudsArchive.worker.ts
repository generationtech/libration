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

/** Joins past satellite images away from the thread that draws the map. */

import { createCloudsArchiveImageLoader } from "./cloudsArchiveImages";
import type { CloudsArchiveJob, CloudsArchiveReply } from "./cloudsArchiveWorkerClient";

type WorkerScope = Readonly<{
  postMessage(reply: CloudsArchiveReply, transfer?: Transferable[]): void;
}> & { onmessage: ((event: MessageEvent<CloudsArchiveJob>) => void) | null };

const scope = self as unknown as WorkerScope;
const load = createCloudsArchiveImageLoader();
const running = new Map<number, AbortController>();

scope.onmessage = ({ data: { id, request } }) => {
  if (request === null) {
    running.get(id)?.abort();
    return;
  }
  const abort = new AbortController();
  running.set(id, abort);
  load(request, abort.signal)
    .then(
      (image) => {
        const transfer = image === null ? [] : [image.payloadBytes.buffer as ArrayBuffer];
        scope.postMessage({ id, image }, transfer);
      },
      (error: unknown) => {
        scope.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
      },
    )
    .finally(() => running.delete(id));
};
