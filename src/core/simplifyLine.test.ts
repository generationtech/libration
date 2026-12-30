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
import { simplifyLine } from "./simplifyLine";

describe("simplifyLine", () => {
  it("drops what is nearer than the tolerance and keeps the rest", () => {
    expect(simplifyLine([0, 0, 1, 0.1, 2, 0, 3, 2, 4, 0], 0.5)).toEqual([0, 0, 2, 0, 3, 2, 4, 0]);
  });

  it("keeps a closed line open to its furthest point", () => {
    expect(simplifyLine([0, 0, 0, 2, 2, 2, 2, 0, 0, 0], 1.6)).toEqual([0, 0, 2, 2, 0, 0]);
  });
});
