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

import type {
  CloudsArchiveImage,
  CloudsArchiveRequest,
  LoadCloudsArchiveImage,
} from "./cloudsArchiveImages";

/** A null request withdraws the job. */
export type CloudsArchiveJob = Readonly<{ id: number; request: CloudsArchiveRequest | null }>;
export type CloudsArchiveReply = Readonly<{ id: number }> &
  (Readonly<{ image: CloudsArchiveImage | null }> | Readonly<{ error: string }>);

type Waiting = Readonly<{
  resolve: (image: CloudsArchiveImage | null) => void;
  reject: (reason: Error) => void;
}>;

/** The worker holds tens of megabytes of decoded images, so it goes once it has been idle. */
const IDLE_MS = 2 * 60_000;

const startWorker = (): Worker =>
  new Worker(new URL("./cloudsArchive.worker.ts", import.meta.url), { type: "module" });

/** Loads images in a worker, started at the first request. */
export function createCloudsArchiveWorkerClient(
  start: () => Worker = startWorker,
): LoadCloudsArchiveImage {
  const waiting = new Map<number, Waiting>();
  let worker: Worker | null = null;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let lastId = 0;

  const stop = (): void => {
    worker?.terminate();
    worker = null;
  };

  const settle = (id: number): Waiting | undefined => {
    const job = waiting.get(id);
    waiting.delete(id);
    clearTimeout(idle);
    if (waiting.size === 0) idle = setTimeout(stop, IDLE_MS);
    return job;
  };

  const running = (): Worker => {
    if (worker !== null) return worker;
    worker = start();
    worker.onmessage = ({ data }: MessageEvent<CloudsArchiveReply>) => {
      const job = settle(data.id);
      if ("error" in data) job?.reject(new Error(data.error));
      else job?.resolve(data.image);
    };
    worker.onerror = () => {
      for (const id of [...waiting.keys()]) settle(id)?.reject(new Error("clouds worker failed"));
      stop();
    };
    return worker;
  };

  return (request, signal) =>
    new Promise((resolve, reject) => {
      signal.throwIfAborted();
      clearTimeout(idle);
      const id = ++lastId;
      waiting.set(id, { resolve, reject });
      const target = running();
      target.postMessage({ id, request } satisfies CloudsArchiveJob);
      signal.addEventListener(
        "abort",
        () => {
          if (!waiting.has(id)) return;
          target.postMessage({ id, request: null } satisfies CloudsArchiveJob);
          settle(id)?.reject(new Error("aborted"));
        },
        { once: true },
      );
    });
}
