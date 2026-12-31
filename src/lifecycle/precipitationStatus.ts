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

/** What the Config panel says about rain and snow. */

import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import type { ArchiveStatus } from "./productTimeArchive";

export type PrecipitationStatus = Readonly<{
  hint: ArchiveStatus | "recorded";
  /** The start of the half hour shown; null when nothing is. */
  imageTimeMs: number | null;
  /** Whole hours from the image to the time shown. */
  hoursBehind: number;
  /** False while a later image is on its way. */
  newest: boolean;
}>;

/** At high speed one image stands for three hours. Farther off, the image is not of this time. */
const BEHIND_HOURS = 3;

export function resolvePrecipitationStatus(
  view: PreparedEquirectRasterView | null,
  archive: ArchiveStatus | null,
  productUtcMs: number,
): PrecipitationStatus {
  if (view === null) {
    const hint = archive === null || archive === "shown" ? "loading" : archive;
    return { hint, imageTimeMs: null, hoursBehind: 0, newest: false };
  }
  return {
    hint: view.origin === "fixture" ? "recorded" : "shown",
    imageTimeMs: view.validTimeMs,
    hoursBehind: Math.floor((productUtcMs - view.validTimeMs) / 3_600_000),
    newest: archive === "shown",
  };
}

export function precipitationStatusCopy(status: PrecipitationStatus): string {
  const { hint, imageTimeMs, hoursBehind, newest } = status;
  switch (hint) {
    case "shown": {
      const at = `Rain and snow at ${new Date(imageTimeMs ?? 0).toISOString().slice(11, 16)} UTC`;
      if (hoursBehind < BEHIND_HOURS) return `${at}.`;
      const behind = `${at}, ${hoursBehind} hours before the time shown.`;
      return newest ? `${behind} NASA has none closer yet.` : behind;
    }
    case "recorded":
      return "A recorded image of rain and snow, not a live one.";
    case "loading":
      return "Loading rain and snow…";
    case "error":
      return "NASA's rain and snow could not be read. Trying again shortly.";
    case "missing":
      return "NASA has no rain and snow for this time.";
    case "before":
      return "Rain and snow are known from 1998 on.";
    case "future":
      return "Rain and snow cannot be shown for a time that has not happened yet.";
    case "fast":
      return "Rain and snow are not shown at this speed.";
  }
}
