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
 * Reads the storm tracks of an ensemble forecast from a BUFR file, as ECMWF publishes them.
 *
 * BUFR is the weather services' own format: messages of values packed bit by bit, laid out by numbered
 * descriptors. This reads the one layout that such files use (3 16 082, edition 4) and refuses any other. A
 * message has one storm, and in it a subset for each run that has the storm.
 * @see https://codes.wmo.int/bufr4/codeflag and WMO-No. 306, Manual on Codes, volume I.2
 */

import { unwrapPath } from "../core/tropicalStorms";
import type { StormRun, StormRunGroup, StormRunPoint, StormRuns } from "../core/stormRuns";

const STORM_TRACKS_TEMPLATE = (3 << 14) | (16 << 8) | 82;
const HOUR_MS = 3_600_000;
const KT_PER_MS = 1 / 0.514444;
/** The model has numbers from here on for storms that no center has numbered. */
const FIRST_FORMING_NUMBER = 70;

/** Width in bits, decimal scale, and reference value of each element, from the WMO's table B. */
type Element = { readonly bits: number; readonly scale: number; readonly reference: number };

const element = (bits: number, scale = 0, reference = 0): Element => ({ bits, scale, reference });

const STORM_ID_BITS = 24;
const STORM_NAME_BITS = 80;
const LATITUDE = element(15, 2, -9000);
const LONGITUDE = element(16, 2, -18000);
const PRESSURE = element(14, -1);
const WIND_SPEED = element(12, 1);
const HOURS = element(12, 0, -2048);
const SIGNIFICANCE = element(4);

type Value = number | null;

/** What one subset says, as it is read. */
type Subset = {
  id: string;
  /** Year, month, day, hour, minute. */
  time: Value[];
  points: { hours: number; lat: Value; lon: Value; wind: Value }[];
};

/**
 * Throws when the file is not what it should be.
 * @param startMs When the forecast starts, for a file without a storm to say so.
 */
export function decodeStormTracks(bytes: Uint8Array, startMs = NaN): StormRuns {
  const groups = new Map<string, StormRunGroup & { runs: StormRun[] }>();
  for (const { data, subsetCount, isCompressed } of messages(bytes)) {
    for (const { id, time, points } of readSubsets(data, subsetCount, isCompressed)) {
      const [year, month, day, hour, minute] = time;
      startMs = Date.UTC(year!, month! - 1, day!, hour!, minute ?? 0);
      const number = Number.parseInt(id, 10);
      if (!Number.isFinite(number) || !Number.isFinite(startMs)) throw new Error("not a storm");
      const run = runOf(points, startMs);
      if (run.length < 2) continue;
      const group = groups.get(id) ?? { id, isForming: number >= FIRST_FORMING_NUMBER, runs: [] };
      group.runs.push(run);
      groups.set(id, group);
    }
  }
  const runCount = Math.max(RUN_COUNT, ...[...groups.values()].map(({ runs }) => runs.length));
  return { startMs, runCount, groups: [...groups.values()] };
}

/** ECMWF's ensemble: fifty runs, and one without a disturbance. Some years had one more, of a finer model. */
const RUN_COUNT = 51;

function runOf(points: Subset["points"], startMs: number): StormRun {
  return unwrapPath(
    points.flatMap(({ hours, lat, lon, wind }): StormRunPoint[] =>
      lat === null || lon === null
        ? []
        : [
            {
              timeMs: startMs + hours * HOUR_MS,
              latDeg: lat,
              lonDeg: lon,
              windKt: (wind ?? 0) * KT_PER_MS,
            },
          ],
    ),
  );
}

type Message = { data: Uint8Array; subsetCount: number; isCompressed: boolean };

function* messages(bytes: Uint8Array): Generator<Message> {
  const u16 = (at: number): number => (byteAt(bytes, at) << 8) | byteAt(bytes, at + 1);
  const u24 = (at: number): number => (u16(at) << 8) | byteAt(bytes, at + 2);
  let at = 0;
  while ((at = nextMessage(bytes, at)) >= 0) {
    const length = u24(at + 4);
    if (byteAt(bytes, at + 7) !== 4 || length < 32) throw new Error("not BUFR edition 4");
    let section = at + 8;
    const hasOptional = (byteAt(bytes, section + 9) & 128) !== 0;
    section += u24(section);
    if (hasOptional) section += u24(section);
    const subsetCount = u16(section + 4);
    const isCompressed = (byteAt(bytes, section + 6) & 64) !== 0;
    if (u16(section + 7) !== STORM_TRACKS_TEMPLATE) throw new Error("not storm tracks");
    section += u24(section);
    yield {
      data: bytes.subarray(section + 4, section + u24(section)),
      subsetCount,
      isCompressed,
    };
    at += length;
  }
}

function nextMessage(bytes: Uint8Array, from: number): number {
  for (let i = from; i + 8 <= bytes.length; i++) {
    // "BUFR"
    if (bytes[i] === 0x42 && bytes[i + 1] === 0x55 && bytes[i + 2] === 0x46 && bytes[i + 3] === 0x52) {
      return i;
    }
  }
  return -1;
}

function byteAt(bytes: Uint8Array, at: number): number {
  const value = bytes[at];
  if (value === undefined) throw new Error("the file is cut off");
  return value;
}

