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
 * What the page and the relay say to each other (ADR 0056, ADR 0058). Nothing here names what one provider
 * calls things, and nothing here can carry a key back to the page.
 */

export const RELAY_PATH = "/relay";
/** Every request carries it. A page of another origin cannot add it without asking, and is refused. */
export const RELAY_HEADER = "x-libration";
/** In every answer, so that a server without a relay is not mistaken for one. */
export const RELAY_VERSION = 1;

export const FLIGHT_PROVIDER_IDS = ["adsbLol", "openSky"] as const;
export type FlightProviderId = (typeof FLIGHT_PROVIDER_IDS)[number];

export type RelayProviderStatus = {
  readonly id: FlightProviderId;
  readonly hasKey: boolean;
};

export type RelayStatus = {
  /** Those this server asks. A public site leaves one out when its host has not agreed on it with the provider. */
  readonly providers: readonly RelayProviderStatus[];
  /** What a public site lets each visitor without a key ask for in a day; null where only the provider limits it. */
  readonly lookupsWithoutKey: number | null;
};

/** Where an aircraft was when it was heard. */
export type FlightPoint = {
  readonly atMs: number;
  readonly lonDeg: number;
  readonly latDeg: number;
  readonly onGround: boolean;
  readonly altitudeFt: number | null;
};

export type FlightFix = FlightPoint & {
  readonly speedKt: number | null;
  /** The way it moves over the ground, clockwise from north. */
  readonly headingDeg: number | null;
  readonly climbFtMin: number | null;
};

export type RelayFlight = {
  /** The aircraft's own address: six hex digits, the same for its whole life. */
  readonly aircraft: string;
  readonly callSign: string;
  readonly registration: string | null;
  readonly typeCode: string | null;
  /** Null when the aircraft is heard but does not say where it is. */
  readonly fix: FlightFix | null;
};

/** What is left of the day's allowance: the provider's, or the visitor's share of it. */
export type RelayQuota = {
  readonly left: number;
  readonly limit: number;
  readonly resetsAtMs: number | null;
};

export type RelayFlightAnswer = {
  readonly provider: FlightProviderId;
  /** Null when no receiver hears a flight with this call sign. */
  readonly flight: RelayFlight | null;
  readonly quota: RelayQuota | null;
};

export type RelayTrackAnswer = {
  readonly provider: FlightProviderId;
  readonly typeName: string | null;
  /** The current leg, oldest first; from the runway when the take-off was heard. */
  readonly points: readonly FlightPoint[];
  readonly quota: RelayQuota | null;
};

export const AIRCRAFT_KINDS = ["other", "light", "heavy", "helicopter"] as const;
export type AircraftKind = (typeof AIRCRAFT_KINDS)[number];

/** One aircraft in the air. A list, as there are thousands: names in each would treble the answer. */
export type RelayAircraftRow = readonly [
  /** Six hex digits, as in {@link RelayFlight}. */
  aircraft: string,
  callSign: string | null,
  lonDeg: number,
  latDeg: number,
  altitudeFt: number | null,
  speedKt: number | null,
  headingDeg: number | null,
  climbFtMin: number | null,
  /** How long before the time of the answer it was there. */
  ageSeconds: number,
  /** The place in {@link AIRCRAFT_KINDS}. */
  kind: number,
];

/** Every aircraft in the air that is heard, all over the world. */
export type RelayAllAircraftAnswer = {
  readonly provider: FlightProviderId;
  readonly atMs: number;
  readonly aircraft: readonly RelayAircraftRow[];
  /** How often this can still be asked today; null when the provider does not say. */
  readonly asksLeft: number | null;
};

export type RelayProblemCode =
  | "badRequest"
  | "forbidden"
  | "notFound"
  /** The day's allowance is used up. */
  | "quota"
  /** Only those who have a key of their own get an answer. */
  | "keyNeeded"
  /** The host of this public site has not turned this on. */
  | "notOffered"
  | "keyRefused"
  | "unreachable"
  /** Too many requests at once, from this visitor or from all of them. */
  | "tooMany";

export type RelayProblem = {
  readonly code: RelayProblemCode;
  readonly provider?: FlightProviderId;
  readonly retryAtMs?: number;
};

export const CALL_SIGN_PATTERN = /^[A-Z0-9]{2,8}$/;
export const AIRCRAFT_PATTERN = /^[0-9a-f]{6}$/;
/** Printable, without spaces: anything else is a slip of the clipboard, or an attempt at a second header. */
export const API_KEY_PATTERN = /^[\x21-\x7e]{8,256}$/;

const JOINT = ":";

/** The two parts of an account for programs, as the one key that the relay takes. Null when they cannot be that. */
export function keyOfApiClient(id: string, secret: string): string | null {
  const key = id + JOINT + secret;
  return id !== "" && secret !== "" && !secret.includes(JOINT) && API_KEY_PATTERN.test(key) ? key : null;
}

export function apiClientOfKey(key: string): { readonly id: string; readonly secret: string } | null {
  const at = key.lastIndexOf(JOINT);
  return at > 0 && at < key.length - 1 ? { id: key.slice(0, at), secret: key.slice(at + 1) } : null;
}

/** The two parts out of a file or a snippet that holds both, or null. */
export function apiClientOfText(text: string): { readonly id: string; readonly secret: string } | null {
  const id = /"client_?id"\s*:\s*"([^"]+)"/i.exec(text)?.[1];
  const secret = /"client_?secret"\s*:\s*"([^"]+)"/i.exec(text)?.[1];
  return id && secret ? { id, secret } : null;
}

export function isFlightProviderId(value: unknown): value is FlightProviderId {
  return (FLIGHT_PROVIDER_IDS as readonly unknown[]).includes(value);
}
