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

/** Turns NASA's picture of rain and snow into one in this map's own colours. */

import { precipitationColor } from "../core/precipitationColor";
import { readGibsPrecipitation } from "./gibsPrecipitationColorMap";

export type RgbaImage = Readonly<{ width: number; height: number; rgba: Uint8Array }>;

/**
 * Each pixel stands for `block` by `block` of the given ones: their mean rate where it falls,
 * and fainter the less of the block that is. This keeps the edges soft.
 */
export function paintPrecipitation(source: RgbaImage, block: number): RgbaImage {
  const width = Math.floor(source.width / block);
  const height = Math.floor(source.height / block);
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let wet = 0;
      let snowing = 0;
      let rate = 0;
      for (let dy = 0; dy < block; dy++) {
        const row = (y * block + dy) * source.width + x * block;
        for (let i = row * 4; i < (row + block) * 4; i += 4) {
          if (source.rgba[i + 3] === 0) continue;
          const reading = readGibsPrecipitation(
            source.rgba[i]!,
            source.rgba[i + 1]!,
            source.rgba[i + 2]!,
          );
          if (reading === undefined) continue;
          wet += 1;
          rate += reading.mmPerHour;
          if (reading.kind === "snow") snowing += 1;
        }
      }
      if (wet === 0) continue;
      const kind = snowing * 2 > wet ? "snow" : "rain";
      const [red, green, blue, alpha01] = precipitationColor(kind, rate / wet);
      const to = (y * width + x) * 4;
      rgba[to] = Math.round(red);
      rgba[to + 1] = Math.round(green);
      rgba[to + 2] = Math.round(blue);
      rgba[to + 3] = Math.round((alpha01 * wet * 255) / (block * block));
    }
  }
  return { width, height, rgba };
}
