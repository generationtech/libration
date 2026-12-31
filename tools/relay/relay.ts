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
 * The relay (ADR 0056): answers the page's questions about flights from the providers, with keys
 * the page never sees. Knows nothing of HTTP servers; `relayMiddleware.ts` connects it to one.
 */

import {
  AIRCRAFT_PATTERN,
  API_KEY_PATTERN,
  CALL_SIGN_PATTERN,
  FLIGHT_PROVIDER_IDS,
  RELAY_HEADER,
  RELAY_PATH,
  RELAY_VERSION,
  isFlightProviderId,
  type RelayFlightAnswer,
  type RelayProblem,
  type RelayProblemCode,
  type RelayStatus,
  type RelayTrackAnswer,
} from "../../src/relay/relayApi";
import { findAdsbLolFlight, findAdsbLolTrack } from "./adsbLol";
import type { KeyStore } from "./keyStore";
import { RelayError, type Fetch } from "./providerAnswer";

export type RelayRequest = {
  readonly method: string;
  /** Path and query, starting with the relay's path. */
  readonly url: string;
  readonly headers: Readonly<Record<string, string | readonly string[] | undefined>>;
  readonly body: string;
};

export type RelayResponse = { readonly status: number; readonly body: object };

export type Relay = (request: RelayRequest) => Promise<RelayResponse>;

/** Several screens in one house ask about the same flight at about the same time. */
const ANSWER_KEPT_MS = 15_000;
const MAX_KEPT_ANSWERS = 50;

const STATUS_OF_PROBLEM: Record<RelayProblemCode, number> = {
  badRequest: 400,
  forbidden: 403,
  notFound: 404,
  quota: 429,
  keyRefused: 502,
  unreachable: 502,
  storage: 500,
};

export function createRelay(options: {
  readonly keys: KeyStore;
  readonly fetch: Fetch;
  readonly now?: () => number;
}): Relay {
  const { keys, fetch } = options;
  const now = options.now ?? Date.now;
  const kept = new Map<string, { readonly atMs: number; readonly answer: Promise<object> }>();
  let quotaProblem: { readonly error: RelayError; readonly untilMs: number } | null = null;

  /** One question to a provider at a time, and none while its allowance is known to be used up. */
  function answered(question: string, ask: () => Promise<object>): Promise<object> {
    const nowMs = now();
    const known = kept.get(question);
    if (known && nowMs - known.atMs < ANSWER_KEPT_MS) {
      return known.answer;
    }
    if (quotaProblem && nowMs < quotaProblem.untilMs) {
      return Promise.reject(quotaProblem.error);
    }
    const answer = ask();
    kept.delete(question);
    kept.set(question, { atMs: nowMs, answer });
    if (kept.size > MAX_KEPT_ANSWERS) {
      kept.delete(kept.keys().next().value!);
    }
    answer.catch((error: unknown) => {
      if (kept.get(question)?.answer === answer) {
        kept.delete(question);
      }
      if (error instanceof RelayError && error.details.retryAtMs !== undefined) {
        quotaProblem = { error, untilMs: error.details.retryAtMs };
      }
    });
    return answer;
  }

  async function status(): Promise<RelayStatus> {
    return {
      providers: await Promise.all(
        FLIGHT_PROVIDER_IDS.map(async (id) => ({ id, hasKey: (await keys.apiKey(id)) !== null })),
      ),
    };
  }

  async function saveKey(id: string, method: string, request: RelayRequest): Promise<RelayStatus> {
    if (!isFlightProviderId(id)) {
      throw new RelayError("notFound");
    }
    await keys.setApiKey(id, method === "DELETE" ? null : readKey(request));
    kept.clear();
    quotaProblem = null;
    return status();
  }

  async function flight(callSign: string): Promise<RelayFlightAnswer> {
    const request = { apiKey: await keys.apiKey("adsbLol"), fetch, nowMs: now() };
    return { provider: "adsbLol", ...(await findAdsbLolFlight(callSign, request)) };
  }

  async function track(aircraft: string): Promise<RelayTrackAnswer> {
    const request = { apiKey: await keys.apiKey("adsbLol"), fetch, nowMs: now() };
    return { provider: "adsbLol", ...(await findAdsbLolTrack(aircraft, request)) };
  }

  function route(request: RelayRequest): Promise<object> {
    requireOwnPage(request);
    const { method } = request;
    const [what, id = "", part, ...rest] = request.url
      .split("?")[0]!
      .slice(RELAY_PATH.length + 1)
      .split("/");
    if (rest.length === 0) {
      if (method === "GET" && what === "status" && id === "") {
        return status();
      }
      if ((method === "PUT" || method === "DELETE") && what === "providers" && part === "key") {
        return saveKey(id, method, request);
      }
      if (method === "GET" && what === "flights" && part === undefined) {
        requireForm(CALL_SIGN_PATTERN, id);
        return answered(`flight ${id}`, () => flight(id));
      }
      if (method === "GET" && what === "aircraft" && part === "track") {
        requireForm(AIRCRAFT_PATTERN, id);
        return answered(`track ${id}`, () => track(id));
      }
    }
    throw new RelayError("notFound");
  }

  return async (request) => {
    try {
      return { status: 200, body: { relay: RELAY_VERSION, ...(await route(request)) } };
    } catch (error) {
      const problem: RelayProblem =
        error instanceof RelayError ? { code: error.code, ...error.details } : { code: "unreachable" };
      return {
        status: STATUS_OF_PROBLEM[problem.code],
        body: { relay: RELAY_VERSION, problem },
      };
    }
  };
}

/** Another website open in the same browser cannot send the header, and is of another origin. */
function requireOwnPage({ headers }: RelayRequest): void {
  const { origin, host } = headers;
  let sameOrigin = origin === undefined;
  if (typeof origin === "string") {
    try {
      sameOrigin = new URL(origin).host === host;
    } catch {
      sameOrigin = false;
    }
  }
  if (headers[RELAY_HEADER] === undefined || !sameOrigin) {
    throw new RelayError("forbidden");
  }
}

function requireForm(pattern: RegExp, value: string): void {
  if (!pattern.test(value)) {
    throw new RelayError("badRequest");
  }
}

function readKey({ body }: RelayRequest): string {
  let apiKey: unknown;
  try {
    apiKey = (JSON.parse(body) as { apiKey?: unknown } | null)?.apiKey;
  } catch {
    apiKey = undefined;
  }
  if (typeof apiKey !== "string" || !API_KEY_PATTERN.test(apiKey)) {
    throw new RelayError("badRequest");
  }
  return apiKey;
}
