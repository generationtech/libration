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
import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import { resolveTrueColorCloudsStatus, trueColorCloudsStatusCopy } from "./trueColorCloudsStatus";

const MINUTE = 60_000;
const SHOWN = Date.UTC(2027, 0, 2, 5, 7);

const view = (
  seen: Partial<NonNullable<PreparedEquirectRasterView["trueColorClouds"]>>,
  origin: PreparedEquirectRasterView["origin"] = "archive",
): PreparedEquirectRasterView => ({
  sourceId: "clouds",
  versionId: "one",
  src: "blob:one",
  validTimeMs: SHOWN,
  acquiredAtMs: SHOWN,
  freshness: "ready",
  contentType: "image/webp",
  origin,
  trueColorClouds: { regions: [], dailyDayMs: Date.UTC(2027, 0, 1), partly: false, ...seen },
});
const taken = (...minutesBefore: number[]) =>
  minutesBefore.map((minutes) => ({ region: "goesEast" as const, takenAtMs: SHOWN - minutes * MINUTE }));
const copy = (shown: PreparedEquirectRasterView | null, archive: Parameters<typeof resolveTrueColorCloudsStatus>[1]) =>
  trueColorCloudsStatusCopy(resolveTrueColorCloudsStatus(shown, archive, SHOWN));

describe("what is said about the clouds in true colors", () => {
  it("is the times of the pictures, and the day of the one near the poles", () => {
    expect(copy(view({ regions: taken(37, 7) }), "shown")).toBe(
      "Clouds from 04:30 to 05:00 UTC. Near the poles, those of January 1, 2027.",
    );
    expect(copy(view({ regions: taken(7, 7), dailyDayMs: null }), "shown")).toBe("Clouds at 05:00 UTC.");
  });

  it("is the day alone for a picture of a whole day", () => {
    expect(copy(view({}), "shown")).toBe("Clouds as satellites saw them by daylight on January 1, 2027.");
  });

  it("names what is late or missing", () => {
    expect(copy(view({ regions: taken(187), dailyDayMs: null, partly: true }), "shown")).toBe(
      "Clouds at 02:00 UTC, 3 hours before the time shown. Some areas could not be read.",
    );
  });

  it("never calls a recorded picture live", () => {
    expect(copy(view({}, "fixture"), null)).toMatch(/Recorded/);
  });

  it("is why nothing is shown otherwise", () => {
    expect(copy(null, null)).toMatch(/Loading/);
    expect(copy(null, "before")).toMatch(/February 24, 2000/);
    expect(copy(null, "fast")).toMatch(/at this speed/);
    expect(copy(null, "error")).toMatch(/Trying again/);
  });
});
