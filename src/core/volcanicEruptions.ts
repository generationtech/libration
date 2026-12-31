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
/** Eruptions of volcanoes, and which of them go on at a time. */

import { distanceKm, type LonLat } from "./greatCircle";

export type VolcanicEruption = LonLat & {
  /** Of the volcano, not of the eruption. */
  readonly volcanoId: string;
  readonly name: string;
  readonly startMs: number;
  /** When it is over; null while it goes on. */
  readonly endMs: number | null;
};

const KM_PER_LATITUDE_DEG = 111;

/**
 * The eruptions that go on at the instant, one for each volcano, the latest to start first. A list can hold
 * two that overlap at one volcano, of which the one that started first is taken.
 */
export function eruptionsAt(
  eruptions: readonly VolcanicEruption[],
  utcMs: number,
): VolcanicEruption[] {
  const byVolcano = new Map<string, VolcanicEruption>();
  for (const eruption of eruptions) {
    const { volcanoId, startMs, endMs } = eruption;
    const known = byVolcano.get(volcanoId);
    if (
      startMs <= utcMs &&
      (endMs === null || utcMs < endMs) &&
      (known === undefined || startMs < known.startMs)
    ) {
      byVolcano.set(volcanoId, eruption);
    }
  }
  return [...byVolcano.values()].sort(
    (a, b) => b.startMs - a.startMs || (a.volcanoId < b.volcanoId ? -1 : 1),
  );
}

/** The nearest of the eruptions within so many degrees of latitude, or null. */
export function eruptionNear(
  eruptions: readonly VolcanicEruption[],
  at: LonLat,
  withinDeg: number,
): VolcanicEruption | null {
  let nearest: VolcanicEruption | null = null;
  let nearestKm = withinDeg * KM_PER_LATITUDE_DEG;
  for (const eruption of eruptions) {
    const km = distanceKm(at, eruption);
    if (km <= nearestKm) {
      nearest = eruption;
      nearestKm = km;
    }
  }
  return nearest;
}

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "Etna, listed as erupting since 25 Oct 2026". The day is when it was listed, not always when it began. */
export function describeEruption({ name, startMs }: VolcanicEruption): string {
  return `${name}, listed as erupting since ${DATE.format(startMs)}`;
}
