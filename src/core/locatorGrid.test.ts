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
import { locator, locatorField, locatorSquare } from "./locatorGrid";

it.each([
  // Places whose locators are well known: Munich, Montevideo, Washington, and Wellington.
  [11.608, 48.147, "JN58td"],
  [-56.2125, -34.91, "GF15vc"],
  [-77.065, 38.92, "FM18lw"],
  [174.745, -41.2833, "RE78ir"],
])("finds the locator of %s, %s", (lonDeg, latDeg, expected) => {
  expect(locator({ lonDeg, latDeg })).toBe(expected);
  expect(locatorSquare({ lonDeg, latDeg })).toBe(expected.slice(0, 4));
  expect(locatorField({ lonDeg, latDeg })).toBe(expected.slice(0, 2));
});

it("stays in the grid at its edges", () => {
  expect(locator({ lonDeg: -180, latDeg: -90 })).toBe("AA00aa");
  expect(locator({ lonDeg: 180, latDeg: 90 })).toBe("AR09ax");
  expect(locator({ lonDeg: 191, latDeg: 0 })).toBe(locator({ lonDeg: -169, latDeg: 0 }));
});
