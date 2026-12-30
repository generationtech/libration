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
import { featureLabelSizePx, placeNameSizePx, sceneLabelEdge } from "./sceneLabelStyle";

describe("scene label style", () => {
  it("keeps place names the most prominent text on the map at every width", () => {
    for (const w of [640, 1280, 1920, 3840]) {
      expect(placeNameSizePx(w)).toBeGreaterThan(featureLabelSizePx(w));
    }
  });

  it("thickens the edge with the text and with the readability scale", () => {
    expect(sceneLabelEdge(30, 0.6).widthPx).toBeGreaterThan(sceneLabelEdge(12, 0.6).widthPx);
    expect(sceneLabelEdge(12, 0.6, 1.5).widthPx).toBeCloseTo(sceneLabelEdge(12, 0.6).widthPx * 1.5, 9);
  });

  it("never asks for more than full opacity", () => {
    expect(sceneLabelEdge(12, 1.4).color).toBe(sceneLabelEdge(12, 1).color);
  });
});
