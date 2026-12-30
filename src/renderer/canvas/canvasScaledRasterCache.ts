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
 * Requests for one size in a row before a copy is made. Zooming asks for a new size every frame,
 * and a wrapped map asks once per visible copy of the world, so this must exceed a few of those.
 */
const REQUESTS_BEFORE_SCALING = 8;

/** Sources less than this many times the drawn size are cheap enough to draw directly. */
const MIN_REDUCTION = 1.2;

let requestedKey = "";
let requestCount = 0;
let scaled: { key: string; canvas: HTMLCanvasElement } | null = null;

/**
 * Returns `source` resampled once to the device size it is drawn at, or null while the caller
 * should draw `source` itself. Drawing a map several times larger than the screen takes
 * milliseconds; drawing the copy takes a fraction of one. Only the last copy is kept.
 */
export function getScaledRasterForDraw(
  source: HTMLImageElement | HTMLCanvasElement,
  sourceKey: string,
  deviceWidth: number,
  deviceHeight: number,
): HTMLCanvasElement | null {
  const sourceWidth = "naturalWidth" in source ? source.naturalWidth : source.width;
  const w = Math.round(deviceWidth);
  const h = Math.round(deviceHeight);
  if (w <= 0 || h <= 0 || sourceWidth < w * MIN_REDUCTION) {
    return null;
  }
  const key = `${sourceKey}\u0000${w}\u0000${h}`;
  if (scaled?.key === key) {
    return scaled.canvas;
  }
  if (key !== requestedKey) {
    requestedKey = key;
    requestCount = 0;
  }
  requestCount++;
  if (requestCount < REQUESTS_BEFORE_SCALING || typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  scaled = { key, canvas };
  return canvas;
}

export function __clearScaledRasterCacheForTests(): void {
  requestedKey = "";
  requestCount = 0;
  scaled = null;
}
