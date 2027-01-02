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

/** A clicked place on the map: which place it is, where it is drawn, and what is said about it. */

import { type AircraftText, describeAircraft, type LiveAircraft } from "./liveAircraft";
import {
  canonicalLatitudeDegFromSceneY,
  canonicalLongitudeDegFromSceneX,
  sceneXFromLongitudeDeg,
  sceneYFromLatitudeDeg,
  type SceneCamera,
} from "./sceneCamera";
import type { CardText } from "./cardText";
import { seaOffsetHours } from "./dateLine";
import type { MapPlace } from "./earthMap";
import type { LonLat } from "./greatCircle";
import { canonicalLongitudeDeg, wrappedLongitudeDeltaDeg } from "./longitudeContinuity";
import { describeNearPlace, nearestPlace } from "./nearestPlace";
import type { SatelliteText } from "./satellites";
import { isSeaGrid, type ColorMapGrid } from "./colorMaps";
import { describeLandRisk, type LandRiskGrid } from "./landRisk";
import { describeSea, type SeaText } from "./seaInColor";
import type { SceneReferenceFrame } from "./sceneReferenceFrame";
import { subsolarPoint } from "./subsolarPoint";
import { formatWallClockInTimeZone } from "./timeFormat";
import type { StormText } from "./tropicalStorms";
import { timeZonesAt, type TimeZoneGrid } from "./timeZoneGrid";
import { formatUtcOffset, knownUtcOffsetHours } from "./timeZoneOffset";
import { describeFire, type Fire, type FireText } from "./wildfires";

export type MapPoint = {
  readonly lonDeg: number;
  readonly latDeg: number;
  /** As many decimals as the map's scale could tell apart when the place was clicked. */
  readonly decimals: number;
  /** How far off the click may be, from the scale of the map. */
  readonly withinDeg: number;
};

export type MapPointView = {
  readonly widthPx: number;
  readonly heightPx: number;
  readonly camera: SceneCamera;
  readonly frame: SceneReferenceFrame;
};

/** What a pin put at the place would be. */
export type MapPointPin = {
  readonly label: string;
  readonly lonDeg: number;
  readonly latDeg: number;
};

/** A clock there: its weekday and time, and whose time that is. */
export type MapPointClock = { readonly time: string; readonly zone: string };

export type MapPointText = {
  readonly position: string;
  /** The city there, or how far the nearest is and where from it; null while not known. */
  readonly city: string | null;
  /** The aircraft drawn there. */
  readonly aircraft: AircraftText | null;
  /** The satellite drawn there, and what is known of it. */
  readonly satellite: SatelliteText | null;
  /** The storm drawn there, or one that may form there. */
  readonly storm: StormText | null;
  /** The volcano drawn there, and what is known of it. */
  readonly volcano: CardText | null;
  /** The earthquake drawn there, and what is known of it. */
  readonly earthquake: CardText | null;
  /** The flood whose mark is drawn there, and what is known of it. */
  readonly flood: CardText | null;
  /** The fire drawn there, how strong it is, and when it was seen. */
  readonly fire: FireText | null;
  /** What the drawn layers of the sea say about the place. */
  readonly sea: SeaText | null;
  /** What the drawn layers of the weather, of daylight and tides, and of locators say about the place, a line for each. */
  readonly weather: readonly string[];
  /** What the drawn layers of fire danger and drought say about the place, a line for each. */
  readonly landRisks: readonly string[];
  readonly pin: MapPointPin;
  readonly solarTime: string;
  /** Usually one. Two where two zones claim the place and disagree; none while it is not known. */
  readonly clocks: readonly MapPointClock[];
};

/** A click means what is this near to it. */
export const CLICK_WITHIN_PX = 3;

/** A volcano drawn at a clicked place, which a pin put there is for. */
export type VolcanoThere = LonLat & { readonly name: string; readonly text: CardText };

/** The place under a point of the scene, or null beyond a pole. */
export function mapPointAtScenePoint(
  at: { readonly x: number; readonly y: number },
  { widthPx, heightPx, camera, frame }: MapPointView,
): MapPoint | null {
  const latDeg = canonicalLatitudeDegFromSceneY(at.y, heightPx, camera, frame);
  // Beyond a pole the latitude is clamped, so it no longer belongs to the point asked about.
  if (!(Math.abs(sceneYFromLatitudeDeg(latDeg, heightPx, camera, frame) - at.y) < 1)) {
    return null;
  }
  const lonDeg = canonicalLongitudeDegFromSceneX(at.x, widthPx, camera, frame);
  const degreesPerPixel = 360 / (widthPx * camera.scale);
  return {
    lonDeg: canonicalLongitudeDeg(lonDeg),
    latDeg,
    decimals: degreesPerPixel < 0.05 ? 2 : 1,
    withinDeg: degreesPerPixel * CLICK_WITHIN_PX,
  };
}

