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

/** Reads and writes the pictures of scenarios, which are bundled as data URLs. */

import {
  decodeCloudsPngRgba,
  encodeRgbaPng,
  type CloudsPngRgba,
} from "../lifecycle/cloudsPng";

export function readPngDataUrl(url: string): CloudsPngRgba {
  const bytes = atob(url.slice(url.indexOf(",") + 1));
  const decoded = decodeCloudsPngRgba(Uint8Array.from(bytes, (char) => char.charCodeAt(0)));
  if (decoded === null) throw new Error("scenario: unreadable image");
  return decoded;
}

export function pngDataUrl(width: number, height: number, rgba: Uint8Array): string {
  return bytesAsDataUrl(encodeRgbaPng(width, height, rgba) ?? new Uint8Array());
}

export function bytesAsDataUrl(png: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < png.length; i += 0x8000) {
    binary += String.fromCharCode(...png.subarray(i, i + 0x8000));
  }
  return `data:image/png;base64,${btoa(binary)}`;
}
