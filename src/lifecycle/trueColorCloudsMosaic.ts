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
/**
 * Joins what the weather satellites see into one picture of the clouds.
 *
 * It is two pictures: the day side, in true colors, which lies under the shading of the night, and
 * the clouds of the night side, which lie above it so that they are not darkened away.
 * Plain arithmetic on pixels; where they come from is in `trueColorCloudsImages.ts`.
 */

import { subsolarPoint } from "../core/subsolarPoint";
import { canonicalIR01FromProviderRgb } from "./cloudIrInterpretation";
import { cloudConfidence01FromCanonicalIR } from "./cloudHighlightTransfer";
import type { RgbaImage } from "./precipitationImage";

export const CLOUD_REGION_IDS = [
  "goesWest",
  "goesEast",
  "meteosat",
  "indianOcean",
  "himawari",
] as const;
export type CloudRegionId = (typeof CLOUD_REGION_IDS)[number];

export type CloudRegion = Readonly<{
  /** The part of the world its satellite is used for, eastward; `toDeg` may be above 180. */
  fromDeg: number;
  toDeg: number;
  /** The satellite is above the equator here. */
  satelliteDeg: number;
}>;

/** Each joint is about halfway between two satellites. */
export const CLOUD_REGIONS: Readonly<Record<CloudRegionId, CloudRegion>> = {
  goesWest: { fromDeg: -177, toDeg: -106, satelliteDeg: -137 },
  goesEast: { fromDeg: -106, toDeg: -37.6, satelliteDeg: -75.2 },
  meteosat: { fromDeg: -37.6, toDeg: 47, satelliteDeg: 0 },
  indianOcean: { fromDeg: 47, toDeg: 93, satelliteDeg: 45.5 },
  himawari: { fromDeg: 93, toDeg: 183, satelliteDeg: 140.7 },
};

/** Two neighbors go over into each other this far to both sides of their joint. */
export const JOINT_HALF_DEG = 5;
/** No satellite above the equator sees well beyond this. */
export const SEEN_LATITUDE_DEG = 75;

/** What the colors of a picture mean. */
export type CloudPictureReading =
  /** True colors by day; by night clouds in gray and blue, and lights in orange. */
  | "geoColor"
  | "trueColor"
  /** Plants in green and ice in cyan: infrared, red, and green shown as red, green, and blue. */
  | "naturalColor"
  /** One gray for red light, as bright as it arrives. */
  | "redLight"
  /** Cold and so high clouds, in the colors of NASA. */
  | "coldGibs"
  /** The same in gray. */
  | "coldGray";

/** Pixels of the world picture from column `x` and row `y` on; columns go on across 180°. */
export type PlacedPicture = RgbaImage & Readonly<{ x: number; y: number; reading: CloudPictureReading }>;

export type RegionPictures = Readonly<{
  region: CloudRegionId;
  takenAtMs: number;
  day: PlacedPicture | null;
  night: PlacedPicture | null;
}>;

export type CloudsMosaic = Readonly<{ day: Uint8Array; night: Uint8Array }>;

/** How high the sun stands where a picture starts to count as day, and where it fully does. */
const DAY_FROM_TO_DEG: Readonly<Record<CloudPictureReading, readonly [number, number]>> = {
  geoColor: [0, 10],
  trueColor: [2, 12],
  naturalColor: [3, 13],
  redLight: [4, 14],
  coldGibs: [2, 12],
  coldGray: [3, 13],
};
const DAILY_DAY_FROM_TO_DEG = [0, 10] as const;

const RAD = Math.PI / 180;
/** From the middle of the Earth to the satellites, in Earth radii. */
const SATELLITE_DISTANCE = 6.6107;
/** How slanted the view may be: the angle from straight up at which the satellite is seen. */
const SLANT_FROM_TO_DEG = [74, 82] as const;

/** How far apart a place and the one below the satellite are, as a cosine, for such a slant. */
function cosOfReach(slantDeg: number): number {
  return Math.cos(slantDeg * RAD - Math.asin(Math.sin(slantDeg * RAD) / SATELLITE_DISTANCE));
}
const SEEN_FROM_COS = cosOfReach(SLANT_FROM_TO_DEG[1]);
const SEEN_TO_COS = cosOfReach(SLANT_FROM_TO_DEG[0]);