/** Where a place is in the scene, on whichever copy of the world is in view, or null outside it. */
export function scenePointOfMapPoint(
  point: MapPoint | LonLat,
  { widthPx, heightPx, camera, frame }: MapPointView,
): { x: number; y: number } | null {
  const world = widthPx * camera.scale;
  const y = sceneYFromLatitudeDeg(point.latDeg, heightPx, camera, frame);
  const x = sceneXFromLongitudeDeg(point.lonDeg, widthPx, camera, frame);
  const inView = ((x % world) + world) % world;
  return inView <= widthPx && y >= 0 && y <= heightPx ? { x: inView, y } : null;
}

export function describeMapPoint(
  point: MapPoint,
  utcMs: number,
  hour12: boolean,
  timeZones: TimeZoneGrid | null,
  places: readonly MapPlace[] = [],
  volcano: VolcanoThere | null = null,
  aircraft: LiveAircraft | null = null,
  storm: StormText | null = null,
  fire: Fire | null = null,
  earthquake: CardText | null = null,
  satellite: SatelliteText | null = null,
  /** Those drawn on the map. */
  colorMapGrids: readonly ColorMapGrid[] = [],
  flood: CardText | null = null,
  weather: readonly string[] = [],
): MapPointText {
  const angle = (deg: number, positive: string, negative: string): string => {
    const size = Math.abs(deg).toFixed(point.decimals);
    return Number(size) % 180 === 0 ? `${size}°` : `${size}° ${deg > 0 ? positive : negative}`;
  };
  const position = `${angle(point.latDeg, "N", "S")}, ${angle(point.lonDeg, "E", "W")}`;
  const near = nearestPlace(places, point, point.withinDeg);
  const there = volcano ?? (near?.isThere ? near.place : null);
  const { lonDeg, latDeg } = there ?? point;
  return {
    position,
    city: near && describeNearPlace(near, point),
    aircraft: aircraft && describeAircraft(aircraft),
    satellite,
    storm,
    volcano: volcano && volcano.text,
    earthquake,
    flood,
    fire: fire && describeFire(fire),
    weather,
    sea: describeSea(colorMapGrids.filter(isSeaGrid), point),
    landRisks: describeLandRisk(
      colorMapGrids.filter((grid): grid is LandRiskGrid => !isSeaGrid(grid)),
      point,
    ),
    pin: { label: there?.name ?? position, lonDeg, latDeg },
    solarTime: formatWallClockInTimeZone(solarClockMs(point.lonDeg, utcMs), "UTC", hour12, {
      includeSeconds: false,
    }),
    clocks: timeZones ? clocksAt(point, utcMs, hour12, timeZones) : [],
  };
}

export function isSameMapPointText(a: MapPointText | null, b: MapPointText | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function clocksAt(
  point: MapPoint,
  utcMs: number,
  hour12: boolean,
  timeZones: TimeZoneGrid,
): MapPointClock[] {
  const clock = (offsetHours: number, whose: string): MapPointClock => {
    const localMs = utcMs + offsetHours * 3_600_000;
    const time = formatWallClockInTimeZone(localMs, "UTC", hour12, { includeSeconds: false });
    return {
      time: `${weekdayFormat.format(localMs)} ${time}`,
      zone: [whose, formatUtcOffset(offsetHours)].filter(Boolean).join(", "),
    };
  };
  const zones = timeZonesAt(timeZones, point);
  if (zones.length === 0) {
    const offsetHours = seaOffsetHours(point);
    return offsetHours === null ? [] : [clock(offsetHours, "At sea")];
  }
  const namesByOffset = new Map<number, string[]>();
  for (const zone of zones) {
    const offsetHours = knownUtcOffsetHours(utcMs, zone);
    if (offsetHours !== null) {
      const names = namesByOffset.get(offsetHours) ?? [];
      namesByOffset.set(offsetHours, [...names, zonePlaceName(zone)]);
    }
  }
  return [...namesByOffset].map(([offsetHours, names]) => {
    const place = names.filter(Boolean).join(" or ");
    return clock(offsetHours, place && `${place} time`);
  });
}

const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" });

/** The place an IANA zone is named after: "Buenos Aires" of America/Argentina/Buenos_Aires. */
function zonePlaceName(zone: string): string {
  if (zone.startsWith("Etc/")) {
    return "";
  }
  const place = zone.slice(zone.lastIndexOf("/") + 1).replace(/_/g, " ");
  return place === "DumontDUrville" ? "Dumont d’Urville" : place;
}

const MS_PER_DEGREE = 86_400_000 / 360;

/** Time by the Sun: noon is when the Sun on the map is due north, due south, or overhead. */
function solarClockMs(lonDeg: number, utcMs: number): number {
  const pastNoonDeg = wrappedLongitudeDeltaDeg(subsolarPoint(utcMs).lonDeg, lonDeg);
  return (pastNoonDeg + 180) * MS_PER_DEGREE;
}
