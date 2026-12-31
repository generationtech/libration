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
 * The relay (ADR 0056, ADR 0058): answers the page's questions about flights from the providers. A
 * visitor's key comes with each request and is kept nowhere. Knows nothing of HTTP servers;
 * `relayMiddleware.ts` connects it to one.
 */

import { createHash } from "node:crypto";
import {
  AIRCRAFT_PATTERN,
  API_KEY_PATTERN,
  CALL_SIGN_PATTERN,
  FLIGHT_PROVIDER_IDS,
  RELAY_HEADER,
  RELAY_PATH,
  RELAY_VERSION,
  isFlightProviderId,
  type FlightProviderId,
  type RelayAllAircraftAnswer,
  type RelayFlightAnswer,
  type RelayProblem,
  type RelayProblemCode,
  type RelayQuota,
  type RelayStatus,
  type RelayTrackAnswer,
} from "../../src/relay/relayApi";
import { findAdsbLolFlight, findAdsbLolTrack } from "./adsbLol";
import { createOpenSky } from "./openSky";
import { RelayError, type Fetch } from "./providerAnswer";
import { keyCookie, readKeyCookie } from "./visitorKeys";
import { createVisitorLimit } from "./visitorLimit";

export type RelayRequest = {
  readonly method: string;
  /** Path and query, starting with the relay's path. */
  readonly url: string;
  readonly headers: Readonly<Record<string, string | readonly string[] | undefined>>;
  readonly body: string;
  /** Tells visitors of a public site apart. */
  readonly visitor: string;
};

export type RelayResponse = {
  readonly status: number;
  readonly body: object;
  readonly cookie?: string;
};

export type Relay = (request: RelayRequest) => Promise<RelayResponse>;

/** A site for people who do not know each other. Without it the relay serves one household. */
export type PublicSite = {
  /** Where the site is, such as `https://example.org`. */
  readonly origin: string;
  /** Each visitor's share of the allowance that a provider gives this server, for a day. */
  readonly lookupsWithoutKey: number;
  /** Whether visitors may use their OpenSky accounts here, which the host settles with OpenSky first (ADR 0060). */
  readonly offersOpenSky: boolean;
};

/** Several screens in one house ask about the same flight at about the same time. */
const ANSWER_KEPT_MS = 15_000;
/** Visitors of a public site who have no key share answers for longer, as they share an allowance. */
const SHARED_ANSWER_KEPT_MS = 60_000;
const MAX_KEPT_ANSWERS = 200;
/**
 * The page asks for all aircraft every two minutes. Kept for nearly as long, one account can be on any number of
 * screens for the price of one.
 */
const ALL_AIRCRAFT_KEPT_MS = 110_000;
/** Each is about a megabyte. */
const MAX_KEPT_ALL_AIRCRAFT = 20;
const MAX_KEPT_REFUSALS = 1000;
/** The app itself makes a handful at most when a flight is looked up, then one in two minutes. */
const REQUESTS_A_MINUTE = 60;
const MAX_QUESTIONS_AT_ONCE = 20;
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

const STATUS_OF_PROBLEM: Record<RelayProblemCode, number> = {
  badRequest: 400,
  forbidden: 403,
  keyNeeded: 403,
  notOffered: 403,
  notFound: 404,
  quota: 429,
  tooMany: 429,
  // Not 502 or 503, whose answers some proxies replace with a page of their own.
  keyRefused: 424,
  unreachable: 424,
};

type Answer = RelayFlightAnswer | RelayTrackAnswer;
type Kept<T> = Map<string, { readonly atMs: number; readonly answer: Promise<T> }>;

