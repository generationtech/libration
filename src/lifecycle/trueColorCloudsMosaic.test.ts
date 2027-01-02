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
import { describe, expect, it } from "vitest";
import type { RgbaImage } from "./precipitationImage";
import {
  CLOUD_REGIONS,
  CLOUD_REGION_IDS,
  clearWhatIsBlack,
  daylightIn,
  joinClouds,
  type CloudPictureReading,
  type CloudRegionId,
  type RegionPictures,
} from "./trueColorCloudsMosaic";

const W = 360;
const H = 180;
/** Noon at Greenwich, near an equinox: the sun is above 0° N, 2° W. */
const NOON = Date.UTC(2026, 2, 20, 12);
type Color = readonly [number, number, number];

function plain(color: Color, width = W, height = H): RgbaImage {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < rgba.length; i += 4) rgba.set([...color, 255], i);
  return { width, height, rgba };
}

const everywhere = (color: Color, reading: CloudPictureReading) => ({
  ...plain(color),
  x: 0,
  y: 0,
  reading,
});

function region(
  id: CloudRegionId,
  day: readonly [Color, CloudPictureReading] | null,
  night = day,
): RegionPictures {
  return {
    region: id,
    takenAtMs: NOON,
    day: day && everywhere(...day),
    night: night && everywhere(...night),
  };
}

const at = (rgba: Uint8Array, lon: number, lat: number) => {
  const i = ((90 - lat - 1) * W + (lon + 180)) * 4;
  return [...rgba.subarray(i, i + 4)];
};
const RED: Color = [200, 40, 40];
const BLUE: Color = [40, 40, 200];

describe("the regions of the satellites", () => {
  it("go around the world without a gap", () => {
    CLOUD_REGION_IDS.forEach((id, i) => {
      const next = CLOUD_REGIONS[CLOUD_REGION_IDS[(i + 1) % CLOUD_REGION_IDS.length]!];
      expect((CLOUD_REGIONS[id].toDeg - next.fromDeg + 360) % 360).toBe(0);
    });
  });

  it("have day, night, or both", () => {
    expect(daylightIn("meteosat", NOON)).toMatchObject({ day: true });
    expect(daylightIn("himawari", Date.UTC(2026, 2, 20, 15))).toEqual({ day: false, night: true });
    expect(daylightIn("goesWest", NOON)).toMatchObject({ night: true });
  });
});

describe("joining what the satellites saw", () => {
  it("keeps the colors of the day, and goes over from one satellite to the next", () => {
    const { day } = joinClouds(
      W,
      H,
      [region("goesEast", [RED, "geoColor"]), region("meteosat", [BLUE, "geoColor"])],
      null,
      NOON,
    );
    expect(at(day, 0, 0)).toEqual([...BLUE, 255]);
    expect(at(day, -50, 0)).toEqual([...RED, 255]);
    const [r, , b, a] = at(day, -38, 0);
    expect(a).toBe(255);
    for (const value of [r!, b!]) {
      expect(value).toBeGreaterThan(90);
      expect(value).toBeLessThan(150);
    }
  });

  it("has only clouds at night, apart from the day, and leaves out the lights of cities", () => {
    const nightOf = (color: Color) => {
      const { day, night } = joinClouds(W, H, [region("goesWest", [color, "geoColor"])], null, NOON);
      expect(at(day, -140, 0)[3]).toBe(0);
      return at(night, -140, 0);
    };
    const cloud = nightOf([180, 190, 210]);
    expect(cloud[3]).toBeGreaterThan(200);
    expect(cloud[2]).toBeGreaterThan(cloud[0]!);
    expect(nightOf([20, 30, 50])[3]).toBe(0);
    expect(nightOf([240, 180, 90])[3]).toBe(0);
  });

  it("makes the sea blue, plants green, and clouds white out of infrared", () => {
    const dayOf = (color: Color) =>
      at(joinClouds(W, H, [region("indianOcean", [color, "naturalColor"])], null, NOON).day, 60, 0);
    const [seaR, , seaB] = dayOf([8, 12, 30]);
    expect(seaB).toBeGreaterThan(seaR! + 25);
    const [plantR, plantG, plantB] = dayOf([70, 130, 45]);
    expect(plantG).toBeGreaterThan(plantR!);
    expect(plantG).toBeGreaterThan(plantB!);
    const cloud = dayOf([235, 235, 235]);
    expect(Math.min(...cloud.slice(0, 3))).toBeGreaterThan(215);
    // Ice clouds are cyan in infrared.
    const ice = dayOf([120, 230, 235]);
    expect(Math.max(...ice.slice(0, 3)) - Math.min(...ice.slice(0, 3))).toBeLessThan(40);
  });

  it("keeps only clouds of red light, as it has no colors for land", () => {
    const morning = Date.UTC(2026, 2, 20, 3);
    const dayOf = (light: number) => {
      const pictures = { ...region("himawari", [[light, light, light], "redLight"]), takenAtMs: morning };
      return at(joinClouds(W, H, [pictures], null, morning).day, 135, 0);
    };
    expect(dayOf(30)[3]).toBe(0);
    expect(dayOf(200)[3]).toBeGreaterThan(230);
  });

  it("fills the poles by day from the picture of a whole day, and nothing by night", () => {
    const { day } = joinClouds(W, H, [region("meteosat", [BLUE, "geoColor"])], plain(RED), NOON);
    expect(at(day, 0, 0)).toEqual([...BLUE, 255]);
    expect(at(day, 0, 79)).toEqual([...RED, 255]);
    // No satellite was read here, so the daily picture stands in for it.
    expect(at(day, -60, 0)).toEqual([...RED, 255]);
    expect(at(day, 179, 0)[3]).toBe(0);
  });

  it("does not take the old picture for the day where a satellite sees night", () => {
    const earlier = { ...region("meteosat", [BLUE, "geoColor"]), takenAtMs: NOON - 2 * 3_600_000 };
    const { day } = joinClouds(W, H, [earlier], plain(RED), NOON);
    for (let lon = -30; lon < 40; lon++) expect(at(day, lon, 0)[0]).toBeLessThan(60);
  });
});

describe("clearWhatIsBlack", () => {
  it("makes gaps transparent with a soft edge, also across 180°", () => {
    const picture = plain([90, 90, 90]);
    for (let y = 0; y < H; y++) {
      for (const x of [356, 357, 358, 359, 0, 1, 2, 3]) picture.rgba.fill(0, (y * W + x) * 4, (y * W + x) * 4 + 3);
    }
    clearWhatIsBlack(picture);
    const alpha = (x: number) => picture.rgba[(90 * W + x) * 4 + 3];
    expect([alpha(0), alpha(359), alpha(180)]).toEqual([0, 0, 255]);
    expect(alpha(5)).toBeGreaterThan(0);
    expect(alpha(5)).toBeLessThan(255);
  });
});
