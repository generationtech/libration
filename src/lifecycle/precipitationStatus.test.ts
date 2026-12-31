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
import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import { precipitationStatusCopy, resolvePrecipitationStatus } from "./precipitationStatus";

const HOUR = 3_600_000;
const TAKEN = Date.UTC(2026, 11, 30, 19, 30);
const VIEW = { validTimeMs: TAKEN, origin: "archive" } as PreparedEquirectRasterView;
const copy = (...args: Parameters<typeof resolvePrecipitationStatus>) =>
  precipitationStatusCopy(resolvePrecipitationStatus(...args));

describe("what is said about rain and snow", () => {
  it("names the time of the image, and how old it is when no closer one is out", () => {
    expect(copy(VIEW, "shown", TAKEN + HOUR)).toBe("Rain and snow at 19:30 UTC.");
    expect(copy(VIEW, "shown", TAKEN + 6.5 * HOUR)).toBe(
      "Rain and snow at 19:30 UTC, 6 hours before the time shown. NASA has none closer yet.",
    );
  });

  it("does not call an image the newest while a later one is on its way", () => {
    expect(copy(VIEW, "loading", TAKEN + 4 * HOUR)).toBe(
      "Rain and snow at 19:30 UTC, 4 hours before the time shown.",
    );
  });

  it("says why nothing is shown", () => {
    expect(copy(null, "loading", TAKEN)).toMatch(/^Loading/);
    expect(copy(null, null, TAKEN)).toMatch(/^Loading/);
    expect(copy(null, "missing", TAKEN)).toMatch(/no rain and snow for this time/);
    expect(copy(null, "before", TAKEN)).toMatch(/1998/);
    expect(copy(null, "error", TAKEN)).toMatch(/could not be read/);
  });

  it("does not pass a recorded image off as a live one", () => {
    const recorded = { ...VIEW, origin: "fixture" } as PreparedEquirectRasterView;
    expect(copy(recorded, null, TAKEN)).toMatch(/not a live one/);
  });
});
