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
/** Reads and makes pictures with the browser's own code, in a page or a worker. */

import type { RgbaImage } from "./precipitationImage";

/** What a test replaces, as it has no browser. */
export type ImageCodec = Readonly<{
  /** Rejects when the bytes are no picture. */
  decode: (bytes: Uint8Array, contentType: string) => Promise<RgbaImage>;
  /** Small rather than exact; keeps what is transparent. */
  encode: (image: RgbaImage) => Promise<Blob>;
}>;

const QUALITY = 0.86;

function contextOf(canvas: OffscreenCanvas): OffscreenCanvasRenderingContext2D {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) throw new Error("no canvas");
  return context;
}

export const browserImageCodec: ImageCodec = {
  async decode(bytes, contentType) {
    const bitmap = await createImageBitmap(
      new Blob([bytes as Uint8Array<ArrayBuffer>], { type: contentType }),
      { colorSpaceConversion: "none", premultiplyAlpha: "none" },
    );
    const { width, height } = bitmap;
    const context = contextOf(new OffscreenCanvas(width, height));
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const { data } = context.getImageData(0, 0, width, height);
    return { width, height, rgba: new Uint8Array(data.buffer) };
  },
  async encode({ width, height, rgba }) {
    const canvas = new OffscreenCanvas(width, height);
    const pixels = new Uint8ClampedArray(rgba.buffer as ArrayBuffer, rgba.byteOffset, rgba.length);
    contextOf(canvas).putImageData(new ImageData(pixels, width, height), 0, 0);
    // Where a browser cannot make WebP, this makes a PNG.
    return canvas.convertToBlob({ type: "image/webp", quality: QUALITY });
  },
};
