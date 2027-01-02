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
import { AIR_TEMPERATURE_STOPS, airTemperatureColor, airTemperatureText } from "./airTemperature";

describe("the air temperature", () => {
  it("has a color between those of the two stops next to it, and no further than the last", () => {
    expect(airTemperatureColor(0)).toEqual([226, 240, 246, 1]);
    expect(airTemperatureColor(5)).toEqual([238, 231, 193, 1]);
    expect(airTemperatureColor(-90)).toEqual(AIR_TEMPERATURE_STOPS[0]![1]);
    expect(airTemperatureColor(70)).toEqual(AIR_TEMPERATURE_STOPS[9]![1]);
  });

  it("is lightest at freezing and darker both ways", () => {
    const lightness = (celsius: number) => {
      const [r, g, b] = airTemperatureColor(celsius);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (let celsius = 0; celsius < 50; celsius += 2) {
      expect(lightness(celsius + 2)).toBeLessThan(lightness(celsius));
      expect(lightness(-celsius - 2)).toBeLessThan(lightness(-celsius));
    }
  });

  it("is told in both scales", () => {
    expect(airTemperatureText(12.4)).toBe("Air 12 °C (54 °F)");
    expect(airTemperatureText(-0.3)).toBe("Air 0 °C (31 °F)");
    expect(airTemperatureText(-40)).toBe("Air −40 °C (−40 °F)");
  });
});
