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
import { normalizeLunarHorizonPresentation } from "../core/lunarHorizonPresentation";
import { createTimeContext } from "../core/time";
import { createLunarHorizonLayer } from "./lunarHorizonLayer";
import { isLunarHorizonPayload, type LunarHorizonPayload } from "./lunarHorizonPayload";

const T = Date.UTC(2026, 9, 20, 22);

function dataAt(utcMs: number, moonlitAreaVisible = true): LunarHorizonPayload {
  const layer = createLunarHorizonLayer({
    presentation: normalizeLunarHorizonPresentation({ moonlitAreaVisible }),
  });
  const { data } = layer.getState(createTimeContext(utcMs, 0, true));
  if (!isLunarHorizonPayload(data)) {
    throw new Error("not a lunar horizon payload");
  }
  return data;
}

describe("createLunarHorizonLayer", () => {
  it("follows the time shown", () => {
    expect(dataAt(T).curves).toEqual(dataAt(T).curves);
    expect(dataAt(T + 3_600_000).curves).not.toEqual(dataAt(T).curves);
  });

  it("leaves out the moonlit area when its tint is off", () => {
    expect(dataAt(T).moonlitArea).not.toBeNull();
    expect(dataAt(T, false).moonlitArea).toBeNull();
  });
});
