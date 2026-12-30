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
import { seaOffsetHours } from "./dateLine";

const at = (lonDeg: number, latDeg = 0) => seaOffsetHours({ lonDeg, latDeg });

describe("the clock of a ship", () => {
  it("is the whole hour nearest its longitude", () => {
    expect([at(0), at(7), at(8), at(-100), at(-7.4)]).toEqual([0, 0, 1, -7, 0]);
    expect(Object.is(at(-3), 0)).toBe(true);
  });

  it("counts from its side of the date line", () => {
    expect([at(179, 30), at(-179, 30)]).toEqual([12, -12]);
    // Kiribati's Line Islands, Samoa and Chukotka keep the date of Asia, the Aleutians that of America.
    expect([at(-155, 0), at(-172, -14), at(-172, 66)]).toEqual([14, 13, 13]);
    expect(at(175, 52)).toBe(-12);
  });

  it("takes any longitude", () => {
    expect(at(260)).toBe(at(-100));
  });

  it("is not kept on Antarctic ice", () => {
    expect([at(0, -59), at(0, -61)]).toEqual([0, null]);
  });
});
