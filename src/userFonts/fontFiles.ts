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

/** Takes the fonts out of a file as people download them: a font by itself, or a zip file with fonts in it. */

import { unzipSync } from "fflate";

/** Far more than any font here needs; keeps a wrong file from filling the memory. */
export const MAX_FILE_BYTES = 10_000_000;

const FONT_FILE = /\.(?:ttf|otf)$/i;

export function fontsInFile(bytes: Uint8Array<ArrayBuffer>): readonly Uint8Array<ArrayBuffer>[] {
  if (bytes.length > MAX_FILE_BYTES) {
    return [];
  }
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!isZip) {
    return [bytes];
  }
  try {
    const files = unzipSync(bytes, {
      filter: ({ name, originalSize }) => FONT_FILE.test(name) && originalSize <= MAX_FILE_BYTES,
    });
    return Object.values(files).map((font) => new Uint8Array(font));
  } catch {
    return []; // A damaged zip file has no fonts in it.
  }
}
