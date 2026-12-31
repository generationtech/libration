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

/**
 * Makes the fallback map, `world-equirectangular.jpg`, and its thumbnail from NASA's Blue Marble for July, which is in
 * the public domain: the land brightened, the near-black sea recolored to a light blue. The graticule is left to the
 * app's own layer.
 *
 * Run: `./dev npm run maps:bright-sea`.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import jpeg from "jpeg-js";

const MAPS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../public/maps");
const SOURCE = join(MAPS_DIR, "variants/equirect-world-blue-marble-t-v1/07.jpg");

const SOURCE_SEA = [2, 5, 20] as const;
const SEA = [50, 134, 170] as const;
/** How much of the lighter blue over shallow water is kept. */
const SHALLOWS_GAIN = 0.55;
const LAND_GAMMA = 0.76;

type Raster = { readonly width: number; readonly height: number; readonly data: Uint8Array };

function rampUp(value: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Water is bluer than it is red or, by some coasts, nearly black. Unlike ice in shadow it is dark. */
function waterShare(red: number, green: number, blue: number): number {
  const blueness = rampUp(blue - red, -1, 6);
  const blackness = 1 - rampUp(red + green, 14, 30);
  return Math.max(blueness, blackness) * (1 - rampUp(red, 90, 160));
}

export function brightSea({ width, height, data }: Raster): Raster {
  const out = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const water = waterShare(data[i]!, data[i + 1]!, data[i + 2]!);
    for (let channel = 0; channel < 3; channel++) {
      const value = data[i + channel]!;
      const land = 255 * (value / 255) ** LAND_GAMMA;
      const sea = SEA[channel]! + Math.max(0, value - SOURCE_SEA[channel]!) * SHALLOWS_GAIN;
      out[i + channel] = Math.min(255, Math.round(land + (sea - land) * water));
    }
    out[i + 3] = 255;
  }
  return { width, height, data: out };
}

/** Averages whole blocks of pixels, so both sides must divide evenly. */
export function shrink({ width, height, data }: Raster, toWidth: number): Raster {
  const factor = width / toWidth;
  if (!Number.isInteger(factor) || height % factor !== 0) {
    throw new Error(`${width}×${height} does not divide into a width of ${toWidth}`);
  }
  const toHeight = height / factor;
  const out = new Uint8Array(toWidth * toHeight * 4);
  for (let y = 0; y < toHeight; y++) {
    for (let x = 0; x < toWidth; x++) {
      for (let channel = 0; channel < 4; channel++) {
        let sum = 0;
        for (let dy = 0; dy < factor; dy++) {
          for (let dx = 0; dx < factor; dx++) {
            sum += data[((y * factor + dy) * width + x * factor + dx) * 4 + channel]!;
          }
        }
        out[(y * toWidth + x) * 4 + channel] = Math.round(sum / (factor * factor));
      }
    }
  }
  return { width: toWidth, height: toHeight, data: out };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const map = brightSea(jpeg.decode(readFileSync(SOURCE), { useTArray: true, maxMemoryUsageInMB: 512 }));
  const write = (raster: Raster, quality: number, path: string): void =>
    writeFileSync(join(MAPS_DIR, path), jpeg.encode(raster, quality).data);
  write(shrink(map, 2700), 88, "world-equirectangular.jpg");
  write(shrink(map, 900), 85, "previews/world-equirectangular-thumb.jpg");
}
