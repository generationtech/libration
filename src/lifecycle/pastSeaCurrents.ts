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
 * The currents at the surface of the sea before the forecasts that are kept: GLORYS12, a model of the
 * sea led by what satellites and floats measured. OGS has the mean of each day as a file of its own,
 * for each of the two directions.
 */

import type { NumberField } from "../core/numberField";
import { decodeBlosc } from "./blosc";
import type { FieldUnit } from "./grib2";
import { fieldOf } from "./pastWeatherFields";

const DAY_MS = 86_400_000;

export const PAST_CURRENTS_FROM_MS = Date.UTC(1993, 0, 1);
/** After the last day it has. */
export const PAST_CURRENTS_TO_MS = Date.UTC(2024, 0, 1);

const FILES_URL = "https://ogs-arco-ocean.s3.eu-south-1.amazonaws.com/datasets/res=0p25/";

/** Eastward and northward. */
export type PastCurrentName = "uo" | "vo";

/** The file of the day that holds the instant; null for a day it does not have. */
export function pastCurrentUrl(name: PastCurrentName, atMs: number): string | null {
  if (atMs < PAST_CURRENTS_FROM_MS || atMs >= PAST_CURRENTS_TO_MS) return null;
  return `${FILES_URL}${name}/${Math.floor((atMs - PAST_CURRENTS_FROM_MS) / DAY_MS)}.0.0.0`;
}

/** Throws when the bytes are not a whole field. */
export function decodePastCurrent(bytes: Uint8Array, unit: FieldUnit): NumberField {
  return fieldOf(decodeBlosc(bytes), unit, { isFromSouth: true });
}
