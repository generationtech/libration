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
import type { LightningView } from "./lightningArchive";
import { lightningStatusCopy, resolveLightningStatus } from "./lightningStatus";

const view = (seen: Partial<LightningView> = {}): LightningView => ({
  pictures: [],
  satelliteMs: Date.UTC(2027, 0, 2, 5, 20),
  networkMs: Date.UTC(2027, 0, 2, 5, 15),
  partly: false,
  origin: "archive",
  ...seen,
});
const copy = (...args: Parameters<typeof resolveLightningStatus>) =>
  lightningStatusCopy(resolveLightningStatus(...args));

describe("what is said about lightning", () => {
  it("is how new it is in each half of the world", () => {
    expect(copy(view(), "shown")).toBe(
      "Lightning in the half hour up to 05:20 UTC over Europe, Africa, the Middle East, and the Atlantic, and up to 05:15 UTC over the Americas, the Pacific, and East Asia.",
    );
  });

  it("names the half without any, and why", () => {
    expect(copy(view({ networkMs: null }), "shown")).toMatch(/kept for about six hours only/);
    expect(copy(view({ networkMs: null, partly: true }), "shown")).toMatch(/could not be read/);
    expect(copy(view({ satelliteMs: null }), "shown")).toMatch(/none for this time over Europe/);
  });

  it("never calls recorded lightning live", () => {
    expect(copy(view({ origin: "fixture" }), null)).toBe("Recorded lightning, not live.");
  });

  it("is why nothing is shown otherwise", () => {
    expect(copy(null, null)).toMatch(/Loading/);
    expect(copy(null, "before")).toMatch(/May 30, 2025/);
    expect(copy(null, "fast")).toMatch(/too fast/);
    expect(copy(null, "error")).toMatch(/Trying again/);
  });
});