export function createRelay(options: {
  readonly fetch: Fetch;
  readonly now?: () => number;
  readonly site?: PublicSite;
}): Relay {
  const { fetch, site } = options;
  const now = options.now ?? Date.now;
  const kept: Kept<Answer> = new Map();
  const keptAllAircraft: Kept<RelayAllAircraftAnswer> = new Map();
  const openSky = createOpenSky({ fetch, now });
  const providers = FLIGHT_PROVIDER_IDS.filter((id) => id !== "openSky" || site?.offersOpenSky !== false);
  /** Whose allowance is used up. */
  const refusals = new Map<string, { readonly error: RelayError; readonly untilMs: number }>();
  const requests = site && createVisitorLimit(REQUESTS_A_MINUTE, MINUTE_MS, now);
  const shares = site && createVisitorLimit(site.lookupsWithoutKey, DAY_MS, now);
  let questionsAtOnce = 0;

  function status(hasKey: (id: FlightProviderId) => boolean): RelayStatus {
    return {
      providers: providers.map((id) => ({ id, hasKey: hasKey(id) })),
      lookupsWithoutKey: site?.lookupsWithoutKey ?? null,
    };
  }

  async function saveKey(id: string, request: RelayRequest): Promise<RelayResponse> {
    if (!isFlightProviderId(id)) {
      throw new RelayError("notFound");
    }
    if (!providers.includes(id)) {
      throw new RelayError("notOffered", { provider: id });
    }
    const apiKey = request.method === "DELETE" ? null : readKey(request);
    const { headers } = request;
    if (id === "openSky" && apiKey !== null) {
      await counted(() => openSky.signIn(apiKey));
    }
    const isSecure = String(site?.origin ?? headers.origin).startsWith("https:");
    return {
      status: 200,
      body: status((other) =>
        other === id ? apiKey !== null : readKeyCookie(headers.cookie, other) !== null,
      ),
      cookie: keyCookie(id, apiKey, isSecure),
    };
  }

  /** What is asked with a key is answered to whoever has that key, and to nobody else. */
  async function lookup(
    question: string,
    request: RelayRequest,
    ask: (apiKey: string | null) => Promise<Answer>,
  ): Promise<Answer> {
    const apiKey = readKeyCookie(request.headers.cookie, "adsbLol");
    const asker = apiKey === null ? "" : hashOf(apiKey);
    const share = apiKey === null ? shares : undefined;
    if (share?.limit === 0) {
      throw new RelayError("keyNeeded");
    }
    const keptMs = share ? SHARED_ANSWER_KEPT_MS : ANSWER_KEPT_MS;
    const known = kept.get(`${asker} ${question}`);
    const answer = await (known && now() - known.atMs < keptMs
      ? known.answer
      : askOnce(kept, MAX_KEPT_ANSWERS, `${asker} ${question}`, asker, () => {
          if (share && !share.take(request.visitor)) {
            throw new RelayError("quota", { provider: "adsbLol", retryAtMs: share.renewsAtMs() });
          }
          return ask(apiKey);
        }));
    return share ? { ...answer, quota: quotaOfShare(answer.quota, share.left(request.visitor)) } : answer;
  }

  function allAircraft({ headers }: RelayRequest): Promise<RelayAllAircraftAnswer> {
    if (!providers.includes("openSky")) {
      throw new RelayError("notOffered", { provider: "openSky" });
    }
    const key = readKeyCookie(headers.cookie, "openSky");
    if (key === null) {
      throw new RelayError("keyNeeded", { provider: "openSky" });
    }
    const asker = `openSky ${hashOf(key)}`;
    const known = keptAllAircraft.get(asker);
    return known && now() - known.atMs < ALL_AIRCRAFT_KEPT_MS
      ? known.answer
      : askOnce(keptAllAircraft, MAX_KEPT_ALL_AIRCRAFT, asker, asker, () => openSky.allAircraft(key));
  }

  function quotaOfShare(provider: RelayQuota | null, left: number): RelayQuota {
    return {
      left: Math.min(left, provider?.left ?? left),
      limit: shares!.limit,
      resetsAtMs: shares!.renewsAtMs(),
    };
  }

  /** One question to a provider at a time, and none while the asker's allowance is known to be used up. */
  function askOnce<T>(
    answers: Kept<T>,
    most: number,
    name: string,
    asker: string,
    ask: () => Promise<T>,
  ): Promise<T> {
    const refusal = refusals.get(asker);
    if (refusal && now() < refusal.untilMs) {
      throw refusal.error;
    }
    const answer = counted(ask);
    keep(answers, name, { atMs: now(), answer }, most);
    answer.catch((error: unknown) => {
      if (answers.get(name)?.answer === answer) {
        answers.delete(name);
      }
      if (error instanceof RelayError && error.details.retryAtMs !== undefined) {
        keep(refusals, asker, { error, untilMs: error.details.retryAtMs }, MAX_KEPT_REFUSALS);
      }
    });
    return answer;
  }

  function counted<T>(ask: () => Promise<T>): Promise<T> {
    if (questionsAtOnce >= MAX_QUESTIONS_AT_ONCE) {
      throw new RelayError("tooMany");
    }
    questionsAtOnce++;
    return ask().finally(() => questionsAtOnce--);
  }

  async function route(request: RelayRequest): Promise<RelayResponse> {
    requireOwnPage(request, site);
    if (requests && !requests.take(request.visitor)) {
      throw new RelayError("tooMany");
    }
    const { method, headers } = request;
    const [what, id = "", part, ...rest] = request.url
      .split("?")[0]!
      .slice(RELAY_PATH.length + 1)
      .split("/");
    if (rest.length === 0) {
      if (method === "GET" && what === "status" && id === "") {
        return ok(status((provider) => readKeyCookie(headers.cookie, provider) !== null));
      }
      if ((method === "PUT" || method === "DELETE") && what === "providers" && part === "key") {
        return await saveKey(id, request);
      }
      if (method === "GET" && what === "flights" && part === undefined) {
        requireForm(CALL_SIGN_PATTERN, id);
        return ok(
          await lookup(`flight ${id}`, request, async (apiKey) => ({
            provider: "adsbLol",
            ...(await findAdsbLolFlight(id, { apiKey, fetch, nowMs: now() })),
          })),
        );
      }
      if (method === "GET" && what === "aircraft" && id === "" && part === undefined) {
        return ok(await allAircraft(request));
      }
      if (method === "GET" && what === "aircraft" && part === "track") {
        requireForm(AIRCRAFT_PATTERN, id);
        return ok(
          await lookup(`track ${id}`, request, async (apiKey) => ({
            provider: "adsbLol",
            ...(await findAdsbLolTrack(id, { apiKey, fetch, nowMs: now() })),
          })),
        );
      }
    }
    throw new RelayError("notFound");
  }

  return async (request) => {
    try {
      const answer = await route(request);
      return { ...answer, body: { relay: RELAY_VERSION, ...answer.body } };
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

const hashOf = (key: string): string => createHash("sha256").update(key).digest("base64");

const ok = (body: object): RelayResponse => ({ status: 200, body });

/** Keeps the newest. */
function keep<T>(map: Map<string, T>, name: string, value: T, most: number): void {
  map.delete(name);
  map.set(name, value);
  if (map.size > most) {
    map.delete(map.keys().next().value!);
  }
}

/** Another website open in the same browser cannot send the header, and is of another origin. */
function requireOwnPage({ headers }: RelayRequest, site: PublicSite | undefined): void {
  const { origin, host } = headers;
  let sameOrigin = origin === undefined;
  if (typeof origin === "string") {
    try {
      sameOrigin = site ? origin === site.origin : new URL(origin).host === host;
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
