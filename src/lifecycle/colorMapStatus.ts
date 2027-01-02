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

/** What the Config panel says about the maps of the sea and of dry land. */

import { colorMapStartMs, type ColorMapKind } from "../core/colorMaps";
import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import type { ArchiveStatus } from "./productTimeArchive";

export type ColorMapStatus = Readonly<{
  hint: ArchiveStatus | "recorded";
  /** The day shown, or the first of the ten that a map of drought is of; null when nothing is. */
  dayMs: number | null;
  /** Whole days from that one to the one the map of the time shown would have. Negative at high speed. */
  daysBehind: number;
}>;

/** Null where the layer is off. */
export type ColorMapStatuses = Readonly<Record<ColorMapKind, ColorMapStatus | null>>;

export const NO_COLOR_MAP_STATUSES: ColorMapStatuses = {
  seaTemperature: null,
  seaTemperatureAnomaly: null,
  seaIce: null,
  fireDanger: null,
  drought: null,
};

const DAY_MS = 24 * 3_600_000;

export function resolveColorMapStatus(
  kind: ColorMapKind,
  view: PreparedEquirectRasterView | null,
  archive: ArchiveStatus | null,
  productUtcMs: number,
): ColorMapStatus {
  if (view === null) {
    const hint = archive === null || archive === "shown" ? "loading" : archive;
    return { hint, dayMs: null, daysBehind: 0 };
  }
  return {
    hint: view.origin === "fixture" ? "recorded" : "shown",
    dayMs: view.validTimeMs,
    daysBehind: Math.round((colorMapStartMs(kind, productUtcMs) - view.validTimeMs) / DAY_MS),
  };
}

type Words = Readonly<{
  title: string;
  name: string;
  since: string;
  source: string;
  /** Said of a time that is too far ahead, where the next days are known. */
  future?: string;
}>;

const WORDS: Readonly<Record<ColorMapKind, Words>> = {
  seaTemperature: { title: "Sea temperature", name: "sea temperature", since: "September 1981", source: "NASA" },
  seaTemperatureAnomaly: {
    title: "Warmer or colder sea",
    name: "map of warmer and colder sea",
    since: "September 2002",
    source: "NASA",
  },
  seaIce: { title: "Sea ice", name: "sea ice", since: "September 2002", source: "NASA" },
  fireDanger: {
    title: "Fire danger",
    name: "fire danger",
    since: "January 2024",
    source: "Copernicus",
    future: "Fire danger is forecast for the next eight days, and no further.",
  },
  drought: {
    title: "Drought",
    name: "risk of drought",
    since: "January 2010",
    source: "Copernicus",
  },
};

const dayFormat = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function colorMapStatusCopy(kind: ColorMapKind, status: ColorMapStatus): string {
  const { hint, dayMs, daysBehind } = status;
  const { title, name, since, source, future } = WORDS[kind];
  const Name = `${name[0]!.toUpperCase()}${name.slice(1)}`;
  switch (hint) {
    case "shown": {
      const of = `${Name} ${kind === "drought" ? "in the ten days from" : "of"} ${dayFormat.format(dayMs ?? 0)}`;
      if (daysBehind === 0) return `${of}.`;
      const days = Math.abs(daysBehind);
      return `${of}, ${days} ${days === 1 ? "day" : "days"} ${daysBehind > 0 ? "before" : "after"} the time shown.`;
    }
    case "recorded":
      return `${title}: a recorded map, not a new one.`;
    case "loading":
      return `Loading the ${name}…`;
    case "error":
      return `The ${name} could not be read from ${source}. Trying again shortly.`;
    case "missing":
      return `${source} has no ${name} for this time.`;
    case "before":
      return `${Name} is known from ${since} on.`;
    case "future":
      return future ?? `${Name} cannot be shown for a time that has not happened yet.`;
    case "fast":
      return `${Name} is not shown at this speed.`;
  }
}
