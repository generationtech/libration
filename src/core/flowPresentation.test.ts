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
import { normalizeFlowPresentation } from "./flowPresentation";

it("keeps what it knows, and else has moving arrows as close as usual", () => {
  const usual = { density: "normal", isMoving: true };
  expect(normalizeFlowPresentation(undefined)).toEqual(usual);
  expect(normalizeFlowPresentation({ density: "all", isMoving: "no" })).toEqual(usual);
  const chosen = { density: "many", isMoving: false };
  expect(normalizeFlowPresentation({ ...chosen, other: 1 })).toEqual(chosen);
});
