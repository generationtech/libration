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
 * The OpenSky Network: every aircraft in the air that volunteers' receivers hear, for people with an account of their
 * own there (ADR 0060). It is never asked without one. https://openskynetwork.github.io/opensky-api/rest.html
 */

import { createHash } from "node:crypto";
import {
  AIRCRAFT_KINDS,
  apiClientOfKey,
  type AircraftKind,
  type RelayAircraftRow,
  type RelayAllAircraftAnswer,
} from "../../src/relay/relayApi";
import { askProvider, headerNumber, RelayError, type Fetch } from "./providerAnswer";

const TOKEN_URL = "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token";
const STATES_URL = "https://opensky-network.org/api/states/all?extended=1";
/** What one question about the whole world costs of the day's credits. */
const CREDITS_PER_ASK = 4;
/** The answer is about 1.5 MB. */
const TIMEOUT_MS = 30_000;
/** A token is given up this long before it ends. */
const TOKEN_MARGIN_MS = 60_000;
const MAX_TOKENS = 1000;
/** A place older than this says little about where the aircraft is. */
const MAX_AGE_SECONDS = 300;

const FT_PER_M = 1 / 0.3048;
const KT_PER_M_S = 3600 / 1852;

const PROVIDER = { provider: "openSky" } as const;

export type OpenSky = {
  /** Fails with `keyRefused` when OpenSky does not know the account. */
  signIn(key: string): Promise<void>;
  allAircraft(key: string): Promise<RelayAllAircraftAnswer>;
};

export function createOpenSky({ fetch, now }: { readonly fetch: Fetch; readonly now: () => number }): OpenSky {
  /** In memory only, by a hash of the key each was got with. */
  const tokens = new Map<string, { readonly token: string; readonly untilMs: number }>();

  async function newToken(key: string): Promise<string> {
    const client = apiClientOfKey(key);
    if (client === null) {
      throw new RelayError("keyRefused", PROVIDER);
    }
    const { body } = await askProvider({
      ...PROVIDER,
      url: TOKEN_URL,
      headers: {},
      form: { grant_type: "client_credentials", client_id: client.id, client_secret: client.secret },
      fetch,
      nowMs: now(),
    });
    const { access_token: token, expires_in: seconds } = (body ?? {}) as Record<string, unknown>;
    if (typeof token !== "string" || !/^[\x21-\x7e]+$/.test(token) || typeof seconds !== "number") {
      throw new RelayError("unreachable", PROVIDER);
    }
    const name = hashOf(key);
    tokens.delete(name);
    tokens.set(name, { token, untilMs: now() + seconds * 1000 - TOKEN_MARGIN_MS });
    if (tokens.size > MAX_TOKENS) {
      tokens.delete(tokens.keys().next().value!);
    }
    return token;
  }

  const askStates = (token: string) =>
    askProvider({
      ...PROVIDER,
      url: STATES_URL,
      headers: { authorization: `Bearer ${token}` },
      fetch,
      nowMs: now(),
      timeoutMs: TIMEOUT_MS,
    });

  return {
    async signIn(key) {
      await newToken(key);
    },
    async allAircraft(key) {
      const known = tokens.get(hashOf(key));
      const answer =
        known && now() < known.untilMs
          ? await askStates(known.token).catch(async (error: unknown) => {
              // It can end early, as when OpenSky restarts.
              if (error instanceof RelayError && error.code === "keyRefused") {
                return askStates(await newToken(key));
              }
              throw error;
            })
          : await askStates(await newToken(key));
      const credits = headerNumber(answer, "x-rate-limit-remaining");
      return {
        ...PROVIDER,
        ...readOpenSkyStates(answer.body),
        asksLeft: credits === null ? null : Math.floor(credits / CREDITS_PER_ASK),
      };
    },
  };
}

const hashOf = (key: string): string => createHash("sha256").update(key).digest("base64");

/** Those in the air, with a place that is not too old. */
export function readOpenSkyStates(body: unknown): Pick<RelayAllAircraftAnswer, "atMs" | "aircraft"> {
  const { time, states } = (body ?? {}) as Record<string, unknown>;
  if (typeof time !== "number" || (!Array.isArray(states) && states !== null)) {
    throw new RelayError("unreachable", PROVIDER);
  }
  const rows = (states ?? []) as readonly unknown[];
  return { atMs: time * 1000, aircraft: rows.flatMap((row) => readState(row, time) ?? []) };
}

function readState(state: unknown, time: number): [RelayAircraftRow] | null {
  if (!Array.isArray(state)) {
    return null;
  }
  const row = state as readonly unknown[];
  const aircraft = row[0];
  const heardAt = numberIn(row, 3);
  const lonDeg = numberIn(row, 5);
  const latDeg = numberIn(row, 6);
  const category = numberIn(row, 17) ?? 0;
  if (
    typeof aircraft !== "string" ||
    !/^[0-9a-f]{6}$/.test(aircraft) ||
    heardAt === null ||
    lonDeg === null ||
    latDeg === null ||
    Math.abs(lonDeg) > 180 ||
    Math.abs(latDeg) > 90 ||
    row[8] !== false ||
    isNoAircraft(category) ||
    time - heardAt > MAX_AGE_SECONDS
  ) {
    return null;
  }
  const callSign = typeof row[1] === "string" ? row[1].trim().toUpperCase() : "";
  return [
    [
      aircraft,
      /^[A-Z0-9]{2,8}$/.test(callSign) ? callSign : null,
      rounded(lonDeg, 1e4),
      rounded(latDeg, 1e4),
      scaled(numberIn(row, 7) ?? numberIn(row, 13), FT_PER_M),
      scaled(numberIn(row, 9), KT_PER_M_S),
      scaled(numberIn(row, 10), 1),
      scaled(numberIn(row, 11), FT_PER_M * 60),
      Math.max(0, Math.round(time - heardAt)),
      AIRCRAFT_KINDS.indexOf(kindOf(category)),
    ],
  ];
}

/** Vehicles on the ground, and things that stand there. */
const isNoAircraft = (category: number): boolean => category >= 16 && category <= 20;

function kindOf(category: number): AircraftKind {
  switch (category) {
    case 2: // under 15,500 lb
    case 9: // glider
    case 12: // ultralight
    case 14: // without a crew
      return "light";
    case 5: // with a strong wake
    case 6: // over 300,000 lb
      return "heavy";
    case 8:
      return "helicopter";
    default:
      return "other";
  }
}

function numberIn(row: readonly unknown[], at: number): number | null {
  const value = row[at];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

const rounded = (value: number, parts: number): number => Math.round(value * parts) / parts;

const scaled = (value: number | null, by: number): number | null => (value === null ? null : Math.round(value * by));
