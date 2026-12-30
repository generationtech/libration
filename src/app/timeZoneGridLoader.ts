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


import gridUrl from "../assets/timezones/time-zone-grid.bin?url";
import { decodeTimeZoneGrid, type TimeZoneGrid } from "../core/timeZoneGrid";

let loading: Promise<TimeZoneGrid> | null = null;

/** The bundled time zone grid, read once. A failure is not kept, so asking again tries again. */
export function loadTimeZoneGrid(): Promise<TimeZoneGrid> {
  loading ??= readTimeZoneGrid().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

async function readTimeZoneGrid(): Promise<TimeZoneGrid> {
  const response = await fetch(gridUrl);
  if (!response.ok || !response.body) {
    throw new Error(`Time zone grid: HTTP ${response.status}`);
  }
  const unzipped = response.body.pipeThrough(new DecompressionStream("gzip"));
  return decodeTimeZoneGrid(new Uint8Array(await new Response(unzipped).arrayBuffer()));
}
