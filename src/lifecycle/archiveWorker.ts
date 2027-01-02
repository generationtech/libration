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

/** Loads the images of an archive in a worker: the page's side, and the worker's. */

/** A null request withdraws the job. */
export type ArchiveJob<Request> = Readonly<{ id: number; request: Request | null }>;
export type ArchiveReply<Image> = Readonly<{ id: number }> &
  (Readonly<{ image: Image | null }> | Readonly<{ error: string }>);

export type LoadInWorker<Request, Image> = (
  request: Request,
  signal: AbortSignal,
) => Promise<Image | null>;

type Waiting<Image> = Readonly<{
  resolve: (image: Image | null) => void;
  reject: (reason: Error) => void;
}>;

const IDLE_MS = 2 * 60_000;

/**
 * Loads through a worker, started at the first request. It holds tens of megabytes of what it
 * decoded, so it goes once it has been idle.
 */
export function createArchiveWorkerClient<Request, Image>(
  start: () => Worker,
  idleMs = IDLE_MS,
): LoadInWorker<Request, Image> {
  const waiting = new Map<number, Waiting<Image>>();
  let worker: Worker | null = null;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let lastId = 0;

  const stop = (): void => {
    worker?.terminate();
    worker = null;
  };

  const settle = (id: number): Waiting<Image> | undefined => {
    const job = waiting.get(id);
    waiting.delete(id);
    clearTimeout(idle);
    if (waiting.size === 0) idle = setTimeout(stop, idleMs);
    return job;
  };

  const running = (): Worker => {
    if (worker !== null) return worker;
    worker = start();
    worker.onmessage = ({ data }: MessageEvent<ArchiveReply<Image>>) => {
      const job = settle(data.id);
      if ("error" in data) job?.reject(new Error(data.error));
      else job?.resolve(data.image);
    };
    worker.onerror = () => {
      for (const id of [...waiting.keys()]) settle(id)?.reject(new Error("archive worker failed"));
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
      target.postMessage({ id, request } satisfies ArchiveJob<Request>);
      signal.addEventListener(
        "abort",
        () => {
          if (!waiting.has(id)) return;
          target.postMessage({ id, request: null } satisfies ArchiveJob<Request>);
          settle(id)?.reject(new Error("aborted"));
        },
        { once: true },
      );
    });
}

type WorkerScope<Request, Image> = {
  postMessage(reply: ArchiveReply<Image>, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<ArchiveJob<Request>>) => void) | null;
};

/** Answers requests with `load`, from inside a worker. */
export function serveArchiveJobs<Request, Image>(
  load: LoadInWorker<Request, Image>,
  transferOf: (image: Image) => Transferable[],
): void {
  const scope = self as unknown as WorkerScope<Request, Image>;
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
        (image) => scope.postMessage({ id, image }, image === null ? [] : transferOf(image)),
        (error: unknown) => {
          scope.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
        },
      )
      .finally(() => running.delete(id));
  };
}
