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
 * by all that was measured at the time. Google has each hour of each field as a file of its own.
 */

import type { NumberField } from "../core/numberField";
import { decodeBlosc } from "./blosc";
import type { FieldUnit } from "./grib2";

const HOUR_MS = 3_600_000;
const WIDTH = 1440;
const HEIGHT = 721;
const COUNTED_FROM_MS = Date.UTC(1900, 0, 1);

export const PAST_WEATHER_FROM_MS = Date.UTC(1940, 0, 1);

/** This way of asking is the one that a web page is allowed. */
const FILES_URL = "https://storage.googleapis.com/storage/v1/b/gcp-public-data-arco-era5/o/";
const FOLDER = "ar/full_37-1h-0p25deg-chunk-1.zarr-v3/";

export function pastFieldUrl(variable: string, validMs: number): string {
  const hour = Math.round((validMs - COUNTED_FROM_MS) / HOUR_MS);
  return `${FILES_URL}${encodeURIComponent(`${FOLDER}${variable}/${hour}.0.0`)}?alt=media`;
}

/** Throws when the bytes are not a whole field. */
export function decodePastField(
  bytes: Uint8Array,
  { step, zeroInSource, oneInSource }: FieldUnit,
): NumberField {
  const unpacked = decodeBlosc(bytes);
  if (unpacked.length !== WIDTH * HEIGHT * 4) throw new Error("ERA5 field of another size");
  const numbers = new DataView(unpacked.buffer, unpacked.byteOffset, unpacked.byteLength);
  const values = new Int16Array(WIDTH * HEIGHT);
  for (let i = 0; i < values.length; i++) {
    const number = numbers.getFloat32(i * 4, true);
    if (Number.isNaN(number)) throw new Error("ERA5 field with gaps");
    // Its rows start at 0°, those of a map at 180° west.
    const column = i % WIDTH;
    const east = column < WIDTH / 2 ? WIDTH / 2 : -WIDTH / 2;
    values[i + east] = Math.round((number - zeroInSource) / oneInSource / step);
  }
  return { width: WIDTH, height: HEIGHT, step, values };
}
