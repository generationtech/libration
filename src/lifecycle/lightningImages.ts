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
 * Reads lightning from the pictures of two services, in a worker (`lightning.worker.ts`) where there is one.
 *
 * A satellite over Africa sees the flashes themselves, every five minutes. A network of receivers on the
 * ground hears them over the Americas, the Pacific, and East Asia, every fifteen. Both give pictures with a
 * color for how much there was, which is turned back into places here.
 */

import {
  FINEST_LIGHTNING_CELL_DEG,
  LIGHTNING_SHOWN_MINUTES,
  type LightningPicture,
} from "../core/lightning";
import { browserImageCodec, type ImageCodec } from "./imageCodec";
import { fetchLiveHttpBytes } from "./liveHttpAcquisition";
import type { LiveHttpFetchFn } from "./liveHttpAcquisitionTypes";
import type { RgbaImage } from "./precipitationImage";
import { EUMETSAT } from "./trueColorCloudsSources";
import { newestWmsTimeIn, wmsCapabilitiesUrl, wmsPictureUrl, wmsTimesIn, type Box } from "./wms";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const TIMEOUT_MS = 30_000;

/** The first picture of the satellite. */
export const FIRST_LIGHTNING_MS = Date.UTC(2025, 4, 30, 15);
/** Pictures that are farther behind the time asked for are of other storms. */
const FARTHEST_BEHIND_MS = HOUR_MS;
/** Of both services. A storm is some pixels wide. */
const PX_PER_DEG = 10;
/** Lists change every five minutes at most. */
const LIST_KEPT_MS = MINUTE_MS;
const KEPT_PICTURES = 60;
/** With these, a service says in words that it has no picture. */
const WORDS = ["text/xml", "application/xml", "application/vnd.ogc.se_xml"];

/** How much lightning a color stands for, from 0 to 1. */
type StrengthOf = (r: number, g: number, b: number) => number;

/** From pale yellow to dark red, with every shade between: the less green, the more flashes. */
const satelliteStrength: StrengthOf = (_r, g) => Math.min(1, Math.max(0, (249 - g) / 248));

/** The twelve colors of the network, from the least to the most strokes. */
const NETWORK_COLORS = [
  0xffffcc, 0xffec78, 0xffff00, 0xffd600, 0xffa400, 0xff7800, 0xff4500, 0xff0000, 0xbc0025, 0xcc0066,
  0xff00ff, 0x800080,
];
const networkStrength: StrengthOf = (r, g, b) => {
  let best = 0;
  let least = Infinity;
  for (const [i, color] of NETWORK_COLORS.entries()) {
    const off =
      Math.abs(r - (color >> 16)) + Math.abs(g - ((color >> 8) & 255)) + Math.abs(b - (color & 255));
    if (off < least) [best, least] = [i, off];
  }
  return best / (NETWORK_COLORS.length - 1);
};

type LightningService = Readonly<{
  id: "satellite" | "network";
  endpoint: string;
  /** Lists the times of this layer alone. */
  listEndpoint: string;
  layer: string;
  box: Box;
  stepMs: number;
  strengthOf: StrengthOf;
}>;

const SATELLITE: LightningService = {
  id: "satellite",
  endpoint: `${EUMETSAT}/wms`,
  listEndpoint: `${EUMETSAT}/mtg_fd/li_afa/wms`,
  layer: "mtg_fd:li_afa",
  box: [-70, -70, 70, 70],
  stepMs: 5 * MINUTE_MS,
  strengthOf: satelliteStrength,
};
const NOWCOAST = "https://nowcoast.noaa.gov/geoserver/lightning_detection/wms";
const NETWORK: LightningService = {
  id: "network",
  endpoint: NOWCOAST,
  listEndpoint: NOWCOAST,
  layer: "ldn_lightning_strike_density",
  box: [-180, -25, 180, 80],
  stepMs: 15 * MINUTE_MS,
  strengthOf: networkStrength,
};
/** The network's pictures are gone after this. */
const NETWORK_KEPT_MS = 7 * HOUR_MS;
/** Before this, every regular time of the satellite is there. */
const SATELLITE_SETTLED_MS = 2 * HOUR_MS;

