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
 * Reads one field of numbers from a GRIB2 message, in the one form ECMWF's open data has: a grid
 * of longitude and latitude from the North Pole down, packed by the method of `aecDecode.ts`.
 * Anything else is refused rather than guessed at.
 */

import type { NumberField } from "../core/numberField";
import { decodeAec } from "./aecDecode";

/** How a field is to be kept, and how it is told: degrees Celsius from kelvins, for one. */
export type FieldUnit = Readonly<{
  step: number;
  /** What stands for 0 in the message, and for 1 more. */
  zeroInSource: number;
  oneInSource: number;
  /** What is kept where there is no number, as on land in a field of the sea. Without it, a field with gaps is refused. */
  inGaps?: number;
}>;

const LONGITUDE_LATITUDE_GRID = 0;
const CCSDS_PACKING = 42;
const NO_BITMAP = 255;
const BITMAP_FOLLOWS = 0;
/** Numbers have their high byte first and are told as differences. May also say 3 bytes each. */
const USUAL_FLAGS = 12;
const THREE_BYTES_FLAG = 2;
const MICRODEGREES = 1_000_000;

/** Throws when the bytes are not such a message. */
export function decodeGribField(bytes: Uint8Array, unit: FieldUnit): NumberField {
  const { step, zeroInSource, oneInSource, inGaps } = unit;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const isGrib = bytes.length > 20 && view.getUint32(0) === 0x47524942 && view.getUint8(7) === 2;
  if (!isGrib) throw new Error("not a GRIB2 message");

  let grid: Readonly<{ width: number; height: number; westDeg: number }> | null = null;
  let packing: Packing | null = null;
  /** One bit for each place of the grid, set where there is a number. Null when there are no gaps. */
  let bitmap: Uint8Array | null = null;
  let at = 16;
  while (at + 5 <= bytes.length && view.getUint32(at) !== 0x37373737) {
    const length = view.getUint32(at);
    if (length < 5 || at + length > bytes.length) break;
    const section = new DataView(bytes.buffer, bytes.byteOffset + at, length);
    switch (section.getUint8(4)) {
      case 3:
        grid = readGrid(section);
        break;
      case 5:
        packing = readPacking(section);
        break;
      case 6:
        if (section.getUint8(5) === NO_BITMAP) break;
        if (inGaps === undefined || section.getUint8(5) !== BITMAP_FOLLOWS) {
          throw new Error("fields with gaps are not supported");
        }
        bitmap = bytes.subarray(at + 6, at + length);
        break;
      case 7: {
        if (grid === null || packing === null) throw new Error("GRIB sections out of order");
        const { width, height, westDeg } = grid;
        const known = bitmap === null ? width * height : bitsSetIn(bitmap, width * height);
        if (packing.count !== known) throw new Error("GRIB grid and numbers do not match");
        const raw = decodeAec(bytes.subarray(at + 5, at + length), packing.count, packing);
        const tens = 10 ** -packing.decimalScale;
        const first = (packing.reference * tens - zeroInSource) / oneInSource / step;
        const each = (2 ** packing.binaryScale * tens) / oneInSource / step;
        const values = new Int16Array(width * height);
        // The first column is moved to 180° west, where a map starts.
        const shift = Math.round(((westDeg + 180) / 360) * width) % width;
        let next = 0;
        for (let row = 0; row < height; row++) {
          const start = row * width;
          for (let i = 0; i < width; i++) {
            const column = i + shift < width ? i + shift : i + shift - width;
            const hasNumber = bitmap === null || isSet(bitmap, start + i);
            values[start + column] = hasNumber ? Math.round(first + each * raw[next++]!) : inGaps!;
          }
        }
        return { width, height, step, values };
      }
    }
    at += length;
  }
  throw new Error("GRIB message without numbers");
}

const isSet = (bitmap: Uint8Array, i: number): boolean =>
  ((bitmap[i >> 3]! >> (7 - (i & 7))) & 1) === 1;

/** -1 when it is too short for so many. */
function bitsSetIn(bitmap: Uint8Array, count: number): number {
  if (bitmap.length * 8 < count) return -1;
  let set = 0;
  for (let i = 0; i < count; i++) if (isSet(bitmap, i)) set++;
  return set;
}

function readGrid(section: DataView): { width: number; height: number; westDeg: number } {
  const width = section.getUint32(30);
  const height = section.getUint32(34);
  const stepDeg = 360 / width;
  const isWhole =
    section.getUint16(12) === LONGITUDE_LATITUDE_GRID &&
    signed32(section, 46) === 90 * MICRODEGREES &&
    signed32(section, 55) === -90 * MICRODEGREES &&
    Math.abs(section.getUint32(63) / MICRODEGREES - stepDeg) < 1e-6 &&
    Math.abs(section.getUint32(67) / MICRODEGREES - 180 / (height - 1)) < 1e-6 &&
    section.getUint8(71) === 0;
  if (!isWhole) throw new Error("unsupported GRIB grid");
  const westDeg = ((signed32(section, 50) / MICRODEGREES + 540) % 360) - 180;
  return { width, height, westDeg };
}

type Packing = Readonly<{
  count: number;
  reference: number;
  binaryScale: number;
  decimalScale: number;
  bitsPerSample: number;
  blockSize: number;
  blocksPerInterval: number;
}>;

function readPacking(section: DataView): Packing {
  const flags = section.getUint8(21);
  if (section.getUint16(9) !== CCSDS_PACKING || (flags & ~THREE_BYTES_FLAG) !== USUAL_FLAGS) {
    throw new Error("unsupported GRIB packing");
  }
  return {
    count: section.getUint32(5),
    reference: section.getFloat32(11),
    binaryScale: signed16(section, 15),
    decimalScale: signed16(section, 17),
    bitsPerSample: section.getUint8(19),
    blockSize: section.getUint8(22),
    blocksPerInterval: section.getUint16(23),
  };
}

/** GRIB keeps the sign in the first bit and the size in the others. */
function signed16(view: DataView, at: number): number {
  const word = view.getUint16(at);
  return word & 0x8000 ? -(word & 0x7fff) : word;
}

function signed32(view: DataView, at: number): number {
  const word = view.getUint32(at);
  return word >= 0x80000000 ? -(word - 0x80000000) : word;
}
