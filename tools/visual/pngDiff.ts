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
 * Pixel comparison of two PNG captures. Development tooling only.
 *
 * The result says where and how much two images differ. Whether a difference is
 * a regression is a judgement for whoever reads it; this module does not decide.
 */

import { decode, encode } from "fast-png";

export interface PngDiffResult {
  /** False when dimensions differ; the pixel fields are then zero. */
  comparable: boolean;
  width: number;
  height: number;
  otherWidth: number;
  otherHeight: number;
  differingPixels: number;
  differingFraction: number;
  /** Largest single-channel difference, 0–255. */
  maxChannelDelta: number;
  /** Bounding box of differing pixels in image pixels, or null when identical. */
  bounds: { x: number; y: number; width: number; height: number } | null;
  /** Encoded diff image: dimmed base with differing pixels in magenta. */
  diffPng: Uint8Array | null;
}

interface Rgba {
  width: number;
  height: number;
  data: Uint8Array;
}

function toRgba8(bytes: Uint8Array): Rgba {
  const image = decode(bytes);
  const { width, height, channels, depth } = image;
  const shift = depth === 16 ? 8 : 0;
  const source = image.data;
  const data = new Uint8Array(width * height * 4);
  for (let i = 0, o = 0; i < width * height; i += 1, o += 4) {
    const s = i * channels;
    const read = (c: number): number => (source[s + c] as number) >> shift;
    if (channels >= 3) {
      data[o] = read(0);
      data[o + 1] = read(1);
      data[o + 2] = read(2);
      data[o + 3] = channels === 4 ? read(3) : 255;
    } else {
      const gray = read(0);
      data[o] = gray;
      data[o + 1] = gray;
      data[o + 2] = gray;
      data[o + 3] = channels === 2 ? read(1) : 255;
    }
  }
  return { width, height, data };
}

/**
 * Compare two PNGs. A pixel differs when any channel differs by more than
 * `tolerance` (default 0: exact).
 */
export function diffPng(baseBytes: Uint8Array, otherBytes: Uint8Array, tolerance = 0): PngDiffResult {
  const base = toRgba8(baseBytes);
  const other = toRgba8(otherBytes);
  const shape = {
    width: base.width,
    height: base.height,
    otherWidth: other.width,
    otherHeight: other.height,
  };
  if (base.width !== other.width || base.height !== other.height) {
    return {
      ...shape,
      comparable: false,
      differingPixels: 0,
      differingFraction: 0,
      maxChannelDelta: 0,
      bounds: null,
      diffPng: null,
    };
  }

  const { width, height } = base;
  const out = new Uint8Array(width * height * 4);
  let differingPixels = 0;
  let maxChannelDelta = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const o = (y * width + x) * 4;
      let delta = 0;
      for (let c = 0; c < 4; c += 1) {
        const d = Math.abs((base.data[o + c] as number) - (other.data[o + c] as number));
        if (d > delta) delta = d;
      }
      if (delta > maxChannelDelta) maxChannelDelta = delta;
      if (delta > tolerance) {
        differingPixels += 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        out[o] = 255;
        out[o + 1] = 0;
        out[o + 2] = 255;
      } else {
        const luma =
          0.299 * (base.data[o] as number) + 0.587 * (base.data[o + 1] as number) + 0.114 * (base.data[o + 2] as number);
        const dim = Math.round(32 + luma * 0.35);
        out[o] = dim;
        out[o + 1] = dim;
        out[o + 2] = dim;
      }
      out[o + 3] = 255;
    }
  }

  return {
    ...shape,
    comparable: true,
    differingPixels,
    differingFraction: differingPixels / (width * height),
    maxChannelDelta,
    bounds: maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
    diffPng: differingPixels > 0 ? encode({ width, height, data: out, channels: 4, depth: 8 }) : null,
  };
}
