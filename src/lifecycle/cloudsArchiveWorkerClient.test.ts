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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createCloudsArchiveWorkerClient,
  type CloudsArchiveJob,
  type CloudsArchiveReply,
} from "./cloudsArchiveWorkerClient";

const REQUEST = { atMs: 1, wallMs: 2, size: { width: 4, height: 2 } };
const signal = () => new AbortController().signal;

function setup() {
  const workers: { jobs: CloudsArchiveJob[]; terminated: boolean; worker: Worker }[] = [];
  const load = createCloudsArchiveWorkerClient(() => {
    const entry = { jobs: [] as CloudsArchiveJob[], terminated: false, worker: {} as Worker };
    entry.worker = {
      postMessage: (job: CloudsArchiveJob) => entry.jobs.push(job),
      terminate: () => {
        entry.terminated = true;
      },
    } as unknown as Worker;
    workers.push(entry);
    return entry.worker;
  });
  const reply = (data: CloudsArchiveReply, i = 0) =>
    workers[i]!.worker.onmessage?.({ data } as MessageEvent<CloudsArchiveReply>);
  return { load, workers, reply };
}

describe("createCloudsArchiveWorkerClient", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("matches each reply to its request", async () => {
    const { load, reply, workers } = setup();
    const first = load(REQUEST, signal());
    const second = load(REQUEST, signal());
    reply({ id: 2, image: null });
    reply({ id: 1, error: "busy" });
    await expect(second).resolves.toBeNull();
    await expect(first).rejects.toThrow("busy");
    expect(workers).toHaveLength(1);
  });

  it("tells the worker when a request is withdrawn", async () => {
    const { load, workers } = setup();
    const abort = new AbortController();
    const pending = load(REQUEST, abort.signal);
    abort.abort();
    await expect(pending).rejects.toThrow("aborted");
    expect(workers[0]!.jobs).toEqual([
      { id: 1, request: REQUEST },
      { id: 1, request: null },
    ]);
  });

  it("stops the worker once idle, and starts another when needed", async () => {
    const { load, reply, workers } = setup();
    void load(REQUEST, signal());
    vi.advanceTimersByTime(10 * 60_000);
    expect(workers[0]!.terminated).toBe(false);
    reply({ id: 1, image: null });
    vi.advanceTimersByTime(10 * 60_000);
    expect(workers[0]!.terminated).toBe(true);
    void load(REQUEST, signal());
    expect(workers).toHaveLength(2);
  });

  it("fails what was asked of a worker that breaks", async () => {
    const { load, workers } = setup();
    const pending = load(REQUEST, signal());
    workers[0]!.worker.onerror?.({} as ErrorEvent);
    await expect(pending).rejects.toThrow("worker failed");
    expect(workers[0]!.terminated).toBe(true);
  });
});