export type LightningRequest = Readonly<{
  atMs: number;
  wallMs: number;
  /** Time between the pictures that are read, when time runs fast. */
  stepMs: number;
}>;

export type SeenLightning = Readonly<{
  pictures: readonly LightningPicture[];
  /** The newest picture of each service; null when it has none for this time. */
  satelliteMs: number | null;
  networkMs: number | null;
  /** One of them could not be read, though it may have some. */
  partly: boolean;
}>;

/** Null when there is nothing for that time; rejects when nothing could be read. */
export type LoadLightning = (
  request: LightningRequest,
  signal: AbortSignal,
) => Promise<SeenLightning | null>;

type Places = Pick<LightningPicture, "lonDeg" | "latDeg" | "strength">;

/** The strongest lightning in each small cell of a picture. */
export function placesInPicture(
  { width, height, rgba }: RgbaImage,
  [west, south, east, north]: Box,
  strengthOf: StrengthOf,
): Places {
  const across = (east - west) / width;
  const down = (north - south) / height;
  const cells = new Map<number, [number, number, number]>();
  for (let i = 0; i < width * height; i++) {
    if (rgba[i * 4 + 3]! < 128) continue;
    const lon = west + ((i % width) + 0.5) * across;
    const lat = north - (Math.floor(i / width) + 0.5) * down;
    const strength = strengthOf(rgba[i * 4]!, rgba[i * 4 + 1]!, rgba[i * 4 + 2]!);
    const key =
      Math.floor((lat + 90) / FINEST_LIGHTNING_CELL_DEG) * 10_000 +
      Math.floor((lon + 180) / FINEST_LIGHTNING_CELL_DEG);
    const other = cells.get(key);
    if (other === undefined || strength > other[2]) cells.set(key, [lon, lat, strength]);
  }
  const places = [...cells.values()];
  return {
    lonDeg: Float32Array.from(places, ([lon]) => lon),
    latDeg: Float32Array.from(places, ([, lat]) => lat),
    strength: Float32Array.from(places, ([, , strength]) => strength),
  };
}

export const readSatellitePicture = (image: RgbaImage): Places =>
  placesInPicture(image, SATELLITE.box, satelliteStrength);
export const readNetworkPicture = (image: RgbaImage): Places =>
  placesInPicture(image, NETWORK.box, networkStrength);