/** Hands out the values of an element: of every subset when they are packed together, or else of the one at hand. */
type Reader = {
  values: (what: Element) => Value[];
  text: (bits: number) => string[];
  skip: (bits: number) => void;
};

function readSubsets(data: Uint8Array, count: number, isCompressed: boolean): Subset[] {
  const read = createBitReader(data);
  const one = (): Subset => ({ id: "", time: [], points: [] });
  if (isCompressed) {
    const subsets = Array.from({ length: count }, one);
    readLayout(packedReader(read, count), subsets);
    return subsets;
  }
  const reader = plainReader(read);
  return Array.from({ length: count }, () => {
    const subset = one();
    readLayout(reader, [subset]);
    return subset;
  });
}

/** The descriptors of 3 16 082, in order. */
function readLayout(reader: Reader, subsets: Subset[]): void {
  const { values, text, skip } = reader;
  // Center, its part, and the program.
  [8, 8, 8].forEach(skip);
  text(STORM_ID_BITS).forEach((id, i) => (subsets[i]!.id = id));
  text(STORM_NAME_BITS);
  // Type of the run, number of the run, kind of forecast.
  [8, 10, 8].forEach(skip);
  for (const bits of [12, 4, 6, 5, 6]) {
    values(element(bits)).forEach((value, i) => subsets[i]!.time.push(value));
  }
  // Where the storm was observed, then where the model has it at the start.
  skip(SIGNIFICANCE.bits);
  const observed = { lat: values(LATITUDE), lon: values(LONGITUDE) };
  const model = readPlaceAndWind(reader);
  subsets.forEach(({ points }, i) =>
    points.push({
      hours: 0,
      lat: model.lat[i] ?? observed.lat[i] ?? null,
      lon: model.lon[i] ?? observed.lon[i] ?? null,
      wind: model.wind[i] ?? null,
    }),
  );
  skipWindReach(reader);
  const steps = Math.max(...values(element(8)).map((value) => value ?? 0));
  for (let step = 0; step < steps; step++) {
    skip(5);
    const hours = values(HOURS);
    const { lat, lon, wind } = readPlaceAndWind(reader);
    subsets.forEach(({ points }, i) => {
      if (hours[i] !== null && hours[i] !== undefined) {
        points.push({ hours: hours[i]!, lat: lat[i] ?? null, lon: lon[i] ?? null, wind: wind[i] ?? null });
      }
    });
    skipWindReach(reader);
  }
}

function readPlaceAndWind({ values, skip }: Reader): { lat: Value[]; lon: Value[]; wind: Value[] } {
  skip(SIGNIFICANCE.bits);
  const lat = values(LATITUDE);
  const lon = values(LONGITUDE);
  skip(PRESSURE.bits);
  // Where the wind is strongest.
  [SIGNIFICANCE, LATITUDE, LONGITUDE].forEach(({ bits }) => skip(bits));
  return { lat, lon, wind: values(WIND_SPEED) };
}

/** For three wind speeds, how far each reaches in four directions. */
function skipWindReach({ skip }: Reader): void {
  for (let speed = 0; speed < 3; speed++) {
    skip(8);
    for (let quadrant = 0; quadrant < 4; quadrant++) [16, 16, 15].forEach(skip);
  }
}

type BitReader = { take: (bits: number) => number; skip: (bits: number) => void };

function createBitReader(data: Uint8Array): BitReader {
  let at = 0;
  return {
    take(bits) {
      let value = 0;
      for (let left = bits; left > 0; ) {
        const inByte = 8 - (at & 7);
        const taken = Math.min(left, inByte);
        value =
          value * 2 ** taken +
          ((byteAt(data, at >> 3) >> (inByte - taken)) & (2 ** taken - 1));
        at += taken;
        left -= taken;
      }
      return value;
    },
    skip(bits) {
      at += bits;
      if (at > data.length * 8) throw new Error("the file is cut off");
    },
  };
}

/** All ones stand for a value that is missing. */
function valueOf(raw: number, { bits, scale, reference }: Element): Value {
  return raw === 2 ** bits - 1 ? null : (raw + reference) / 10 ** scale;
}

function takeText(read: BitReader, bits: number): string {
  return String.fromCharCode(...Array.from({ length: bits / 8 }, () => read.take(8)))
    .replace(/[^\x20-\x7e]/g, "")
    .trim();
}

function plainReader(read: BitReader): Reader {
  return {
    values: (what) => [valueOf(read.take(what.bits), what)],
    text: (bits) => [takeText(read, bits)],
    skip: (bits) => read.skip(bits),
  };
}

/** One element of all subsets: the least of the values, the width of what is added to it, and that for each. */
function packedReader(read: BitReader, count: number): Reader {
  return {
    values(what) {
      const least = read.take(what.bits);
      const bits = read.take(6);
      return Array.from({ length: count }, () => {
        if (bits === 0) return valueOf(least, what);
        const more = read.take(bits);
        return more === 2 ** bits - 1 ? null : valueOf(least + more, what);
      });
    },
    text(bits) {
      const same = takeText(read, bits);
      const octets = read.take(6);
      return Array.from({ length: count }, () =>
        octets === 0 ? same : takeText(read, octets * 8),
      );
    },
    skip(bits) {
      read.skip(bits);
      read.skip(read.take(6) * count);
    },
  };
}
