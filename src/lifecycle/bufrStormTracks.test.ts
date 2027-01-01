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
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { decodeStormTracks } from "./bufrStormTracks";
import recorded from "./bufrStormTracks.fixture.json";

const messageOf = (text: string) => new Uint8Array(inflateSync(Buffer.from(text, "base64")));
const oneRun = messageOf(recorded.oneRun);
const allRuns = messageOf(recorded.allRuns);
const START = Date.UTC(2026, 11, 7);
const HOUR = 3_600_000;

describe("the storm tracks of a forecast", () => {
  it("gives the places, times, and winds of a run", () => {
    const { startMs, runCount, groups } = decodeStormTracks(oneRun);
    expect(startMs).toBe(START);
    expect(runCount).toBe(51);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ id: "72L", isForming: true });
    const [run] = groups[0]!.runs;
    expect(run).toHaveLength(3);
    expect(run![0]).toMatchObject({ timeMs: START + 18 * HOUR, latDeg: 2, lonDeg: -46.8 });
    // 10.8 m/s
    expect(run![0]!.windKt).toBeCloseTo(21, 1);
  });

  it("reads runs that are packed together", () => {
    const { groups } = decodeStormTracks(allRuns);
    expect(groups).toHaveLength(1);
    const { id, runs } = groups[0]!;
    expect(id).toBe("70C");
    expect(runs.length).toBeGreaterThan(40);
    for (const run of runs) {
      run.forEach(({ timeMs, latDeg, lonDeg, windKt }, i) => {
        expect(timeMs).toBeGreaterThan(i === 0 ? START - 1 : run[i - 1]!.timeMs);
        expect(Math.abs(latDeg)).toBeLessThan(60);
        expect(Math.abs(lonDeg)).toBeLessThanOrEqual(360);
        expect(windKt).toBeLessThan(150);
      });
    }
  });

  it("puts all the storms of a file together", () => {
    const file = new Uint8Array([...oneRun, 13, 10, ...allRuns]);
    expect(decodeStormTracks(file).groups.map(({ id }) => id)).toEqual(["72L", "70C"]);
  });

  it("has no storm in a file without one, and keeps the start it is told", () => {
    expect(decodeStormTracks(new Uint8Array(), START)).toEqual({ startMs: START, runCount: 51, groups: [] });
  });

  it("refuses a file that is cut off, and one of another kind", () => {
    expect(() => decodeStormTracks(oneRun.subarray(0, 600))).toThrow("cut off");
    const older = oneRun.slice();
    older[7] = 3;
    expect(() => decodeStormTracks(older)).toThrow("edition 4");
  });
});
