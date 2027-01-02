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
 * Where the maps of each kind come from. Painting takes long enough to be seen, so that part runs
 * in a worker (`colorMap.worker.ts`) where there is one.
 */

import { isSeaKind, type ColorMapKind } from "../core/colorMaps";
import type { LoadInWorker } from "./archiveWorker";
import {
  LAND_RISK_RECORDS,
  createLandRiskMapLoader,
  paintLandRiskMap,
} from "./landRiskArchiveImages";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import { SEA_RECORDS, createSeaMapLoader, paintSeaMap } from "./seaArchiveImages";
import type {
  ColorMapRecord,
  LoadColorMap,
  PaintMapRequest,
  PaintedMap,
} from "./worldPicture";

export const COLOR_MAP_RECORDS: Readonly<Record<ColorMapKind, ColorMapRecord>> = {
  ...SEA_RECORDS,
  ...LAND_RISK_RECORDS,
};

export function paintColorMap(
  request: PaintMapRequest,
  signal: AbortSignal,
  fetchFn?: LiveHttpFetchFn,
): Promise<PaintedMap | null> {
  const { kind } = request;
  return isSeaKind(kind)
    ? paintSeaMap({ ...request, kind }, signal, fetchFn)
    : paintLandRiskMap({ ...request, kind }, signal, fetchFn);
}

/** A loader for the maps of one kind. */
export function createColorMapLoader(
  kind: ColorMapKind,
  paint: LoadInWorker<PaintMapRequest, PaintedMap>,
  fetchFn?: LiveHttpFetchFn,
): LoadColorMap {
  if (isSeaKind(kind)) {
    const load = createSeaMapLoader(paint, fetchFn);
    return (request, signal) => load({ ...request, kind }, signal);
  }
  const load = createLandRiskMapLoader(paint, fetchFn);
  return (request, signal) => load({ ...request, kind }, signal);
}
