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
import { directionWord } from "./directionWord";

it("names the nearest of eight directions, whichever way around it is counted", () => {
  expect([0, 22, 23, 90, 225, 337, 338, 360].map(directionWord)).toEqual([
    "north",
    "north",
    "northeast",
    "east",
    "southwest",
    "northwest",
    "north",
    "north",
  ]);
  expect([-45, -90, -180].map(directionWord)).toEqual(["northwest", "west", "south"]);
});
