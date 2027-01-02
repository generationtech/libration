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
import { buildFloodsScenarioView, FLOODS_SCENARIO_UTC } from "../dev/floodsScenario";
import { floodStatusCopy, resolveFloodStatus } from "./floodStatus";

const THEN = Date.parse(FLOODS_SCENARIO_UTC);
const view = { ...buildFloodsScenarioView(), origin: "archive" as const };
const copy = (...args: Parameters<typeof resolveFloodStatus>) =>
  floodStatusCopy(resolveFloodStatus(...args));

describe("what is said about floods", () => {
  it("counts those at the time shown, and says how sure that is", () => {
    expect(copy(view, "shown", THEN)).toMatch(/^16 floods listed .* not complete. Not a warning/);
    expect(copy(view, "shown", Date.UTC(2021, 6, 1))).toMatch(/^1 flood listed/);
    expect(copy(view, "shown", Date.UTC(2021, 5, 1))).toMatch(/lists no flood/);
  });

  it("says why nothing is shown", () => {
    expect(copy(null, null, THEN)).toMatch(/^Loading/);
    expect(copy(null, "error", THEN)).toMatch(/could not be read/);
    expect(copy(null, "before", THEN)).toMatch(/1985/);
    expect(copy(null, "future", THEN)).toMatch(/not happened yet/);
    expect(copy(null, "fast", THEN)).toMatch(/too fast/);
  });

  it("does not pass a recorded list off as a live one", () => {
    expect(copy(buildFloodsScenarioView(), null, THEN)).toMatch(/not a live one/);
  });
});
