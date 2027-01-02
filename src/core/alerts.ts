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

/** What there is to tell at a moment, out of what the sources know (ADR 0072). */

import type { AlertSettings } from "../config/alertSettings";
import { directionWord } from "./directionWord";
import type { EarthquakeRecord } from "./earthquakeDetails";
import { distanceKm, type LonLat } from "./greatCircle";
import type { SatelliteOrbit } from "./satellites";
import {
  GALE_KT,
  knownPath,
  roundedWindKt,
  stormAt,
  fixAt,
  stormName,
  stormSpan,
  type Storm,
  type StormFix,
} from "./tropicalStorms";
import { firstVisiblePass, flightSamples, isDarkAt } from "./visiblePass";
import { describeEruption, eruptionsAt, type VolcanicEruption } from "./volcanicEruptions";
import { worldGridIndex, type WorldGrid } from "./worldGrid";

export type AlertKind = "earthquakes" | "eruptions" | "storms" | "aurora" | "iss";

/** A place that the user cares about. */
export type AlertPlace = LonLat & { readonly id: string; readonly name: string };

export type Alert = {
  readonly kind: AlertKind;
  /** The same for as long as it is about the same thing. */
  readonly key: string;
  /** How long after it was told it may be told again; null for never. */
  readonly againAfterMs: number | null;
  readonly title: string;
  readonly details: readonly string[];
  readonly at: LonLat;
  /** When it is over; null when that is not known. */
  readonly endMs: number | null;
};

export type Earthquake = LonLat & EarthquakeRecord & { readonly id: string };

/** What is known now; a source that has brought nothing yet gives an empty list or null. */
export type AlertFacts = {
  readonly earthquakes: readonly Earthquake[];
  readonly eruptions: readonly VolcanicEruption[];
  readonly storms: readonly Storm[];
  readonly aurora: { readonly grid: WorldGrid; readonly forecastMs: number } | null;
  readonly iss: Pick<SatelliteOrbit, "satrec"> | null;
};

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Older than this, it is no news. */
const EARTHQUAKE_NEWS_MS = 3 * HOUR_MS;
/** Eruptions are listed days after they begin. */
const ERUPTION_NEWS_MS = 14 * DAY_MS;
const AURORA_AGAIN_MS = 12 * HOUR_MS;
/** One orbit is twice as long. */
const ISS_AGAIN_MS = 45 * MINUTE_MS;
const ISS_AHEAD_MS = 10 * MINUTE_MS;
/** Longer than any pass lasts, so that the end of one that starts in time is known. */
const ISS_PASS_MS = 9 * MINUTE_MS;
/** With less of it left there is no time to look. */
const ISS_LEFT_MS = MINUTE_MS;

export function alertsAt(
  facts: AlertFacts,
  settings: AlertSettings,
  places: readonly AlertPlace[],
  nowMs: number,
  clock: (utcMs: number) => string,
): Alert[] {
  const { earthquakes, eruptions, storms, aurora, iss } = settings;
  return [
    ...(earthquakes.on ? earthquakeAlerts(facts.earthquakes, settings, places, nowMs, clock) : []),
    ...(eruptions.on ? eruptionAlerts(facts.eruptions, settings, places, nowMs) : []),
    ...(storms.on ? stormAlerts(facts.storms, settings.nearKm, places, nowMs) : []),
    ...(aurora.on ? auroraAlerts(facts.aurora, aurora.fromChance, places, clock) : []),
    ...(iss.on ? issAlerts(facts.iss, places, nowMs, clock) : []),
  ];
}

function kmText(km: number): string {
  const rounded = km < 100 ? Math.round(km / 5) * 5 : Math.round(km / 10) * 10;
  return `${rounded.toLocaleString("en-US")} km`;
}

/** The line that names the nearest place within reach; null when the thing is not to be told of. */
function whereText(
  at: LonLat,
  { where, nearKm }: AlertSettings,
  places: readonly AlertPlace[],
): readonly string[] | null {
  let nearest: AlertPlace | null = null;
  let nearestKm = nearKm;
  for (const place of places) {
    const km = distanceKm(place, at);
    if (km <= nearestKm) {
      nearest = place;
      nearestKm = km;
    }
  }
  if (nearest) return [`${kmText(nearestKm)} from ${nearest.name}`];
  return where === "everywhere" ? [] : null;
}

function earthquakeAlerts(
  earthquakes: readonly Earthquake[],
  settings: AlertSettings,
  places: readonly AlertPlace[],
  nowMs: number,
  clock: (utcMs: number) => string,
): Alert[] {
  return earthquakes.flatMap((quake): Alert[] => {
    const { id, magnitude = -Infinity, eventTimeMs, depthKm, properties = {} } = quake;
    const { type, place } = properties;
    if (typeof type === "string" && type !== "earthquake") return [];
    if (magnitude < settings.earthquakes.fromMagnitude) return [];
    if (eventTimeMs === undefined || Math.abs(nowMs - eventTimeMs) > EARTHQUAKE_NEWS_MS) return [];
    const where = whereText(quake, settings, places);
    if (where === null) return [];
    const depth = depthKm === undefined ? "" : `, ${Math.max(0, Math.round(depthKm))} km down`;
    return [
      {
        kind: "earthquakes",
        key: `earthquake:${id}`,
        againAfterMs: null,
        title: `Earthquake of magnitude ${magnitude.toFixed(1)}`,
        details: [
          ...(typeof place === "string" && place.trim() !== "" ? [place.trim()] : []),
          `At ${clock(eventTimeMs)}${depth}`,
          ...where,
        ],
        at: { lonDeg: quake.lonDeg, latDeg: quake.latDeg },
        endMs: null,
      },
    ];
  });
}

