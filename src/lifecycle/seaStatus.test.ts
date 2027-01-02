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
import { resolveSeaStatus, seaStatusCopy } from "./seaStatus";

const DAY = 24 * 3_600_000;
const SHOWN = Date.UTC(2026, 11, 31);
const VIEW = { validTimeMs: SHOWN, origin: "archive" } as PreparedEquirectRasterView;
const copy = (...args: Parameters<typeof resolveSeaStatus>) =>
  seaStatusCopy("seaTemperature", resolveSeaStatus(...args));

describe("what is said about the sea", () => {
  it("names the day of the map, and how far it is from the time shown", () => {
    expect(copy(VIEW, "shown", SHOWN + DAY / 2)).toBe("Sea temperature of December 31, 2026.");
    expect(copy(VIEW, "shown", SHOWN + 1.1 * DAY)).toBe(
      "Sea temperature of December 31, 2026, 1 day before the time shown.",
    );
    expect(copy(VIEW, "loading", SHOWN - 1.5 * DAY)).toBe(
      "Sea temperature of December 31, 2026, 2 days after the time shown.",
    );
  });

  it("says why nothing is shown", () => {
    expect(copy(null, "loading", SHOWN)).toMatch(/^Loading/);
    expect(copy(null, null, SHOWN)).toMatch(/^Loading/);
    expect(copy(null, "missing", SHOWN)).toMatch(/no sea temperature for this time/);
    expect(copy(null, "before", SHOWN)).toMatch(/September 1981/);
    expect(copy(null, "error", SHOWN)).toMatch(/could not be read/);
    expect(copy(null, "future", SHOWN)).toMatch(/not happened yet/);
    expect(copy(null, "fast", SHOWN)).toMatch(/this speed/);
  });

  it("does not pass a recorded map off as a new one", () => {
    const recorded = { ...VIEW, origin: "fixture" } as PreparedEquirectRasterView;
    expect(copy(recorded, null, SHOWN)).toBe("Sea temperature: a recorded map, not a new one.");
  });
});