function smooth(from: number, to: number, x: number): number {
  const t = x <= from ? 0 : x >= to ? 1 : (x - from) / (to - from);
  return t * t * (3 - 2 * t);
}

const byte = (value: number): number => (value <= 0 ? 0 : value >= 255 ? 255 : value);

/** Red, green, blue, and how much there is of it, all written by a reader. */
type Seen = { r: number; g: number; b: number; much: number };
type Reader = (rgba: Uint8Array, i: number, out: Seen, sinSun: number) => void;

const asItIs: Reader = (rgba, i, out) => {
  out.r = rgba[i]!;
  out.g = rgba[i + 1]!;
  out.b = rgba[i + 2]!;
  out.much = 1;
};

/** Numbers found by comparing with the true colors of its neighbor, at one time where both look. */
const fromNaturalColor: Reader = (rgba, i, out) => {
  const light = rgba[i + 2]!;
  const red = rgba[i]! - light;
  const green = Math.max(0, rgba[i + 1]! - light);
  // On land warmth is the brown of the ground, but on a bright cloud only the light of the morning.
  const warm = Math.max(0, red) * (1 - smooth(110, 190, light));
  const cold = Math.max(0, -red);
  // The sea is nearly black in all three, and was left gray by them.
  const sea = 1 - smooth(20, 70, rgba[i + 1]!);
  out.r = byte(1.15 * light + 0.09 * warm - 0.21 * cold - 0.04 * green - 18.3 - 14 * sea);
  out.g = byte(1.05 * light - 0.58 * warm - 0.13 * cold + 0.32 * green - 4.7 - 6 * sea);
  out.b = byte(1.02 * light - 1.29 * warm - 0.06 * cold + 0.2 * green - 4 + 24 * sea);
  out.much = 1;
};

/** Gray alone cannot give back the colors of the land, so only what is bright is kept, as cloud. */
const fromRedLight: Reader = (rgba, i, out, sinSun) => {
  const reflected = Math.sqrt(Math.min(1, rgba[i]! / 255 / Math.max(0.15, sinSun)));
  const white = 150 + 105 * smooth(0.4, 0.95, reflected);
  out.r = white;
  out.g = white;
  out.b = white;
  out.much = smooth(0.42, 0.75, reflected);
};

const DAY_READERS: Readonly<Record<CloudPictureReading, Reader | null>> = {
  geoColor: asItIs,
  trueColor: asItIs,
  naturalColor: fromNaturalColor,
  redLight: fromRedLight,
  coldGibs: null,
  coldGray: null,
};

/** Moonlit gray: bright enough to see on the dark side, and plainly not day. */
function nightCloud(much: number, out: Seen): void {
  out.r = 118 + 62 * much;
  out.g = 128 + 62 * much;
  out.b = 146 + 58 * much;
  out.much = 0.9 * much;
}

const coldClouds =
  (kind: "gibsBand13ColorMap" | "meteosatIr108Gray"): Reader =>
  (rgba, i, out) => {
    const cold = canonicalIR01FromProviderRgb(kind, rgba[i]!, rgba[i + 1]!, rgba[i + 2]!);
    nightCloud(rgba[i + 3] === 0 ? 0 : cloudConfidence01FromCanonicalIR(cold), out);
  };

const NIGHT_READERS: Readonly<Record<CloudPictureReading, Reader | null>> = {
  geoColor(rgba, i, out) {
    // The map has city lights of its own.
    const light = smooth(15, 40, rgba[i]! - rgba[i + 2]!);
    nightCloud(smooth(50, 190, rgba[i + 1]!) * (1 - light), out);
  },
  trueColor: null,
  naturalColor: null,
  redLight: null,
  coldGibs: coldClouds("gibsBand13ColorMap"),
  coldGray: coldClouds("meteosatIr108Gray"),
};

