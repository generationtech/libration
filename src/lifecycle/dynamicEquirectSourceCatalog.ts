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
 * Durable equirect dynamic-source catalog (DLC-1).
 * Persist {@link DynamicEquirectSourceCatalogEntry#sourceId} in SceneConfig — never CDN URLs.
 * @see docs/specs/scene/dynamic-data-lifecycle-plan.md
 */

import type { ColorMapKind } from "../core/colorMaps";
import type { DynamicSourceId } from "./dynamicSnapshotTypes";
import { isValidDynamicSourceId } from "./dynamicSnapshotContracts";
import {
  CLOUDS_CATALOG_ATTRIBUTION,
  CLOUDS_EUMET_LICENSE_NOTE,
} from "./cloudProvenance";
import { CLOUDS_COMPOSITE_REFRESH_INTERVAL_MS, CLOUDS_GIBS_GEO_FRESH_MAX_AGE_MS, CLOUDS_GIBS_GEO_STALE_MAX_AGE_MS } from "./cloudsSectors";

export type DynamicEquirectSourceCatalogEntry = Readonly<{
  sourceId: DynamicSourceId;
  /** Short UI label. */
  label: string;
  kind: "equirectRaster";
  attribution: string;
  licenseNote?: string;
  /** Preferred periodic refresh cadence (ms). */
  defaultRefreshIntervalMs: number;
  /**
   * Spatial contract note for curators / docs.
   * Product prefers −180…+180° equirect.
   */
  spatialNote: string;
  /**
   * When `wallClockCurrent`, presentation is suppressed unless product time is
   * live-enough relative to wall-clock now.
   */
  timePolicy?: "wallClockCurrent";
  /** Provider/source nominal observation cadence when known. */
  nominalCadenceMs?: number;
  /** Observation age ≤ this is presented as recent. */
  freshUntilMs?: number;
  /** Observation age ≤ this may still paint as stale. */
  staleUntilMs?: number;
  /** Observation age above this suppresses paint. */
  suppressAfterMs?: number;
  coverageKind?: "global" | "partial";
}>;

/** DLC-1 first consumer: global equirect clouds (durable id preserved). */
export const GLOBAL_CLOUDS_IR_SOURCE_ID: DynamicSourceId = "global-clouds-ir-v1";

/**
 * Default refresh for Clouds v3 (per-sector GEO ~10–15 min). The adapter
 * skips EUMET ring GetMap when a valid ring was fetched within 30 min.
 * Acquisition still runs outside rAF.
 */
export const GLOBAL_CLOUDS_IR_DEFAULT_REFRESH_INTERVAL_MS =
  CLOUDS_COMPOSITE_REFRESH_INTERVAL_MS;

const GLOBAL_CLOUDS_IR_ENTRY: DynamicEquirectSourceCatalogEntry = {
  sourceId: GLOBAL_CLOUDS_IR_SOURCE_ID,
  label: "Clouds",
  kind: "equirectRaster",
  attribution: CLOUDS_CATALOG_ATTRIBUTION,
  licenseNote: `${CLOUDS_EUMET_LICENSE_NOTE} NASA GIBS Band13 sectors are independent observations with NASA Earthdata attribution.`,
  defaultRefreshIntervalMs: GLOBAL_CLOUDS_IR_DEFAULT_REFRESH_INTERVAL_MS,
  spatialNote:
    "Full-world equirectangular −180…+180° longitude, −90…+90° latitude. Best-current composition: EUMETSAT geostationary-ring IR as backstop; GOES-West, GOES-East, Meteosat FES, and Himawari overwrite their footprints with independent observation times. Polar holes stay transparent.",
  timePolicy: "wallClockCurrent",
  nominalCadenceMs: 10 * 60 * 1000,
  freshUntilMs: CLOUDS_GIBS_GEO_FRESH_MAX_AGE_MS,
  staleUntilMs: CLOUDS_GIBS_GEO_STALE_MAX_AGE_MS,
  suppressAfterMs: CLOUDS_GIBS_GEO_STALE_MAX_AGE_MS,
  coverageKind: "global",
};

export const PRECIPITATION_SOURCE_ID: DynamicSourceId = "nasa-imerg-precipitation-v1";

/** Read through its archive at every time, the present too (`precipitationArchive.ts`). */
const PRECIPITATION_ENTRY: DynamicEquirectSourceCatalogEntry = {
  sourceId: PRECIPITATION_SOURCE_ID,
  label: "Rain and snow",
  kind: "equirectRaster",
  attribution: "NASA GPM IMERG, through NASA GIBS",
  defaultRefreshIntervalMs: 10 * 60 * 1000,
  spatialNote:
    "Full-world equirectangular −180…+180° longitude, −90…+90° latitude, from measurements 0.1° apart. Sparse near the poles.",
  nominalCadenceMs: 30 * 60 * 1000,
  coverageKind: "global",
};

export const TRUE_COLOR_CLOUDS_SOURCE_ID: DynamicSourceId = "satellites-true-color-clouds-v1";

/** Likewise read through its archive at every time (`trueColorCloudsArchive.ts`). */
const TRUE_COLOR_CLOUDS_ENTRY: DynamicEquirectSourceCatalogEntry = {
  sourceId: TRUE_COLOR_CLOUDS_SOURCE_ID,
  label: "Clouds in true colors",
  kind: "equirectRaster",
  attribution: "NOAA and NASA, through NASA GIBS; EUMETSAT; Japan Meteorological Agency",
  defaultRefreshIntervalMs: 10 * 60 * 1000,
  spatialNote:
    "Full-world equirectangular −180…+180° longitude, −90…+90° latitude. Five weather satellites up to about 70° from the equator, and a picture of the last whole day elsewhere, by daylight only.",
  nominalCadenceMs: 10 * 60 * 1000,
  coverageKind: "global",
};

export const COLOR_MAP_SOURCE_IDS: Readonly<Record<ColorMapKind, DynamicSourceId>> = {
  seaTemperature: "nasa-sea-temperature-v1",
  seaTemperatureAnomaly: "nasa-sea-temperature-anomaly-v1",
  seaIce: "nasa-sea-ice-v1",
  fireDanger: "copernicus-fire-danger-v1",
  drought: "copernicus-drought-v1",
};

/** Likewise read through its archive at every time (`colorMapArchive.ts`). */
function colorMapEntry(
  kind: ColorMapKind,
  label: string,
  attribution: string,
  days = 1,
): DynamicEquirectSourceCatalogEntry {
  return {
    sourceId: COLOR_MAP_SOURCE_IDS[kind],
    label,
    kind: "equirectRaster",
    attribution,
    defaultRefreshIntervalMs: 60 * 60 * 1000,
    spatialNote:
      "Full-world equirectangular −180…+180° longitude, −90…+90° latitude. Clear where nothing is known.",
    nominalCadenceMs: days * 24 * 60 * 60 * 1000,
    coverageKind: "global",
  };
}

const COLOR_MAP_ENTRIES: readonly DynamicEquirectSourceCatalogEntry[] = [
  colorMapEntry(
    "seaTemperature",
    "Sea temperature",
    "NASA JPL GHRSST MUR, and NOAA AVHRR-OI before September 2002, through NASA GIBS",
  ),
  colorMapEntry(
    "seaTemperatureAnomaly",
    "Warmer or colder sea",
    "NASA JPL GHRSST MUR, through NASA GIBS",
  ),
  colorMapEntry("seaIce", "Sea ice", "NASA JPL GHRSST MUR, through NASA GIBS"),
  colorMapEntry(
    "fireDanger",
    "Fire danger",
    "Global Wildfire Information System, Copernicus Emergency Management Service, from a forecast by ECMWF",
  ),
  colorMapEntry(
    "drought",
    "Drought",
    "Global Drought Observatory, Copernicus Emergency Management Service",
    10,
  ),
];

export const AIR_TEMPERATURE_SOURCE_ID: DynamicSourceId = "ecmwf-air-temperature-v1";

/** Likewise read through its archive at every time (`weatherArchive.ts`). */
const AIR_TEMPERATURE_ENTRY: DynamicEquirectSourceCatalogEntry = {
  sourceId: AIR_TEMPERATURE_SOURCE_ID,
  label: "Temperature",
  kind: "equirectRaster",
  attribution: "ECMWF open data",
  defaultRefreshIntervalMs: 60 * 60 * 1000,
  spatialNote:
    "Full-world equirectangular −180…+180° longitude, −90…+90° latitude, painted from numbers 0.25° apart.",
  nominalCadenceMs: 6 * 60 * 60 * 1000,
  coverageKind: "global",
};

const BY_ID = new Map<DynamicSourceId, DynamicEquirectSourceCatalogEntry>([
  [GLOBAL_CLOUDS_IR_SOURCE_ID, GLOBAL_CLOUDS_IR_ENTRY],
  [PRECIPITATION_SOURCE_ID, PRECIPITATION_ENTRY],
  [TRUE_COLOR_CLOUDS_SOURCE_ID, TRUE_COLOR_CLOUDS_ENTRY],
  [AIR_TEMPERATURE_SOURCE_ID, AIR_TEMPERATURE_ENTRY],
  ...COLOR_MAP_ENTRIES.map((entry) => [entry.sourceId, entry] as const),
]);

export function listDynamicEquirectSourceCatalog(): readonly DynamicEquirectSourceCatalogEntry[] {
  return [...BY_ID.values()].sort((a, b) => a.sourceId.localeCompare(b.sourceId));
}

export function getDynamicEquirectSourceCatalogEntry(
  sourceId: DynamicSourceId,
): DynamicEquirectSourceCatalogEntry | null {
  if (!isValidDynamicSourceId(sourceId)) return null;
  return BY_ID.get(sourceId) ?? null;
}
