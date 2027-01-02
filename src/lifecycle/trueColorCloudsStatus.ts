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
/** What the Config panel says about the clouds in true colors. */

import type { PreparedEquirectRasterView } from "./dynamicEquirectMaterializer";
import type { ArchiveStatus } from "./productTimeArchive";

export type TrueColorCloudsStatus = Readonly<{
  hint: ArchiveStatus | "recorded";
  /** The first and the last picture of the satellites that see the clouds move; null without one. */
  fromMs: number | null;
  toMs: number | null;
  /** The day of the picture of the whole world; null without one. */
  dayMs: number | null;
  /** Whole hours from the last picture to the time shown. */
  hoursBehind: number;
  /** Some areas could not be read. */
  partly: boolean;
}>;

export const TRUE_COLOR_CLOUDS_STATUS_FIELDS: readonly (keyof TrueColorCloudsStatus)[] = [
  "hint",
  "fromMs",
  "toMs",
  "dayMs",
  "hoursBehind",
  "partly",
];

/** Pictures come up to an hour late. Farther off, they are not of this time. */
const BEHIND_HOURS = 2;

export function resolveTrueColorCloudsStatus(
  view: PreparedEquirectRasterView | null,
  archive: ArchiveStatus | null,
  productUtcMs: number,
): TrueColorCloudsStatus {
  if (view === null) {
    const hint = archive === null || archive === "shown" ? "loading" : archive;
    return { hint, fromMs: null, toMs: null, dayMs: null, hoursBehind: 0, partly: false };
  }
  const seen = view.trueColorClouds;
  const times = (seen?.regions ?? []).map(({ takenAtMs }) => takenAtMs);
  const toMs = times.length === 0 ? null : Math.max(...times);
  return {
    hint: view.origin === "fixture" ? "recorded" : "shown",
    fromMs: toMs === null ? null : Math.min(...times),
    toMs,
    dayMs: seen?.dailyDayMs ?? null,
    hoursBehind: toMs === null ? 0 : Math.floor((productUtcMs - toMs) / 3_600_000),
    partly: seen?.partly ?? false,
  };
}

const DATE = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const clock = (ms: number): string => new Date(ms).toISOString().slice(11, 16);

function shownCopy({ fromMs, toMs, dayMs, hoursBehind, partly }: TrueColorCloudsStatus): string {
  const day = dayMs === null ? null : DATE.format(dayMs);
  const lines: string[] = [];
  if (fromMs === null || toMs === null) {
    lines.push(`Clouds as satellites saw them by daylight on ${day ?? "that day"}.`);
  } else {
    const span = clock(fromMs) === clock(toMs) ? `at ${clock(toMs)}` : `from ${clock(fromMs)} to ${clock(toMs)}`;
    lines.push(
      hoursBehind < BEHIND_HOURS
        ? `Clouds ${span} UTC.`
        : `Clouds ${span} UTC, ${hoursBehind} hours before the time shown.`,
    );
    if (day !== null) lines.push(`Near the poles, those of ${day}.`);
  }
  if (partly) lines.push("Some areas could not be read.");
  return lines.join(" ");
}

export function trueColorCloudsStatusCopy(status: TrueColorCloudsStatus): string {
  switch (status.hint) {
    case "shown":
      return shownCopy(status);
    case "recorded":
      return "Recorded pictures of clouds, not live ones.";
    case "loading":
      return "Loading clouds in true colors…";
    case "error":
      return "The clouds in true colors could not be read. Trying again shortly.";
    case "missing":
      return "There are no clouds in true colors for this time.";
    case "before":
      return "Clouds in true colors are known from February 24, 2000 on.";
    case "future":
      return "Clouds in true colors cannot be shown for a time that has not happened yet.";
    case "fast":
      return "Clouds in true colors are not shown at this speed.";
  }
}
