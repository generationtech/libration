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

/**
 * CelesTrak asks to be sent one request for each update of an orbit, which comes every two hours, and to be left alone
 * after an error; it blocks those who go on. This keeps to that across reloads and tabs: what it answered is kept in
 * the browser and used again until two hours have passed.
 */

import { getLocalStorageIfAvailable } from "../config/v2/workingV2Persistence";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";

export const CELESTRAK_PAUSE_MS = 2 * 60 * 60 * 1000;
const ORIGIN = "https://celestrak.org/";
const KEY = "libration.celestrak.v1";

type LastRequest = {
  readonly url: string;
  readonly askedAtMs: number;
  /** Missing when it did not answer, or answered with an error. */
  readonly text?: string;
};

export function createCelestrakFetch({
  fetchFn = (input, init) => fetch(input, init),
  storage = getLocalStorageIfAvailable(),
  nowMs = Date.now,
}: {
  fetchFn?: LiveHttpFetchFn;
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  nowMs?: () => number;
} = {}): LiveHttpFetchFn {
  let inMemory: LastRequest | null = null;

  const read = (): LastRequest | null => {
    try {
      const kept = JSON.parse(storage?.getItem(KEY) ?? "null") as Partial<LastRequest> | null;
      return typeof kept?.url === "string" && typeof kept.askedAtMs === "number"
        ? { url: kept.url, askedAtMs: kept.askedAtMs, ...(typeof kept.text === "string" ? { text: kept.text } : {}) }
        : inMemory;
    } catch {
      return inMemory;
    }
  };
  const write = (request: LastRequest): void => {
    inMemory = request;
    try {
      storage?.setItem(KEY, JSON.stringify(request));
    } catch {
      // Without storage it holds for as long as the page is open.
    }
  };

  return async (url, init) => {
    if (!url.startsWith(ORIGIN)) {
      return fetchFn(url, init);
    }
    const askedAtMs = nowMs();
    const last = read();
    const sinceMs = last === null ? Infinity : askedAtMs - last.askedAtMs;
    if (last?.url === url && sinceMs >= 0 && sinceMs < CELESTRAK_PAUSE_MS) {
      return last.text === undefined
        ? new Response(null, { status: 429 })
        : new Response(last.text, { headers: { "content-type": "text/plain" } });
    }
    // Before the request, so that one without an answer counts too.
    write({ url, askedAtMs });
    const response = await fetchFn(url, init);
    if (response.ok) {
      write({ url, askedAtMs, text: await response.clone().text() });
    }
    return response;
  };
}
