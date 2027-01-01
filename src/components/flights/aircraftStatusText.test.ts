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
import type { AircraftWatchState } from "../../app/aircraftWatch";
import { aircraftRow, HEARD_AT_MS, snapshotOf } from "../../core/liveAircraft.testSupport";
import { aircraftStatusText } from "./aircraftStatusText";

const clock = (utcMs: number): string => new Date(utcMs).toISOString().slice(11, 16);
const text = (state: Partial<AircraftWatchState>, minutes = 0, isLive = true): string | null =>
  aircraftStatusText(
    { isAsking: false, problem: null, snapshot: null, ...state },
    HEARD_AT_MS + minutes * 60_000,
    isLive,
    clock,
  );
const snapshot = snapshotOf(aircraftRow());

describe("aircraftStatusText", () => {
  it("says how many, from whom and when", () => {
    expect(text({ snapshot })).toMatch(/^1 aircraft in the air, as OpenSky heard it at 12:00/);
  });

  it("says why they are not brought up to date", () => {
    const problem = { code: "unreachable", provider: "openSky" } as const;
    expect(text({ snapshot, problem }, 5)).toContain(
      "Not brought up to date: OpenSky cannot be reached at the moment.",
    );
  });

  it.each([
    ["keyNeeded", /your own free OpenSky account/],
    ["keyRefused", /OpenSky refused your account/],
    ["notOffered", /This site does not offer all aircraft/],
    ["quota", /used up what it may ask for today/],
    ["unreachable", /cannot be reached/],
  ] as const)("says what to do about %s", (code, expected) => {
    expect(text({ problem: { code, provider: "openSky" } })).toMatch(expected);
  });

  it("says that it asks, and when it may ask again", () => {
    expect(text({ isAsking: true })).toBe("Asking for all aircraft…");
    const problem = { code: "quota", provider: "openSky", retryAtMs: HEARD_AT_MS } as const;
    expect(text({ problem })).toContain("It goes on at 12:00.");
  });

  it("says that they are of the present when another time is shown", () => {
    expect(text({ snapshot }, 600, false)).toBe("Aircraft are shown at the present time only.");
  });
});
