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
import { AIR_QUALITY_SCENARIO_UTC, buildAirQualityScenario } from "../dev/airQualityScenario";
import { airQualityStatusCopy, resolveAirQualityStatus } from "./airQualityStatus";

const NOW = Date.parse(AIR_QUALITY_SCENARIO_UTC);
const view = { ...buildAirQualityScenario(), origin: "archive" as const };

describe("air quality status", () => {
  it("tells at how many places the air is known", () => {
    const status = resolveAirQualityStatus([view], { cities: "shown", pins: null }, NOW);
    expect(status).toEqual({ hint: "shown", count: 200, pins: null });
    expect(airQualityStatusCopy(status)).toBe("The air at 200 places, as computed for the time shown.");
  });

  it("tells of pins that could not be read or are not known", () => {
    const copy = (pins: "error" | "missing") =>
      airQualityStatusCopy(resolveAirQualityStatus([view], { cities: "shown", pins }, NOW));
    expect(copy("error")).toContain("That at your pins could not be read.");
    expect(copy("missing")).toContain("not known at your pins");
  });

  it("says when it is recorded, loading, or not to be had", () => {
    expect(
      resolveAirQualityStatus([buildAirQualityScenario()], { cities: null, pins: null }, NOW).hint,
    ).toBe("recorded");
    expect(resolveAirQualityStatus([], { cities: null, pins: null }, NOW).hint).toBe("loading");
    expect(airQualityStatusCopy({ hint: "error", count: 0, pins: null })).toContain("free limit");
    expect(airQualityStatusCopy({ hint: "future", count: 0, pins: null })).toContain("four days");
  });
});
