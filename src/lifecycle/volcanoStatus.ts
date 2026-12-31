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
/** What the Config panel says about the volcanoes. */

import { eruptionsAt } from "../core/volcanicEruptions";
import type { PreparedPointFeaturesView } from "./dynamicPointFeaturesMaterializer";
import type { ArchiveStatus } from "./productTimeArchive";
import { eruptionsOfView } from "./volcanoArchive";

export type VolcanoStatus = Readonly<{
  hint: ArchiveStatus | "recorded";
  /** How many erupt at the time shown. */
  count: number;
}>;

export function resolveVolcanoStatus(
  view: PreparedPointFeaturesView | null,
  archive: ArchiveStatus | null,
  productUtcMs: number,
): VolcanoStatus {
  const count = view ? eruptionsAt(eruptionsOfView(view), productUtcMs).length : 0;
  if (view?.origin === "fixture") return { hint: "recorded", count };
  return { hint: archive ?? "loading", count };
}

export function volcanoStatusCopy({ hint, count }: VolcanoStatus): string {
  switch (hint) {
    case "shown":
      return count === 0
        ? "NASA lists no volcano as erupting at the time shown."
        : `${count} ${count === 1 ? "volcano" : "volcanoes"} listed as erupting at the time shown, by NASA. Days and places are approximate, and the list is not complete.`;
    case "recorded":
      return "A recorded list of eruptions, not a live one.";
    case "loading":
      return "Loading eruptions…";
    case "error":
      return "NASA's list of eruptions could not be read. Trying again shortly.";
    case "before":
      return "Eruptions are listed from 1980 on.";
    case "future":
      return "Eruptions cannot be shown for a time that has not happened yet.";
    case "missing":
    case "fast":
      return "Eruptions are not known for this time.";
  }
}
