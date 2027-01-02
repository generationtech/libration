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
import { buildSatellitesScenario, SATELLITES_SCENARIO_UTC } from "../dev/satellitesScenario";
import recorded from "../dev/satellitesScenario.json";
import { readSatelliteOrbits, satelliteArchiveSource, satelliteOrbitsUrl } from "./satelliteArchive";
import { resolveSatelliteStatus, satelliteStatusCopy } from "./satelliteStatus";

const NOW = Date.parse(SATELLITES_SCENARIO_UTC);
const DAY_MS = 86_400_000;
const signal = new AbortController().signal;
const slot = { key: "newest", fromMs: 0, toMs: 1 };

describe("orbits from CelesTrak", () => {
  it("asks for the newest around now, and for nothing at any other time", () => {
    const source = satelliteArchiveSource("weather", () => Promise.reject(new Error("unused")));
    const plan = (days: number) => source.plan({ utcMs: NOW + days * DAY_MS, speed: 1 }, NOW);
    expect(plan(0)).toEqual(plan(14));
    expect(plan(0)).toMatchObject({ slots: [{ key: "newest" }] });
    expect(plan(-16)).toEqual({ none: "before" });
    expect(plan(16)).toEqual({ none: "future" });
  });

  it("asks no more often than CelesTrak allows", () => {
    const source = satelliteArchiveSource("weather", () => Promise.reject(new Error("unused")));
    expect(source.refreshMs).toBeGreaterThanOrEqual(2 * 3_600_000);
  });

  it("reads its table, and leaves out lines without an orbit", () => {
    const [head, first] = recorded.hubble as [string, string];
    const orbits = readSatelliteOrbits([head, first, "", "HST,broken", "<p>"].join("\r\n"));
    expect(orbits.map(({ id, catalogueName }) => [id, catalogueName])).toEqual([["20580", "HST"]]);
    expect(orbits[0]!.periodMs / 60_000).toBeCloseTo(94, 0);
  });

  it("fails on an error, and on an answer without orbits", async () => {
    const load = (answer: Response) => {
      const urls: string[] = [];
      const source = satelliteArchiveSource("hubble", (url) => {
        urls.push(url);
        return Promise.resolve(answer);
      });
      return source.load(slot, signal).then((view) => ({ view, urls }));
    };
    await expect(load(new Response("", { status: 403 }))).rejects.toThrow("403");
    await expect(load(new Response("No GP data found"))).rejects.toThrow("no orbits");
    const { view, urls } = await load(new Response(recorded.hubble.join("\n")));
    expect(view?.orbits).toHaveLength(1);
    expect(urls).toEqual([satelliteOrbitsUrl("hubble")]);
  });
});

describe("what the panel says of satellites", () => {
  const live = (group: "tiangong" | "navigation") =>
    ({ ...buildSatellitesScenario(group), origin: "archive" }) as const;
  const hint = (days: number, ...groups: ("tiangong" | "navigation")[]) =>
    resolveSatelliteStatus(groups.map(live), "shown", NOW + days * DAY_MS).hint;

  it("says when orbits are no good any more, first for the low ones", () => {
    expect(hint(0, "tiangong", "navigation")).toBe("shown");
    expect(hint(8, "tiangong", "navigation")).toBe("lowAway");
    expect(hint(8, "tiangong")).toBe("away");
    expect(resolveSatelliteStatus([null], "before", NOW).hint).toBe("away");
  });

  it("tells loading, a failure, recorded orbits, and no choice apart", () => {
    expect(resolveSatelliteStatus([], null, NOW).hint).toBe("none");
    expect(resolveSatelliteStatus([null], null, NOW).hint).toBe("loading");
    expect(resolveSatelliteStatus([null], "error", NOW).hint).toBe("error");
    const view = buildSatellitesScenario("hubble");
    expect(resolveSatelliteStatus([view], null, NOW).hint).toBe("recorded");
    expect(satelliteStatusCopy({ hint: "shown" })).toMatch(/CelesTrak/);
  });
});
