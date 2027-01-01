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
import type { FireSightings } from "../core/wildfires";
import { wildfireArchiveSource, type WildfiresView } from "./wildfireArchive";
import type { WildfireDayRequest } from "./wildfireDays";
import { resolveWildfireStatus, wildfireStatusCopy } from "./wildfireStatus";

const DAY_MS = 86_400_000;
const TODAY = Date.UTC(2027, 0, 1);
const NOW = TODAY + 20 * 3_600_000;
const signal = new AbortController().signal;

function dayOf(...minutes: number[]): FireSightings {
  const ones = new Float32Array(minutes.length).fill(1);
  return { lonDeg: ones, latDeg: ones, powerMw: ones, minute: Int32Array.from(minutes) };
}

describe("fires at the time shown", () => {
  const source = wildfireArchiveSource({ nowMs: () => NOW, loadDay: async () => null });
  const keys = (utcMs: number, speed: number) => {
    const plan = source.plan({ utcMs, speed }, NOW);
    return "none" in plan ? plan.none : plan.slots.map(({ key }) => key);
  };
  const day = (ms: number) => `${DAY_MS}:${ms / DAY_MS}`;

  it("needs one day at a time, and the next as well when time runs", () => {
    expect(keys(NOW, 1)).toEqual([day(TODAY)]);
    const past = Date.UTC(2020, 0, 4);
    expect(keys(past + 5, 600)).toEqual([day(past), day(past + DAY_MS)]);
    expect(keys(NOW, 600)).toEqual([day(TODAY)]);
  });

  it("takes small files when time runs fast, and none when it runs faster still", () => {
    expect(keys(TODAY - 5 * DAY_MS, 21_600)[0]).toBe(`quick-${day(TODAY - 5 * DAY_MS)}`);
    expect(keys(TODAY - 5 * DAY_MS, 86_400)).toBe("fast");
  });

  it("knows nothing of the time before 2002 or of the future", () => {
    expect(keys(Date.UTC(2002, 6, 3), 1)).toBe("before");
    expect(keys(NOW + DAY_MS, 1)).toBe("future");
  });

  it("reads the day before as well, and does without a day that is missing", async () => {
    const asked: WildfireDayRequest[] = [];
    const yesterday = dayOf(1);
    const reading = wildfireArchiveSource({
      nowMs: () => NOW,
      loadDay: async (request) => {
        asked.push(request);
        return request.dayMs < TODAY ? yesterday : null;
      },
    });
    const slot = { key: day(TODAY), fromMs: TODAY, toMs: TODAY + DAY_MS };
    expect(await reading.load(slot, signal)).toEqual({ days: [yesterday], origin: "archive" });
    expect(asked.map(({ dayMs }) => dayMs)).toEqual([TODAY - DAY_MS, TODAY]);
    expect(await source.load(slot, signal)).toBeNull();
  });
});

describe("what the panel says of fires", () => {
  const view: WildfiresView = { days: [dayOf(NOW / 60_000 - 60)], origin: "archive" };

  it("says that data is missing when nothing was seen for a day", () => {
    expect(resolveWildfireStatus(view, "shown", NOW)).toEqual({ hint: "shown" });
    expect(resolveWildfireStatus(view, "shown", NOW + DAY_MS)).toEqual({ hint: "missing" });
    expect(resolveWildfireStatus(null, null, NOW)).toEqual({ hint: "loading" });
    expect(resolveWildfireStatus({ ...view, origin: "fixture" }, null, NOW).hint).toBe("recorded");
  });

  it("warns that heat is not always a wildfire, and that this is no safety service", () => {
    expect(wildfireStatusCopy({ hint: "shown" })).toMatch(/farms.*Not for safety decisions/);
  });
});
