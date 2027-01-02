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

/** What the Config panel says about lightning. */

import type { LightningView } from "./lightningArchive";
import type { ArchiveStatus } from "./productTimeArchive";

export type LightningStatus = Readonly<{
  hint: ArchiveStatus | "recorded";
  /** The newest picture of each service; null without one. */
  satelliteMs: number | null;
  networkMs: number | null;
  /** One of them could not be read. */
  partly: boolean;
}>;

export const LIGHTNING_STATUS_FIELDS: readonly (keyof LightningStatus)[] = [
  "hint",
  "satelliteMs",
  "networkMs",
  "partly",
];

export function resolveLightningStatus(
  view: LightningView | null,
  archive: ArchiveStatus | null,
): LightningStatus {
  if (view === null) {
    const hint = archive === null || archive === "shown" ? "loading" : archive;
    return { hint, satelliteMs: null, networkMs: null, partly: false };
  }
  const { satelliteMs, networkMs, partly, origin } = view;
  return { hint: origin === "fixture" ? "recorded" : "shown", satelliteMs, networkMs, partly };
}

const clock = (ms: number): string => `${new Date(ms).toISOString().slice(11, 16)} UTC`;

const SATELLITE_AREA = "Europe, Africa, the Middle East, and the Atlantic";
const NETWORK_AREA = "the Americas, the Pacific, and East Asia";

function shownCopy({ satelliteMs, networkMs, partly }: LightningStatus): string {
  const times = [
    ...(satelliteMs === null ? [] : [`${clock(satelliteMs)} over ${SATELLITE_AREA}`]),
    ...(networkMs === null ? [] : [`${clock(networkMs)} over ${NETWORK_AREA}`]),
  ];
  const lines = [`Lightning in the half hour up to ${times.join(", and up to ")}.`];
  if (satelliteMs === null || networkMs === null) {
    const unknown = satelliteMs === null ? SATELLITE_AREA : NETWORK_AREA;
    lines.push(
      partly
        ? `That over ${unknown} could not be read. Trying again shortly.`
        : networkMs === null
          ? `For ${unknown} it is kept for about six hours only, so none is shown there.`
          : `There is none for this time over ${unknown}.`,
    );
  }
  return lines.join(" ");
}

export function lightningStatusCopy(status: LightningStatus): string {
  switch (status.hint) {
    case "shown":
      return shownCopy(status);
    case "recorded":
      return "Recorded lightning, not live.";
    case "loading":
      return "Loading lightning…";
    case "error":
      return "Lightning could not be read. Trying again shortly.";
    case "missing":
      return "There is no lightning data for this time.";
    case "before":
      return "Lightning is known from May 30, 2025 on.";
    case "future":
      return "Lightning cannot be shown for a time that has not happened yet.";
    case "fast":
      return "Time runs too fast to load lightning. It is back at one hour a second or slower.";
  }
}