/** The share of a region in each column, which adds up to 1 over all regions. */
function shareByColumn({ fromDeg, toDeg }: CloudRegion, width: number): Float32Array {
  const middle = (fromDeg + toDeg) / 2;
  return Float32Array.from({ length: width }, (_, x) => {
    const lonDeg = ((x + 0.5) / width) * 360 - 180;
    const near = lonDeg + 360 * Math.round((middle - lonDeg) / 360);
    return (
      smooth(fromDeg - JOINT_HALF_DEG, fromDeg + JOINT_HALF_DEG, near) *
      (1 - smooth(toDeg - JOINT_HALF_DEG, toDeg + JOINT_HALF_DEG, near))
    );
  });
}

const cosToMeridian = (lonDeg: number, width: number): Float32Array =>
  Float32Array.from({ length: width }, (_, x) =>
    Math.cos((((x + 0.5) / width) * 360 - 180 - lonDeg) * RAD),
  );

/** The sine of how high the sun stands. */
function sunOver(utcMs: number, width: number) {
  const { latDeg, lonDeg } = subsolarPoint(utcMs);
  return {
    sinDec: Math.sin(latDeg * RAD),
    cosDec: Math.cos(latDeg * RAD),
    toNoon: cosToMeridian(lonDeg, width),
  };
}

/** Whether a region has any day and any night in it, so that only what is needed is fetched. */
export function daylightIn(id: CloudRegionId, utcMs: number): Readonly<{ day: boolean; night: boolean }> {
  const { fromDeg, toDeg } = CLOUD_REGIONS[id];
  const { latDeg, lonDeg } = subsolarPoint(utcMs);
  let day = false;
  let night = false;
  for (let lat = -SEEN_LATITUDE_DEG; lat <= SEEN_LATITUDE_DEG; lat += 5) {
    for (let lon = fromDeg - JOINT_HALF_DEG; lon <= toDeg + JOINT_HALF_DEG + 4; lon += 5) {
      const sinSun =
        Math.sin(lat * RAD) * Math.sin(latDeg * RAD) +
        Math.cos(lat * RAD) * Math.cos(latDeg * RAD) * Math.cos((lon - lonDeg) * RAD);
      if (sinSun > 0) day = true;
      if (sinSun < Math.sin(14 * RAD)) night = true;
    }
  }
  return { day, night };
}

/**
 * Black is where a picture of the day has nothing: the night of the pole, and gaps between two
 * passes of a satellite. Makes that transparent, with an edge a few pixels wide.
 */
export function clearWhatIsBlack({ width, height, rgba }: RgbaImage): void {
  const reach = 2;
  const span = 2 * reach + 1;
  const known = new Uint8Array(width * height);
  for (let p = 0; p < known.length; p++) {
    const i = p * 4;
    known[p] = Math.max(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!) > 6 ? 1 : 0;
  }
  const across = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let x = -reach; x <= reach; x++) sum += known[row + ((x + width) % width)]!;
    for (let x = 0; x < width; x++) {
      across[row + x] = sum;
      sum += known[row + ((x + reach + 1) % width)]! - known[row + ((x - reach + width) % width)]!;
    }
  }
  const rowAt = (y: number): number => Math.min(height - 1, Math.max(0, y)) * width;
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let y = -reach; y <= reach; y++) sum += across[rowAt(y) + x]!;
    for (let y = 0; y < height; y++) {
      rgba[(y * width + x) * 4 + 3] = Math.round(255 * smooth(0.55, 1, sum / (span * span)));
      sum += across[rowAt(y + reach + 1) + x]! - across[rowAt(y - reach) + x]!;
    }
  }
}

/**
 * `daily` is a picture of the whole world from low satellites, half a day old or more. It fills the
 * day side where none of the others looks.
 */
