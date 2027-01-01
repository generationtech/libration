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
import type { MapLine } from "../core/mapLine";
import type { StormPlume } from "../core/stormPlume";
import type { FormingStorm } from "../core/stormRuns";
import type { Storm, StormFix } from "../core/tropicalStorms";
import type { TropicalStormsPresentation } from "../core/tropicalStormsPresentation";
import type { DrawnPinNames } from "./cityLabelsPayload";
import type { OverlayReadabilityHints } from "./overlayReadabilityHints";

export const TROPICAL_STORMS_KIND = "tropicalStorms" as const;

/** A storm at the time shown. Its paths are smooth curves, and empty when they are not to be shown. */
export type DrawnStorm = {
  readonly storm: Storm;
  readonly at: StormFix;
  /** The way it came. */
  readonly past: readonly StormFix[];
  readonly forecast: readonly StormFix[];
  /** Where the forecast has it after each full day. */
  readonly days: readonly StormFix[];
  /** Where it went, when that is known already. */
  readonly outcome: readonly StormFix[];
};

/** The paths of the runs, in sheets to lay over each other, so that they show stronger where they agree. */
export type StormRunSheets = readonly (readonly MapLine[])[];

export interface TropicalStormsPayload {
  kind: typeof TROPICAL_STORMS_KIND;
  storms: readonly DrawnStorm[];
  forming: readonly FormingStorm[];
  runs: StormRunSheets;
  plume: StormPlume | null;
  /** How far the storms have turned, in radians. */
  turn: number;
  pinNames: DrawnPinNames;
  credit: string;
  /** Credits of other layers above this one. */
  creditRow: number;
  presentation: TropicalStormsPresentation;
  readability?: OverlayReadabilityHints;
}

export function isTropicalStormsPayload(data: unknown): data is TropicalStormsPayload {
  return (
    data !== null &&
    typeof data === "object" &&
    (data as { kind?: unknown }).kind === TROPICAL_STORMS_KIND
  );
}
