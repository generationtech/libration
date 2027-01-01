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
import { runLonLat, runsBetween, usefulRuns, type StormRun, type StormRunGroup } from "./stormRuns";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** One that goes a degree west and half a degree north each six hours. */
const run = (lonDeg: number, latDeg: number, fromHour = 0, windKt = 50): StormRun =>
  Array.from({ length: 9 }, (_, i) => ({
    timeMs: (fromHour + i * 6) * HOUR,
    lonDeg: lonDeg - i,
    latDeg: latDeg + i / 2,
    windKt,
  }));
const group = (id: string, isForming: boolean, count: number, one: StormRun): StormRunGroup => ({
  id,
  isForming,
  runs: Array.from({ length: count }, () => one),
});
const runs = (...groups: StormRunGroup[]) => ({ startMs: 0, runCount: 50, groups });
const idsOf = ({ groups }: { groups: readonly StormRunGroup[] }) => groups.map(({ id }) => id);

describe("the runs worth keeping", () => {
  it("are of storms of the tropics that a fifth of them have", () => {
    const kept = usefulRuns(
      runs(
        group("05L", false, 50, run(-60, 20)),
        group("70L", true, 30, run(-30, 12)),
        group("71L", true, 5, run(-30, 12)),
        group("72L", true, 50, run(-40, 45)),
        group("73L", true, 50, run(10, 12, 0, 20)),
      ),
    );
    expect(idsOf(kept)).toEqual(["05L", "70L"]);
  });

  it("have each storm once", () => {
    const twice = runs(group("05L", false, 50, run(-60, 20)), group("70L", true, 40, run(-61, 20)));
    expect(idsOf(usefulRuns(twice))).toEqual(["05L"]);
  });
});

describe("the runs between two instants", () => {
  const storm = { lonDeg: -60, latDeg: 20 };

  it("begin where the storm is then, and end where it is at the end", () => {
    const { groups } = runsBetween(runs(group("05L", false, 50, run(-60, 20))), 3 * HOUR, DAY, [storm]);
    const [cut] = groups[0]!.runs;
    expect(cut![0]).toMatchObject({ timeMs: 3 * HOUR, lonDeg: -60.5 });
    expect(cut![cut!.length - 1]).toMatchObject({ timeMs: DAY, lonDeg: -64 });
  });

  it("leave out a storm that is over, unless that is not known", () => {
    const over = runs(group("12L", false, 50, run(-20, 40)));
    expect(runsBetween(over, 0, DAY, [storm]).groups).toEqual([]);
    expect(runsBetween(over, 0, DAY, null).groups).toHaveLength(1);
  });

  it("say where, when, and how likely a storm forms", () => {
    const { groups, forming } = runsBetween(runs(group("70L", true, 30, run(-30, 12, 48))), 0, 5 * DAY, []);
    expect(groups).toMatchObject([{ id: "70L", isForming: true }]);
    expect(forming).toEqual([{ id: "70L", lonDeg: -30, latDeg: 12, chance: 0.6, aroundMs: 2 * DAY }]);
  });

  it("do not have a storm form that only forms later", () => {
    const later = runs(group("70L", true, 30, run(-30, 12, 120)));
    expect(runsBetween(later, 0, 3 * DAY, [])).toEqual({ groups: [], forming: [] });
  });

  it("count one that is there already as that storm, and only once", () => {
    const numbered = runs(group("70L", true, 30, run(-61, 20)), group("71L", true, 20, run(-60, 21)));
    const { groups, forming } = runsBetween(numbered, 0, DAY, [storm]);
    expect(groups).toMatchObject([{ id: "70L", isForming: false }]);
    expect(forming).toEqual([]);
  });
});

it("rounds a run, and keeps every place of it", () => {
  const line = runLonLat(run(180, 10));
  expect(line).toHaveLength((8 * 4 + 1) * 2);
  expect([line[0], line[1], line[8], line[9]]).toEqual([180, 10, 179, 10.5]);
});