export function joinClouds(
  width: number,
  height: number,
  regions: readonly RegionPictures[],
  daily: RgbaImage | null,
  atMs: number,
): CloudsMosaic {
  const day = new Uint8Array(width * height * 4);
  const night = new Uint8Array(width * height * 4);
  const parts = regions.map((pictures) => {
    const region = CLOUD_REGIONS[pictures.region];
    const reading = (pictures.day ?? pictures.night)?.reading ?? "geoColor";
    const [from, to] = DAY_FROM_TO_DEG[reading];
    return {
      share: shareByColumn(region, width),
      toSatellite: cosToMeridian(region.satelliteDeg, width),
      sun: sunOver(pictures.takenAtMs, width),
      dayFrom: Math.sin(from * RAD),
      dayTo: Math.sin(to * RAD),
      day: pictures.day,
      night: pictures.night,
      readDay: pictures.day && DAY_READERS[pictures.day.reading],
      readNight: pictures.night && NIGHT_READERS[pictures.night.reading],
    };
  });
  const sun = sunOver(atMs, width);
  const dailyFrom = Math.sin(DAILY_DAY_FROM_TO_DEG[0] * RAD);
  const dailyTo = Math.sin(DAILY_DAY_FROM_TO_DEG[1] * RAD);

  const seen: Seen = { r: 0, g: 0, b: 0, much: 0 };
  const bright = new Float32Array(width * 4);
  const dark = new Float32Array(width * 4);
  /** How much of a pixel the satellites look after, whether or not there is a cloud. */
  const covered = new Float32Array(width);

  const add = (into: Float32Array, x: number, much: number): void => {
    into[x * 4]! += seen.r * much;
    into[x * 4 + 1]! += seen.g * much;
    into[x * 4 + 2]! += seen.b * much;
    into[x * 4 + 3]! += much;
  };
  const write = (from: Float32Array, to: Uint8Array, row: number): void => {
    for (let i = 0; i < from.length; i += 4) {
      const much = from[i + 3]!;
      if (much < 0.002) continue;
      to[row + i] = from[i]! / much + 0.5;
      to[row + i + 1] = from[i + 1]! / much + 0.5;
      to[row + i + 2] = from[i + 2]! / much + 0.5;
      to[row + i + 3] = Math.min(1, much) * 255 + 0.5;
    }
  };

  for (let y = 0; y < height; y++) {
    const latRad = (90 - ((y + 0.5) / height) * 180) * RAD;
    const sinLat = Math.sin(latRad);
    const cosLat = Math.cos(latRad);
    bright.fill(0);
    dark.fill(0);
    covered.fill(0);
    for (const part of parts) {
      for (let x = 0; x < width; x++) {
        const share = part.share[x]!;
        if (share === 0) continue;
        const weight = share * smooth(SEEN_FROM_COS, SEEN_TO_COS, cosLat * part.toSatellite[x]!);
        if (weight === 0) continue;
        const sinSun = sinLat * part.sun.sinDec + cosLat * part.sun.cosDec * part.sun.toNoon[x]!;
        const isDay = smooth(part.dayFrom, part.dayTo, sinSun);
        if (isDay === 0 || part.day) covered[x]! += weight;
        if (isDay > 0 && part.day && part.readDay) {
          const i = pixelOf(part.day, x, y, width);
          if (i >= 0) {
            part.readDay(part.day.rgba, i, seen, sinSun);
            add(bright, x, weight * isDay * seen.much);
          }
        }
        if (isDay < 1 && part.night && part.readNight) {
          const i = pixelOf(part.night, x, y, width);
          if (i >= 0) {
            part.readNight(part.night.rgba, i, seen, sinSun);
            add(dark, x, weight * (1 - isDay) * seen.much);
          }
        }
      }
    }
    if (daily !== null) {
      for (let x = 0; x < width; x++) {
        const rest = 1 - covered[x]!;
        if (rest < 0.002) continue;
        const sinSun = sinLat * sun.sinDec + cosLat * sun.cosDec * sun.toNoon[x]!;
        const isDay = smooth(dailyFrom, dailyTo, sinSun);
        const i = (y * width + x) * 4;
        const known = daily.rgba[i + 3]! / 255;
        if (isDay === 0 || known === 0) continue;
        asItIs(daily.rgba, i, seen, sinSun);
        add(bright, x, rest * isDay * known);
      }
    }
    write(bright, day, y * width * 4);
    write(dark, night, y * width * 4);
  }
  return { day, night };
}

/** Where a pixel of the world picture is in a part of it, or −1. */
function pixelOf({ x, y, width, height }: PlacedPicture, column: number, row: number, world: number): number {
  const dx = (((column - x) % world) + world) % world;
  const dy = row - y;
  return dx < width && dy >= 0 && dy < height ? (dy * width + dx) * 4 : -1;
}