function eruptionAlerts(
  eruptions: readonly VolcanicEruption[],
  settings: AlertSettings,
  places: readonly AlertPlace[],
  nowMs: number,
): Alert[] {
  return eruptionsAt(eruptions, nowMs).flatMap((eruption): Alert[] => {
    const { volcanoId, name, startMs, lonDeg, latDeg } = eruption;
    if (nowMs - startMs > ERUPTION_NEWS_MS) return [];
    const where = whereText(eruption, settings, places);
    if (where === null) return [];
    return [
      {
        kind: "eruptions",
        // A list may correct the day it began, and that is no other eruption.
        key: `eruption:${volcanoId}`,
        againAfterMs: null,
        title: `New eruption: ${name}`,
        details: [describeEruption(eruption), ...where],
        at: { lonDeg, latDeg },
        endMs: null,
      },
    ];
  });
}

function stormAlerts(
  storms: readonly Storm[],
  nearKm: number,
  places: readonly AlertPlace[],
  nowMs: number,
): Alert[] {
  return storms.flatMap((storm) => {
    const now = stormAt(storm, nowMs);
    return now === null ? [] : places.flatMap((place) => stormAlert(storm, now, place, nearKm, nowMs));
  });
}

/** Told once when its forecast first has it near the place, and once when it is there. */
function stormAlert(
  storm: Storm,
  now: StormFix,
  place: AlertPlace,
  nearKm: number,
  nowMs: number,
): Alert[] {
  const alert = (stage: "near" | "ahead", title: string, details: readonly string[]): Alert => ({
    kind: "storms",
    key: `storm:${storm.id}:${place.id}:${stage}`,
    againAfterMs: null,
    title,
    details: [...details, windText(now), "Not a warning service"],
    at: { lonDeg: now.lonDeg, latDeg: now.latDeg },
    endMs: null,
  });
  const name = stormName(storm, now);
  const nowKm = distanceKm(now, place);
  if (nowKm <= nearKm) {
    if (!isGale(now)) return [];
    return [alert("near", `${name} near ${place.name}`, [`Its middle is ${kmText(nowKm)} away`])];
  }
  const path = knownPath(storm);
  let closest: { km: number; timeMs: number } | null = null;
  for (let timeMs = nowMs + HOUR_MS; timeMs <= stormSpan(storm).toMs; timeMs += HOUR_MS) {
    const fix = fixAt(path, timeMs);
    if (fix === null || !isGale(fix)) continue;
    const km = distanceKm(fix, place);
    if (km <= (closest?.km ?? nearKm)) closest = { km, timeMs };
  }
  if (closest === null) return [];
  return [
    alert("ahead", `${name} may come near ${place.name}`, [
      `The forecast has it ${kmText(closest.km)} away ${inText(closest.timeMs - nowMs)}`,
    ]),
  ];
}

function isGale({ windKt }: StormFix): boolean {
  return roundedWindKt(windKt) >= GALE_KT;
}

function windText({ windKt }: StormFix): string {
  return `Winds of ${roundedWindKt(windKt)} knots now`;
}

function inText(ms: number): string {
  const hours = Math.round(ms / HOUR_MS);
  if (hours < 36) return hours === 1 ? "in about an hour" : `in about ${hours} hours`;
  return `in about ${Math.round(hours / 24)} days`;
}

function auroraAlerts(
  aurora: AlertFacts["aurora"],
  fromChance: number,
  places: readonly AlertPlace[],
  clock: (utcMs: number) => string,
): Alert[] {
  if (aurora === null) return [];
  const { grid, forecastMs } = aurora;
  return places.flatMap((place): Alert[] => {
    const chance = grid.values[worldGridIndex(Math.round(place.lonDeg), Math.round(place.latDeg))]!;
    if (chance < fromChance || !isDarkAt(place, forecastMs)) return [];
    return [
      {
        kind: "aurora",
        key: `aurora:${place.id}`,
        againAfterMs: AURORA_AGAIN_MS,
        title: `Aurora ${chance >= 50 ? "likely" : "possible"} over ${place.name}`,
        details: [`A chance of ${chance} % at ${clock(forecastMs)}`, "If the sky is clear and dark"],
        at: place,
        endMs: null,
      },
    ];
  });
}

function issAlerts(
  iss: AlertFacts["iss"],
  places: readonly AlertPlace[],
  nowMs: number,
  clock: (utcMs: number) => string,
): Alert[] {
  if (iss === null || places.length === 0) return [];
  const samples = flightSamples(iss, nowMs, nowMs + ISS_AHEAD_MS + ISS_PASS_MS);
  return places.flatMap((place): Alert[] => {
    const pass = firstVisiblePass(samples, place);
    if (!pass || pass.startMs > nowMs + ISS_AHEAD_MS || pass.endMs < nowMs + ISS_LEFT_MS) return [];
    return [
      {
        kind: "iss",
        key: `iss:${place.id}`,
        againAfterMs: ISS_AGAIN_MS,
        title: `The ISS comes over ${place.name}`,
        details: [
          `From ${clock(pass.startMs)} to ${clock(pass.endMs)}, up to ${Math.round(pass.highestDeg)}° high`,
          `A bright point from the ${directionWord(pass.fromDeg)} to the ${directionWord(pass.toDeg)}, if the sky is clear`,
        ],
        at: place,
        endMs: pass.endMs,
      },
    ];
  });
}
