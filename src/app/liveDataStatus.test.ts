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
import type { EarthquakeProvenance } from "../lifecycle";
import { NO_LIVE_DATA_STATUS, sameLiveDataStatus } from "./liveDataStatus";

const quakes: EarthquakeProvenance = {
  origin: "live",
  acquiredAtMs: 1000,
  snapshotAgeMs: 60_000,
  freshnessBand: null,
  versionId: "a",
};

describe("sameLiveDataStatus", () => {
  it("compares what the panel shows, not object identity", () => {
    const a = { ...NO_LIVE_DATA_STATUS, earthquakeProvenance: quakes };
    expect(sameLiveDataStatus(a, { ...a, earthquakeProvenance: { ...quakes } })).toBe(true);
    expect(sameLiveDataStatus(a, NO_LIVE_DATA_STATUS)).toBe(false);
    expect(sameLiveDataStatus(NO_LIVE_DATA_STATUS, a)).toBe(false);
    for (const change of [{ versionId: "b" }, { snapshotAgeMs: 120_000 }, { snapshotAgeMs: null }]) {
      const b = { ...a, earthquakeProvenance: { ...quakes, ...change } };
      expect(sameLiveDataStatus(a, b)).toBe(false);
    }
    expect(sameLiveDataStatus(a, { ...a, earthquakeHint: "live" })).toBe(false);
  });
});
