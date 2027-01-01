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
import { buildTropicalStormsScenario, TROPICAL_STORMS_SCENARIO_UTC } from "../dev/tropicalStormsScenario";
import { resolveTropicalStormStatus, tropicalStormStatusCopy } from "./tropicalStormStatus";

const THEN = Date.parse(TROPICAL_STORMS_SCENARIO_UTC);
const { storms, runs } = buildTropicalStormsScenario();
const copy = (...args: Parameters<typeof resolveTropicalStormStatus>) =>
  tropicalStormStatusCopy(resolveTropicalStormStatus(...args));

describe("what is said about tropical storms", () => {
  it("names them, the strongest first, and counts those that may form", () => {
    const text = copy(storms, runs, "shown", 7, THEN);
    expect(text).toMatch(/^At the time shown: Milton, category 4; .*Leslie.*Barijat/);
    expect(text).toContain("2 more may form");
    expect(text).toContain("the forecast of 8 Oct, 00:00 UTC");
    expect(text).toContain("Not a warning service");
  });

  it("says when there is none, which is often", () => {
    const none = { storms: [], readAtMs: THEN, isRecord: false };
    expect(copy(none, null, "shown", 7, THEN)).toMatch(/^There is no tropical storm anywhere/);
  });

  it("says when they are from the record", () => {
    expect(copy({ ...storms, isRecord: true }, null, "shown", 7, THEN)).toMatch(/record of past storms/);
  });

  it("says why nothing is shown", () => {
    expect(copy(null, null, null, 7, THEN)).toMatch(/^Loading/);
    expect(copy(null, null, "error", 7, THEN)).toMatch(/could not be read/);
    expect(copy(null, null, "before", 7, THEN)).toMatch(/on record from 1980 on/);
    expect(copy(null, null, "fast", 7, THEN)).toMatch(/too fast/);
  });

  it("does not pass recorded storms off as live ones", () => {
    expect(copy(storms, runs, null, 7, THEN)).toMatch(/not live/);
  });
});
