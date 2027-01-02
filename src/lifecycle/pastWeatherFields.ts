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
 * The weather before the forecasts that are kept: ERA5, hour by hour since 1940. It is a model led
 * by all that was measured at the time. Google has each hour of each field as a file of its own. What
 * is known at many heights is in one file for all of them, of which only the blocks of one are read.
 */

import type { NumberField } from "../core/numberField";
import { decodeBlosc, decodeBloscPart, packedPartOf, readBloscHead } from "./blosc";
import type { FieldUnit } from "./grib2";

const HOUR_MS = 3_600_000;
const WIDTH = 1440;
const HEIGHT = 721;
const COUNTED_FROM_MS = Date.UTC(1900, 0, 1);

export const PAST_WEATHER_FROM_MS = Date.UTC(1940, 0, 1);

/** This way of asking is the one that a web page is allowed. */
const FILES_URL = "https://storage.googleapis.com/storage/v1/b/gcp-public-data-arco-era5/o/";
const FOLDER = "ar/full_37-1h-0p25deg-chunk-1.zarr-v3/";

/** The heights a file may hold, by the pressure of the air there, in hPa. */
const HEIGHTS_HPA = [
  1, 2, 3, 5, 7, 10, 20, 30, 50, 70, 100, 125, 150, 175, 200, 225, 250, 300, 350, 400, 450, 500, 550,
  600, 650, 700, 750, 775, 800, 825, 850, 875, 900, 925, 950, 975, 1000,
];
const FIELD_BYTES = WIDTH * HEIGHT * 4;

/** With `hPa`, the file with all heights. */
export function pastFieldUrl(variable: string, validMs: number, hPa?: number): string {
  const hour = Math.round((validMs - COUNTED_FROM_MS) / HOUR_MS);
  const chunk = hPa === undefined ? `${hour}.0.0` : `${hour}.0.0.0`;
  return `${FILES_URL}${encodeURIComponent(`${FOLDER}${variable}/${chunk}`)}?alt=media`;
}

/** The start of a file with all heights, which says where in it each of them is. */
export const PAST_HEIGHTS_HEAD = { offset: 0, length: 4096 };

/** Where one height is in such a file, and how to read it. Throws when the file is of another kind. */
export function pastHeightPart(
  headBytes: Uint8Array,
  hPa: number,
): Readonly<{
  offset: number;
  length: number;
  decode: (bytes: Uint8Array, unit: FieldUnit) => NumberField;
}> {
  const head = readBloscHead(headBytes);
  const level = HEIGHTS_HPA.indexOf(hPa);
  if (level < 0 || head.size !== HEIGHTS_HPA.length * FIELD_BYTES) {
    throw new Error("ERA5 heights of another kind");
  }
  const from = level * FIELD_BYTES;
  const part = packedPartOf(head, from, from + FIELD_BYTES);
  return {
    ...part,
    decode: (bytes, unit) =>
      fieldOf(decodeBloscPart(head, bytes, part.offset, from, from + FIELD_BYTES), unit),
  };
}

/** Throws when the bytes are not a whole field. */
export function decodePastField(bytes: Uint8Array, unit: FieldUnit): NumberField {
  return fieldOf(decodeBlosc(bytes), unit);
}

/** The numbers of a field that start at 0° east, in rows from the North Pole down, or from the South Pole up. */
export function fieldOf(
  unpacked: Uint8Array,
  { step, zeroInSource, oneInSource, inGaps }: FieldUnit,
  { isFromSouth = false } = {},
): NumberField {
  if (unpacked.length !== FIELD_BYTES) throw new Error("past field of another size");
  const numbers = new DataView(unpacked.buffer, unpacked.byteOffset, unpacked.byteLength);
  const values = new Int16Array(WIDTH * HEIGHT);
  for (let i = 0; i < values.length; i++) {
    const number = numbers.getFloat32(i * 4, true);
    if (Number.isNaN(number) && inGaps === undefined) throw new Error("past field with gaps");
    const row = Math.floor(i / WIDTH);
    // Its rows start at 0°, those of a map at 180° west.
    const column = (i + WIDTH / 2) % WIDTH;
    values[(isFromSouth ? HEIGHT - 1 - row : row) * WIDTH + column] = Number.isNaN(number)
      ? inGaps!
      : Math.round((number - zeroInSource) / oneInSource / step);
  }
  return { width: WIDTH, height: HEIGHT, step, values };
}
