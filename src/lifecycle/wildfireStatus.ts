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

import { wasFireSeen } from "../core/wildfires";
import type { ArchiveStatus } from "./productTimeArchive";
import type { WildfiresView } from "./wildfireArchive";

export type WildfireStatus = Readonly<{ hint: ArchiveStatus | "recorded" }>;

export function resolveWildfireStatus(
  view: WildfiresView | null,
  archive: ArchiveStatus | null,
  productUtcMs: number,
): WildfireStatus {
  if (view?.origin === "fixture") return { hint: "recorded" };
  const hint = archive ?? "loading";
  // The world always burns somewhere, so none at all means that the satellites' data has not come.
  const isEmpty = hint === "shown" && view !== null && !wasFireSeen(view.days, productUtcMs);
  return { hint: isEmpty ? "missing" : hint };
}

export function wildfireStatusCopy({ hint }: WildfireStatus): string {
  switch (hint) {
    case "shown":
      return "Fires that NASA’s satellites saw in the 24 hours before the time shown; the newest are some hours old. They see heat, not its cause: burning on farms, planned fires, and some gas flares and volcanoes count too. Not for safety decisions.";
    case "recorded":
      return "Recorded fires, not live ones.";
    case "loading":
      return "Loading fires…";
    case "error":
      return "NASA’s fire data could not be read. Trying again shortly.";
    case "before":
      return "Fires are known from July 2002 on.";
    case "future":
      return "Fires cannot be shown for a time that has not happened yet.";
    case "missing":
      return "NASA has no fire data for this time.";
    case "fast":
      return "Time runs too fast to load fires. They are back at 6 hours a second or slower.";
  }
}
