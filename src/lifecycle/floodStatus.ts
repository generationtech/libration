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

/** What the Config panel says about the floods. */

import { floodsAt } from "../core/floods";
import type { PreparedPointFeaturesView } from "./dynamicPointFeaturesMaterializer";
import { floodsOfView } from "./floodArchive";
import type { ArchiveStatus } from "./productTimeArchive";

export type FloodStatus = Readonly<{
  hint: ArchiveStatus | "recorded";
  /** How many go on at the time shown. */
  count: number;
}>;

export function resolveFloodStatus(
  view: PreparedPointFeaturesView | null,
  archive: ArchiveStatus | null,
  productUtcMs: number,
): FloodStatus {
  const count = view ? floodsAt(floodsOfView(view), productUtcMs).length : 0;
  if (view?.origin === "fixture") return { hint: "recorded", count };
  return { hint: archive ?? "loading", count };
}

export function floodStatusCopy({ hint, count }: FloodStatus): string {
  switch (hint) {
    case "shown":
      return count === 0
        ? "GDACS lists no flood at the time shown."
        : `${count} ${count === 1 ? "flood" : "floods"} listed at the time shown, by GDACS. Days and places are approximate, and the list is not complete. Not a warning service.`;
    case "recorded":
      return "A recorded list of floods, not a live one.";
    case "loading":
      return "Loading floods…";
    case "error":
      return "The list of floods from GDACS could not be read. Trying again shortly.";
    case "before":
      return "Floods are listed from 1985 on.";
    case "future":
      return "Floods cannot be shown for a time that has not happened yet.";
    case "missing":
      return "Floods are not known for this time.";
    case "fast":
      return "Time runs too fast to load floods. They are back at 1 day a second or slower.";
  }
}
