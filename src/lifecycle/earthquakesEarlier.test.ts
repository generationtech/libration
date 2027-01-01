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
import { earthquakeArchiveUrl } from "./earthquakeArchive";
import {
  EARTHQUAKES_MONTH_SOURCE_ID,
  EARTHQUAKES_WEEK_SOURCE_ID,
  earlierEarthquakeSources,
  joinEarlierEarthquakes,
} from "./earthquakesEarlier";

const DAY = 86_400_000;
const quake = (id: string, validTimeMs: number) => ({ id, lonDeg: 0, latDeg: 0, validTimeMs });

describe("earthquakes older than a day", () => {
  it("reads only as far back as is shown", () => {
    expect(earlierEarthquakeSources(DAY)).toEqual([]);
    expect(earlierEarthquakeSources(7 * DAY)).toEqual([EARTHQUAKES_WEEK_SOURCE_ID]);
    expect(earlierEarthquakeSources(30 * DAY)).toEqual([
      EARTHQUAKES_WEEK_SOURCE_ID,
      EARTHQUAKES_MONTH_SOURCE_ID,
    ]);
  });

  it("asks for the days before the one shown, and for no small ones a month back", () => {
    const fromMs = Date.UTC(2026, 5, 15);
    const slot = { key: `${DAY}:${fromMs}`, fromMs, toMs: fromMs + DAY };
    const month = new URL(earthquakeArchiveUrl(slot, { days: 30, minMagnitude: 2.5 })).searchParams;
    expect(month.get("starttime")).toBe("2026-05-16T00:00:00");
    expect(month.get("endtime")).toBe("2026-06-15T00:00:00");
    expect(month.get("minmagnitude")).toBe("2.5");
    const week = new URL(earthquakeArchiveUrl(slot, { days: 7, minMagnitude: null })).searchParams;
    expect(week.get("starttime")).toBe("2026-06-08T00:00:00");
    expect(week.get("minmagnitude")).toBeNull();
  });

  it("takes the recent list at its word for the time it covers", () => {
    const recent = [quake("new", 10 * DAY), quake("same", 9 * DAY)];
    const earlier = [quake("withdrawn", 9.5 * DAY), quake("same", 9 * DAY), quake("old", 8 * DAY)];
    expect(joinEarlierEarthquakes(recent, earlier).map(({ id }) => id)).toEqual([
      "new",
      "same",
      "old",
    ]);
    expect(joinEarlierEarthquakes([], earlier)).toHaveLength(3);
  });
});
