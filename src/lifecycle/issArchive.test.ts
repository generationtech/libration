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

import { describe, expect, it } from "vitest";

import { issArchiveSource, issArchiveUrl } from "./issArchive";
import { resolveAuthoritativeIssCanonicalPosition } from "./issAuthoritativePosition";
import type { ArchiveSlot } from "./productTimeArchive";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 5, 15, 12);
/** The time of the 2017 eclipse over the United States. */
const ECLIPSE = Date.UTC(2017, 7, 21, 18);
const ELEMENTS = [
  "ISS (ZARYA)",
  "1 25544U 98067A   17233.89654113  .00001846  00000-0  35084-4 0  9996",
  "2 25544  51.6406  70.7550 0005080 161.3029 292.5190 15.54181235 71970",
].join("\n");

const plan = (utcMs: number, speed = 1) => issArchiveSource().plan({ utcMs, speed }, NOW);
const firstSlot = (utcMs: number, speed = 1): ArchiveSlot => {
  const result = plan(utcMs, speed);
  if ("none" in result) throw new Error(result.none);
  return result.slots[0]!;
};
const load = (utcMs: number) =>
  issArchiveSource({
    fetchFn: async () => new Response(ELEMENTS, { headers: { "content-type": "text/plain" } }),
  }).load(firstSlot(utcMs), new AbortController().signal);

describe("the ISS at other times", () => {
  it("asks for the elements nearest the middle of the slot", () => {
    const url = new URL(issArchiveUrl(firstSlot(ECLIPSE)));
    expect(url.searchParams.get("timestamp")).toBe(String(Date.UTC(2017, 7, 21, 21) / 1000));
  });

  it("knows the times it cannot serve", () => {
    expect(plan(Date.UTC(1998, 10, 1))).toEqual({ none: "before" });
    expect(plan(NOW + 24 * HOUR)).toHaveProperty("slots");
    expect(plan(NOW + 36 * HOUR)).toEqual({ none: "future" });
    expect(plan(ECLIPSE, 86_400)).toEqual({ none: "fast" });
  });

  it("places the ISS from the archived elements", async () => {
    const view = await load(ECLIPSE);
    const at = resolveAuthoritativeIssCanonicalPosition({
      preparedTracks: view,
      lifecycleState: "ready",
      productUtcMs: ECLIPSE,
    });
    // api.wheretheiss.at/v1/satellites/25544/positions?timestamps=1503338400
    expect(at!.latDeg).toBeCloseTo(-5.31, 0);
    expect(at!.lonDeg).toBeCloseTo(-172.96, 0);
  });

  it("has nothing where the nearest elements are days away", async () => {
    expect(await load(ECLIPSE + 5 * 24 * HOUR)).toBeNull();
    expect(await load(ECLIPSE - 5 * 24 * HOUR)).toBeNull();
  });
});
