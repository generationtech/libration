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
import { airPressureText } from "./airPressure";

it("tells the pressure in both units", () => {
  expect(airPressureText(1013.25)).toBe("Air pressure 1013 hPa (29.92 inHg)");
  expect(airPressureText(947.6)).toBe("Air pressure 948 hPa (27.98 inHg)");
});
