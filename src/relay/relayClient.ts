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
/** Asks the relay (ADR 0056). A copy of the app served without one answers with something else, or not at all. */

import {
  RELAY_HEADER,
  RELAY_PATH,
  RELAY_VERSION,
  type FlightProviderId,
  type RelayAllAircraftAnswer,
  type RelayFlightAnswer,
  type RelayProblem,
  type RelayStatus,
  type RelayTrackAnswer,
} from "./relayApi";

/** What the page itself finds, besides what the relay reports. */
export type RelayClientProblem = Omit<RelayProblem, "code"> & {
  readonly code: RelayProblem["code"] | "noRelay";
};

export class RelayFailure extends Error {
  constructor(readonly problem: RelayClientProblem) {
    super(problem.code);
  }
}

export type RelayClient = {
  readonly status: () => Promise<RelayStatus>;
  readonly setKey: (id: FlightProviderId, apiKey: string) => Promise<RelayStatus>;
  readonly removeKey: (id: FlightProviderId) => Promise<RelayStatus>;
  readonly flight: (callSign: string) => Promise<RelayFlightAnswer>;
  readonly track: (aircraft: string) => Promise<RelayTrackAnswer>;
  readonly allAircraft: () => Promise<RelayAllAircraftAnswer>;
};

export function createRelayClient(
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): RelayClient {
  async function ask<T>(path: string, init: RequestInit = {}): Promise<T> {
    let answer: unknown = null;
    try {
      const response = await fetchFn(`${RELAY_PATH}${path}`, {
        ...init,
        cache: "no-store",
        headers: { ...init.headers, [RELAY_HEADER]: "1" },
      });
      answer = await response.json();
    } catch {
      // Not JSON, or no server: no relay either way.
    }
    if ((answer as { relay?: unknown } | null)?.relay !== RELAY_VERSION) {
      throw new RelayFailure({ code: "noRelay" });
    }
    const { problem } = answer as { problem?: RelayProblem };
    if (problem) {
      throw new RelayFailure(problem);
    }
    return answer as T;
  }
  return {
    status: () => ask("/status"),
    setKey: (id, apiKey) =>
      ask(`/providers/${id}/key`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ apiKey }),
      }),
    removeKey: (id) => ask(`/providers/${id}/key`, { method: "DELETE" }),
    flight: (callSign) => ask(`/flights/${callSign}`),
    track: (aircraft) => ask(`/aircraft/${aircraft}/track`),
    allAircraft: () => ask("/aircraft"),
  };
}
