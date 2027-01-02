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

/** What the Config panel says about the sea in color. */

import type { SeaKind } from "../core/seaInColor";
import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import type { ArchiveStatus } from "./productTimeArchive";

export type SeaStatus = Readonly<{
  hint: ArchiveStatus | "recorded";
  /** The day shown; null when nothing is. */
  dayMs: number | null;
  /** Whole days from that one to the one of the time shown. Negative at high speed. */
  daysBehind: number;
}>;

/** Null where the layer is off. */
export type SeaStatuses = Readonly<Record<SeaKind, SeaStatus | null>>;

export const NO_SEA_STATUSES: SeaStatuses = {
  seaTemperature: null,
  seaTemperatureAnomaly: null,
  seaIce: null,
};

const DAY_MS = 24 * 3_600_000;

export function resolveSeaStatus(
  view: PreparedEquirectRasterView | null,
  archive: ArchiveStatus | null,
  productUtcMs: number,
): SeaStatus {
  if (view === null) {
    const hint = archive === null || archive === "shown" ? "loading" : archive;
    return { hint, dayMs: null, daysBehind: 0 };
  }
  return {
    hint: view.origin === "fixture" ? "recorded" : "shown",
    dayMs: view.validTimeMs,
    daysBehind: Math.floor(productUtcMs / DAY_MS) - Math.floor(view.validTimeMs / DAY_MS),
  };
}

const WORDS: Readonly<Record<SeaKind, Readonly<{ title: string; name: string; since: string }>>> = {
  seaTemperature: { title: "Sea temperature", name: "sea temperature", since: "September 1981" },
  seaTemperatureAnomaly: {
    title: "Warmer or colder sea",
    name: "map of warmer and colder sea",
    since: "September 2002",
  },
  seaIce: { title: "Sea ice", name: "sea ice", since: "September 2002" },
};

const dayFormat = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function seaStatusCopy(kind: SeaKind, status: SeaStatus): string {
  const { hint, dayMs, daysBehind } = status;
  const { title, name, since } = WORDS[kind];
  const Name = `${name[0]!.toUpperCase()}${name.slice(1)}`;
  switch (hint) {
    case "shown": {
      const of = `${Name} of ${dayFormat.format(dayMs ?? 0)}`;
      if (daysBehind === 0) return `${of}.`;
      const days = Math.abs(daysBehind);
      return `${of}, ${days} ${days === 1 ? "day" : "days"} ${daysBehind > 0 ? "before" : "after"} the time shown.`;
    }
    case "recorded":
      return `${title}: a recorded map, not a new one.`;
    case "loading":
      return `Loading the ${name}…`;
    case "error":
      return `NASA’s ${name} could not be read. Trying again shortly.`;
    case "missing":
      return `NASA has no ${name} for this time.`;
    case "before":
      return `${Name} is known from ${since} on.`;
    case "future":
      return `${Name} cannot be shown for a time that has not happened yet.`;
    case "fast":
      return `${Name} is not shown at this speed.`;
  }
}
