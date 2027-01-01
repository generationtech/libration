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
import { expect, it } from "vitest";
import {
  DEFAULT_TROPICAL_STORMS_PRESENTATION as USUAL,
  normalizeTropicalStormsPresentation as normalize,
} from "./tropicalStormsPresentation";

it("keeps what is valid, and uses the usual for the rest", () => {
  expect(normalize(undefined)).toEqual(USUAL);
  expect(normalize({ showRuns: false, showPlume: "no", forecastDays: 4, other: 1 })).toEqual({
    ...USUAL,
    showRuns: false,
  });
  expect(normalize({ forecastDays: "10" }).forecastDays).toBe(10);
});
