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

/** What the Config panel says about the air at cities and pins. */

import { airQualityAt } from "../core/airQuality";
import type { AirQualityView } from "./airQualityArchive";
import type { ArchiveStatus } from "./productTimeArchive";

export type AirQualityStatus = Readonly<{
  /** Of the cities. */
  hint: ArchiveStatus | "recorded";
  /** How many places are known at the time shown, pins among them. */
  count: number;
  /** Of the pins; null without any. */
  pins: ArchiveStatus | null;
}>;

export const AIR_QUALITY_STATUS_FIELDS: readonly (keyof AirQualityStatus)[] = ["hint", "count", "pins"];

export function resolveAirQualityStatus(
  views: readonly AirQualityView[],
  archive: { readonly cities: ArchiveStatus | null; readonly pins: ArchiveStatus | null },
  productUtcMs: number,
): AirQualityStatus {
  // Where one index is known, so is the other.
  const count = views.reduce((sum, view) => sum + airQualityAt(view, productUtcMs, "us").length, 0);
  const isRecorded = views.some(({ origin }) => origin === "fixture");
  return { hint: isRecorded ? "recorded" : (archive.cities ?? "loading"), count, pins: archive.pins };
}

const UNREAD = "Open-Meteo may be out of reach, or its free limit reached. Trying again shortly.";

export function airQualityStatusCopy({ hint, count, pins }: AirQualityStatus): string {
  switch (hint) {
    case "shown":
      return [
        count === 0
          ? "The air is not known for the time shown."
          : `The air at ${count} ${count === 1 ? "place" : "places"}, as computed for the time shown.`,
        ...(pins === "error" ? [`That at your pins could not be read. ${UNREAD}`] : []),
        ...(pins === "missing" ? ["It is not known at your pins for this time."] : []),
      ].join(" ");
    case "recorded":
      return "Recorded air quality, not live.";
    case "loading":
      return "Loading air quality…";
    case "error":
      return `The air quality could not be read. ${UNREAD}`;
    case "missing":
      return "The air is not known for this time.";
    case "before":
      return "Air quality is known from 2013 on in Europe, and from August 2022 on in the rest of the world.";
    case "future":
      return "Air quality is computed for about four days ahead, no further.";
    case "fast":
      return "Time runs too fast to load air quality. It is back at one hour a second or slower.";
  }
}