export function createLightningLoader(
  deps: Readonly<{ fetchFn?: LiveHttpFetchFn; codec?: ImageCodec }> = {},
): LoadLightning {
  const { fetchFn } = deps;
  const codec = deps.codec ?? browserImageCodec;
  /** Most pictures of the last half hour are wanted again five minutes later. */
  const kept = new Map<string, Places>();
  const lists = new Map<string, Readonly<{ readMs: number; text: string }>>();

  const fetchBytes = async (url: string, types: readonly string[], signal: AbortSignal) => {
    const ask = () =>
      fetchLiveHttpBytes({
        url,
        acceptContentTypes: types,
        timeoutMs: TIMEOUT_MS,
        signal,
        ...(fetchFn !== undefined ? { fetchFn } : {}),
      });
    let fetched = await ask();
    // Asked for several pictures at once, a service refuses one now and then.
    if (!fetched.ok && !signal.aborted) fetched = await ask();
    if (!fetched.ok) throw new Error(fetched.error);
    return fetched;
  };

  const readList = async (url: string, wallMs: number, signal: AbortSignal): Promise<string> => {
    const known = lists.get(url);
    if (known !== undefined && Math.abs(wallMs - known.readMs) < LIST_KEPT_MS) return known.text;
    const { bytes } = await fetchBytes(url, WORDS, signal);
    const text = new TextDecoder().decode(bytes);
    lists.set(url, { readMs: wallMs, text });
    return text;
  };

  /** The times to read, the newest first. */
  const timesOf = async (
    service: LightningService,
    { atMs, wallMs, stepMs }: LightningRequest,
    signal: AbortSignal,
  ): Promise<readonly number[]> => {
    const step = Math.max(service.stepMs, stepMs);
    const before = (newestMs: number): number[] =>
      Array.from(
        { length: Math.ceil((LIGHTNING_SHOWN_MINUTES * MINUTE_MS) / step) },
        (_, i) => newestMs - i * step,
      );
    const url = wmsCapabilitiesUrl(service.listEndpoint);
    if (service.id === "satellite") {
      const regularMs = Math.floor(atMs / service.stepMs) * service.stepMs;
      if (wallMs - atMs > SATELLITE_SETTLED_MS) return before(regularMs);
      const newestMs = newestWmsTimeIn(await readList(url, wallMs, signal));
      return newestMs === null ? [] : before(Math.min(regularMs, newestMs));
    }
    if (wallMs - atMs > NETWORK_KEPT_MS) return [];
    // For a time it does not have, this service sends a picture without lightning.
    const listed = wmsTimesIn(await readList(url, wallMs, signal));
    const known = listed.filter((ms) => ms <= atMs);
    return known.length === 0
      ? []
      : before(Math.max(...known)).filter((ms) => listed.includes(ms));
  };

  const readPicture = async (
    service: LightningService,
    takenAtMs: number,
    signal: AbortSignal,
  ): Promise<Places | null> => {
    const [west, south, east, north] = service.box;
    const size = { width: (east - west) * PX_PER_DEG, height: (north - south) * PX_PER_DEG };
    const type = "image/png";
    const url = wmsPictureUrl(
      service.endpoint,
      { layer: service.layer, type, takenAtMs },
      service.box,
      size,
    );
    const known = kept.get(url);
    if (known !== undefined) {
      kept.delete(url);
      kept.set(url, known);
      return known;
    }
    const fetched = await fetchBytes(url, [type, ...WORDS], signal);
    if (fetched.contentType !== type) return null;
    const image = await codec.decode(fetched.bytes, type);
    const places = placesInPicture(image, service.box, service.strengthOf);
    kept.set(url, places);
    for (const oldest of kept.keys()) {
      if (kept.size <= KEPT_PICTURES) break;
      kept.delete(oldest);
    }
    return places;
  };

  const readService = async (
    service: LightningService,
    request: LightningRequest,
    signal: AbortSignal,
  ): Promise<readonly LightningPicture[]> => {
    const times = (await timesOf(service, request, signal)).filter(
      (ms) => request.atMs - ms < FARTHEST_BEHIND_MS + LIGHTNING_SHOWN_MINUTES * MINUTE_MS,
    );
    if (times.length === 0 || request.atMs - times[0]! > FARTHEST_BEHIND_MS) return [];
    const read = await Promise.all(
      times.map(async (takenAtMs) => ({
        takenAtMs,
        places: await readPicture(service, takenAtMs, signal),
      })),
    );
    return read.flatMap(({ takenAtMs, places }) =>
      places === null
        ? []
        : [{ takenAtMs, minutesOld: (times[0]! - takenAtMs) / MINUTE_MS, ...places }],
    );
  };

  return async (request, signal) => {
    const [satellite, network] = await Promise.allSettled([
      readService(SATELLITE, request, signal),
      readService(NETWORK, request, signal),
    ]);
    signal.throwIfAborted();
    const seen = [satellite, network].map((result) =>
      result.status === "fulfilled" ? result.value : [],
    );
    const pictures = seen.flat();
    const failed = [satellite, network].find((result) => result.status === "rejected");
    // The world is never without lightning, so a picture of none at all is one that failed.
    if (pictures.every(({ lonDeg }) => lonDeg.length === 0)) {
      if (failed?.status === "rejected") throw failed.reason;
      return null;
    }
    const newestOf = (of: readonly LightningPicture[]): number | null =>
      of.length === 0 ? null : Math.max(...of.map(({ takenAtMs }) => takenAtMs));
    return {
      pictures,
      satelliteMs: newestOf(seen[0]!),
      networkMs: newestOf(seen[1]!),
      partly: failed !== undefined,
    };
  };
}
