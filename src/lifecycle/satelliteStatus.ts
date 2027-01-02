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

import { isOrbitGood } from "../core/satellites";
import type { ArchiveStatus } from "./productTimeArchive";
import type { SatelliteOrbits } from "./satelliteArchive";

/** `away` from now, all or only the low ones are not known; with `none`, no group is chosen. */
export type SatelliteStatus = Readonly<{
  hint: Exclude<ArchiveStatus, "before" | "future"> | "recorded" | "none" | "away" | "lowAway";
}>;

/** `views` has one place for each group that is shown, and `archive` is the first status that matters. */
export function resolveSatelliteStatus(
  views: readonly (SatelliteOrbits | null)[],
  archive: ArchiveStatus | null,
  productUtcMs: number,
): SatelliteStatus {
  if (views.length === 0) return { hint: "none" };
  if (views.some((view) => view?.origin === "fixture")) return { hint: "recorded" };
  const hint = archive ?? "loading";
  if (hint === "before" || hint === "future") return { hint: "away" };
  if (hint !== "shown") return { hint };
  // A few in a large group are always out of date, so it is the group as a whole that counts.
  const known = views.filter(
    (view) =>
      view !== null &&
      view.orbits.filter((orbit) => isOrbitGood(orbit, productUtcMs)).length * 2 >=
        view.orbits.length,
  ).length;
  return { hint: known === views.length ? "shown" : known === 0 ? "away" : "lowAway" };
}

export function satelliteStatusCopy({ hint }: SatelliteStatus): string {
  switch (hint) {
    case "shown":
      return "Worked out from orbits that CelesTrak publishes several times a day. Click a satellite for its height, and where it can be seen from.";
    case "recorded":
      return "Recorded orbits, not live ones.";
    case "none":
      return "No satellites are chosen. Choose some under Space objects.";
    case "loading":
      return "Loading orbits…";
    case "error":
      return "Some orbits could not be read from CelesTrak. It may take two hours until they are asked for again.";
    case "away":
      return "Satellites are shown only for a few days before and after now. The orbits that CelesTrak has are no good further away.";
    case "lowAway":
      return "Only satellites that fly high are shown: the orbits of low ones are known for no more than 3 days around now.";
    case "missing":
      return "CelesTrak has no orbits for these satellites.";
    case "fast":
      return "Time runs too fast to show satellites.";
  }
}
