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

/** Reads the names a TrueType or OpenType font gives itself, from its `name` table. */

const TTF = 0x00010000;
const OTF = 0x4f54544f; // "OTTO"
const APPLE_TTF = 0x74727565; // "true"
const NAME_TABLE = 0x6e616d65; // "name"

/** Family, full, and PostScript name. */
const NAME_IDS = [1, 4, 6];

/** Empty when the bytes are not a font, or are one that cannot be read. */
export function fontNames(bytes: Uint8Array): readonly string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    if (![TTF, OTF, APPLE_TTF].includes(view.getUint32(0))) {
      return [];
    }
    const tables = view.getUint16(4);
    for (let i = 0; i < tables; i += 1) {
      const record = 12 + i * 16;
      if (view.getUint32(record) === NAME_TABLE) {
        return namesInTable(view, view.getUint32(record + 8));
      }
    }
    return [];
  } catch (error) {
    if (error instanceof RangeError) {
      return [];
    }
    throw error;
  }
}

function namesInTable(view: DataView, table: number): readonly string[] {
  const count = view.getUint16(table + 2);
  const strings = table + view.getUint16(table + 4);
  const names = new Set<string>();
  for (let i = 0; i < count; i += 1) {
    const record = table + 6 + i * 12;
    if (!NAME_IDS.includes(view.getUint16(record + 6))) {
      continue;
    }
    // Macintosh names have one byte for a letter, all others two.
    const step = view.getUint16(record) === 1 ? 1 : 2;
    const start = strings + view.getUint16(record + 10);
    let name = "";
    for (let at = 0; at + step <= view.getUint16(record + 8); at += step) {
      name += String.fromCharCode(step === 1 ? view.getUint8(start + at) : view.getUint16(start + at));
    }
    names.add(name.trim());
  }
  return [...names];
}
