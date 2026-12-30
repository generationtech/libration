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

export type RawImage = { pixels: Uint8Array; width: number; height: number; channels: number };

/**
 * One square tile of a full-world image, widened by `marginPx` on each side: around the ±180°
 * edge horizontally, and only as far as the poles vertically.
 */
export function cutTile(
  image: RawImage,
  column: number,
  row: number,
  tilePx: number,
  marginPx: number,
): RawImage {
  const { width, channels } = image;
  const left = column * tilePx - marginPx;
  const top = Math.max(0, row * tilePx - marginPx);
  const bottom = Math.min(image.height, (row + 1) * tilePx + marginPx);
  const tileWidth = tilePx + 2 * marginPx;
  const pixels = new Uint8Array(tileWidth * (bottom - top) * channels);
  let out = 0;
  for (let y = top; y < bottom; y += 1) {
    for (let x = left; x < left + tileWidth; x += 1) {
      const from = (y * width + ((x + width) % width)) * channels;
      for (let channel = 0; channel < channels; channel += 1) pixels[out++] = image.pixels[from + channel]!;
    }
  }
  return { pixels, width: tileWidth, height: bottom - top, channels };
}
