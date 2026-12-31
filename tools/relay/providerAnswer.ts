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
import type { FlightProviderId, RelayProblemCode, RelayQuota } from "../../src/relay/relayApi";

/** A question that got no answer, in terms the page understands. */
export class RelayError extends Error {
  constructor(
    readonly code: RelayProblemCode,
    readonly details: { readonly provider?: FlightProviderId; readonly retryAtMs?: number } = {},
  ) {
    super(code);
  }
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export type ProviderAnswer = {
  /** Null when the provider says there is no such thing. */
  readonly body: unknown;
  readonly quota: RelayQuota | null;
  readonly headers: Headers;
};

const TIMEOUT_MS = 15_000;
/** The track of a day is about 0.3 MB. */
const MAX_BODY_CHARS = 8_000_000;
/** When a provider refuses without saying for how long. */
const DEFAULT_RETRY_MS = 15 * 60_000;

export async function askProvider(options: {
  readonly provider: FlightProviderId;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly fetch: Fetch;
  readonly nowMs: number;
  /** Sent as a form when there is one. */
  readonly form?: Readonly<Record<string, string>>;
  readonly timeoutMs?: number;
}): Promise<ProviderAnswer> {
  const { provider, nowMs, form, timeoutMs = TIMEOUT_MS } = options;
  let response: Response;
  let text: string;
  try {
    response = await options.fetch(options.url, {
      ...(form ? { method: "POST", body: new URLSearchParams(form) } : {}),
      headers: { accept: "application/json", "user-agent": "flight-relay/1.0", ...options.headers },
      // A redirect would carry the key to an address that is not in this code.
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
    text = await response.text();
  } catch {
    throw new RelayError("unreachable", { provider });
  }
  if (response.status === 429) {
    const seconds =
      headerNumber(response, "retry-after") ??
      headerNumber(response, "x-ratelimit-reset") ??
      headerNumber(response, "x-rate-limit-retry-after-seconds");
    throw new RelayError("quota", {
      provider,
      retryAtMs: nowMs + (seconds === null ? DEFAULT_RETRY_MS : seconds * 1000),
    });
  }
  // 400 is how a sign-in may be refused.
  if (response.status === 401 || response.status === 403 || (form && response.status === 400)) {
    throw new RelayError("keyRefused", { provider });
  }
  const quota = readQuota(response, nowMs);
  if (response.status === 404) {
    return { body: null, quota, headers: response.headers };
  }
  if (!response.ok || text.length > MAX_BODY_CHARS) {
    throw new RelayError("unreachable", { provider });
  }
  try {
    return { body: JSON.parse(text), quota, headers: response.headers };
  } catch {
    throw new RelayError("unreachable", { provider });
  }
}

function readQuota(response: Response, nowMs: number): RelayQuota | null {
  const left = headerNumber(response, "x-ratelimit-remaining");
  const limit = headerNumber(response, "x-ratelimit-limit");
  if (left === null || limit === null) {
    return null;
  }
  const seconds = headerNumber(response, "x-ratelimit-reset");
  return { left, limit, resetsAtMs: seconds === null ? null : nowMs + seconds * 1000 };
}

/** The first number of a header such as `500, 500;w=86400`. */
export function headerNumber(response: { readonly headers: Headers }, name: string): number | null {
  const value = parseInt(response.headers.get(name) ?? "", 10);
  return Number.isFinite(value) && value >= 0 ? value : null;
}
