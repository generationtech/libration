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
/** adsb.lol: aircraft heard by volunteers' receivers. Works without a key; ODbL 1.0. */

import type { FlightFix, FlightPoint, RelayFlight, RelayQuota } from "../../src/relay/relayApi";
import { askProvider, type Fetch } from "./providerAnswer";

const API = "https://api.adsb.lol";
const NEW_LEG_FLAG = 2;
/** How far an aircraft climbs before a leg counts as one. */
const LEG_CLIMB_FT = 1500;

export type AdsbLolRequest = {
  readonly apiKey: string | null;
  readonly fetch: Fetch;
  readonly nowMs: number;
};

export async function findAdsbLolFlight(
  callSign: string,
  request: AdsbLolRequest,
): Promise<{ flight: RelayFlight | null; quota: RelayQuota | null }> {
  const { body, quota } = await ask(`/v2/callsign/${callSign}`, request);
  return { flight: readAdsbLolFlight(body, callSign), quota };
}

export async function findAdsbLolTrack(
  aircraft: string,
  request: AdsbLolRequest,
): Promise<{ typeName: string | null; points: FlightPoint[]; quota: RelayQuota | null }> {
  const { body, quota } = await ask(`/1/trace/full/${aircraft}`, request);
  return { ...readAdsbLolTrack(body), quota };
}

function ask(path: string, { apiKey, fetch, nowMs }: AdsbLolRequest) {
  return askProvider({
    provider: "adsbLol",
    url: API + path,
    headers: apiKey === null ? {} : { "x-api-key": apiKey },
    fetch,
    nowMs,
  });
}

export function readAdsbLolFlight(body: unknown, callSign: string): RelayFlight | null {
  const nowMs = numberOf(body, "now");
  const heard = listOf(body, "ac")
    .filter((ac) => textOf(ac, "flight") === callSign)
    .map((ac) => ({ ac, fix: nowMs === null ? null : readFix(ac, nowMs) }))
    .sort((a, b) => (b.fix?.atMs ?? 0) - (a.fix?.atMs ?? 0))[0];
  const aircraft = heard && textOf(heard.ac, "hex")?.toLowerCase();
  // A leading "~" marks an address that is not the aircraft's own; its track cannot be asked for.
  if (!heard || !aircraft || !/^[0-9a-f]{6}$/.test(aircraft)) {
    return null;
  }
  return {
    aircraft,
    callSign,
    registration: textOf(heard.ac, "r"),
    typeCode: textOf(heard.ac, "t"),
    fix: heard.fix,
  };
}

function readFix(ac: unknown, nowMs: number): FlightFix | null {
  const place = numberOf(ac, "lat") === null ? fieldOf(ac, "lastPosition") : ac;
  const latDeg = numberOf(place, "lat");
  const lonDeg = numberOf(place, "lon");
  if (latDeg === null || lonDeg === null || !isPlace(latDeg, lonDeg)) {
    return null;
  }
  return {
    atMs: Math.round(nowMs - (numberOf(place, "seen_pos") ?? 0) * 1000),
    lonDeg,
    latDeg,
    onGround: fieldOf(ac, "alt_baro") === "ground",
    altitudeFt: numberOf(ac, "alt_baro") ?? numberOf(ac, "alt_geom"),
    speedKt: numberOf(ac, "gs"),
    headingDeg: numberOf(ac, "track"),
    climbFtMin: numberOf(ac, "baro_rate") ?? numberOf(ac, "geom_rate"),
  };
}

export function readAdsbLolTrack(body: unknown): { typeName: string | null; points: FlightPoint[] } {
  const startMs = (numberOf(body, "timestamp") ?? NaN) * 1000;
  const points: FlightPoint[] = [];
  const legStarts: number[] = [0];
  for (const row of listOf(body, "trace")) {
    if (!Array.isArray(row)) {
      continue;
    }
    const [offset, latDeg, lonDeg, altitude, , , flags] = row as unknown[];
    const atMs = Math.round(startMs + Number(offset) * 1000);
    if (
      !Number.isFinite(atMs) ||
      typeof latDeg !== "number" ||
      typeof lonDeg !== "number" ||
      !isPlace(latDeg, lonDeg) ||
      (points.length > 0 && atMs <= points[points.length - 1]!.atMs)
    ) {
      continue;
    }
    if (typeof flags === "number" && (flags & NEW_LEG_FLAG) !== 0) {
      legStarts.push(points.length);
    }
    points.push({
      atMs,
      lonDeg,
      latDeg,
      onGround: altitude === "ground",
      altitudeFt: typeof altitude === "number" ? altitude : null,
    });
  }
  return { typeName: textOf(body, "desc"), points: currentLeg(points, legStarts) };
}

/**
 * The provider also marks a new leg when an aircraft is heard again after a long silence, which may
 * be just before it lands. Such a mark is passed over.
 */
function currentLeg(points: readonly FlightPoint[], legStarts: readonly number[]): FlightPoint[] {
  const start =
    [...legStarts]
      .reverse()
      .find((from) => climbs(points.slice(from)) || waitsWhereItWas(points, from)) ?? 0;
  return withoutTaxiing(points.slice(start));
}

/** On the ground, where the leg before ended: the next flight has not taken off yet. */
function waitsWhereItWas(points: readonly FlightPoint[], from: number): boolean {
  const before = points[from - 1];
  const now = points[from];
  return (
    before !== undefined &&
    now !== undefined &&
    now.onGround &&
    Math.abs(before.latDeg - now.latDeg) < 0.2 &&
    Math.abs(before.lonDeg - now.lonDeg) < 0.2
  );
}

function climbs(points: readonly FlightPoint[]): boolean {
  const first = points[0]?.onGround ? 0 : points[0]?.altitudeFt;
  return points.some((p) => p.altitudeFt !== null && p.altitudeFt > (first ?? 0) + LEG_CLIMB_FT);
}

/** Keeps the last point on the ground before the flight and the first one after it. */
function withoutTaxiing(points: FlightPoint[]): FlightPoint[] {
  const takeOff = points.findIndex((p) => !p.onGround);
  if (takeOff < 0) {
    return points.slice(-1);
  }
  const landed = points.findIndex(
    (p, i) => i > takeOff && p.onGround && points.slice(i).every((after) => after.onGround),
  );
  return points.slice(Math.max(0, takeOff - 1), landed < 0 ? undefined : landed + 1);
}

function isPlace(latDeg: number, lonDeg: number): boolean {
  return Math.abs(latDeg) <= 90 && Math.abs(lonDeg) <= 180;
}

function fieldOf(value: unknown, name: string): unknown {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)[name]
    : undefined;
}

function numberOf(value: unknown, name: string): number | null {
  const field = fieldOf(value, name);
  return typeof field === "number" && Number.isFinite(field) ? field : null;
}

function textOf(value: unknown, name: string): string | null {
  const field = fieldOf(value, name);
  return typeof field === "string" && field.trim() !== "" ? field.trim().slice(0, 80) : null;
}

function listOf(value: unknown, name: string): readonly unknown[] {
  const field = fieldOf(value, name);
  return Array.isArray(field) ? field : [];
}
