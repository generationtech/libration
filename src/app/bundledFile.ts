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

/** Reads a bundled, gzipped file once. A failure is not kept, so asking again tries again. */
export function onceLoaded<T>(url: string, decode: (bytes: Uint8Array) => T): () => Promise<T> {
  let loading: Promise<T> | null = null;
  const read = async (): Promise<T> => {
    const response = await fetch(url);
    if (!response.ok || !response.body) {
      throw new Error(`${url}: HTTP ${response.status}`);
    }
    const unzipped = response.body.pipeThrough(new DecompressionStream("gzip"));
    return decode(new Uint8Array(await new Response(unzipped).arrayBuffer()));
  };
  return () => {
    loading ??= read().catch((error: unknown) => {
      loading = null;
      throw error;
    });
    return loading;
  };
}
