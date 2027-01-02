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
import { resolveWeatherStatus, weatherStatusCopy } from "./weatherStatus";

const HOUR = 3_600_000;
const VALID = Date.UTC(2027, 0, 1, 20, 30);
const VIEW = { validTimeMs: VALID, forecastRunMs: Date.UTC(2027, 0, 1, 12), origin: "archive" };
const copy = (...args: Parameters<typeof resolveWeatherStatus>) =>
  weatherStatusCopy("airTemperature", resolveWeatherStatus(...args));

describe("what is said about the temperature", () => {
  it("names the time shown and the forecast it is from", () => {
    expect(copy(VIEW, "shown", VALID + HOUR / 2)).toBe(
      "Air temperature at 20:30 UTC on January 1, 2027. From the forecast of 12:00 UTC on January 1, 2027.",
    );
  });

  it("names ERA5 for a time without a forecast", () => {
    const view = { validTimeMs: Date.UTC(1953, 1, 1, 3), origin: "archive" };
    expect(copy(view, "shown", view.validTimeMs)).toBe(
      "Air temperature at 03:00 UTC on February 1, 1953. From ERA5.",
    );
  });

  it("says how far it is from the time shown when that is hours away", () => {
    expect(copy(VIEW, "shown", VALID + 5 * HOUR)).toContain("2027, 5 hours before the time shown.");
    expect(copy(VIEW, "shown", VALID - 4 * HOUR)).toContain("2027, 4 hours after the time shown.");
  });

  it("says why there is none", () => {
    expect(copy(null, null, VALID)).toBe("Loading the air temperature…");
    expect(copy(null, "shown", VALID)).toBe("Loading the air temperature…");
    expect(copy(null, "error", VALID)).toMatch(/could not be read.*Trying again/);
    expect(copy(null, "missing", VALID)).toMatch(/There is no air temperature for this time/);
    expect(copy(null, "before", VALID)).toMatch(/known from 1940 on/);
    expect(copy(null, "future", VALID)).toMatch(/next nine days, and no further/);
    expect(copy(null, "fast", VALID)).toMatch(/not shown at this speed/);
  });

  it("does not pass a recorded one off as new", () => {
    expect(copy({ ...VIEW, origin: "fixture" }, null, VALID)).toMatch(/recorded forecast/);
  });
});
