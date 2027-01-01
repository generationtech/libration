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
import { expect, it, vi } from "vitest";
import { remember } from "./remember";

it("works out again only what has changed", () => {
  const work = vi.fn((a: number, b: number) => a + b);
  const sum = remember(work);
  expect([sum(1, 2), sum(1, 2), sum(NaN, 2), sum(NaN, 2)]).toEqual([3, 3, NaN, NaN]);
  expect(work).toHaveBeenCalledTimes(2);
  sum(1, 2);
  expect(work).toHaveBeenCalledTimes(3);
});
