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
 * A visitor's keys are kept by the visitor's own browser, in cookies that no script can read
 * (ADR 0058). They pass through the relay with each request and are kept nowhere in it.
 */

import { API_KEY_PATTERN, RELAY_PATH, type FlightProviderId } from "../../src/relay/relayApi";

/** The longest that browsers keep a cookie. */
const KEPT_SECONDS = 400 * 86_400;

const cookieName = (provider: FlightProviderId): string => `libration-key-${provider}`;

export function readKeyCookie(cookies: unknown, provider: FlightProviderId): string | null {
  if (typeof cookies !== "string") {
    return null;
  }
  const start = `${cookieName(provider)}=`;
  const cookie = cookies.split("; ").find((c) => c.startsWith(start));
  try {
    const apiKey = decodeURIComponent(cookie?.slice(start.length) ?? "");
    return API_KEY_PATTERN.test(apiKey) ? apiKey : null;
  } catch {
    return null;
  }
}

/** The header that makes the browser keep the key, or forget it when there is none. */
export function keyCookie(
  provider: FlightProviderId,
  apiKey: string | null,
  isSecure: boolean,
): string {
  return [
    `${cookieName(provider)}=${encodeURIComponent(apiKey ?? "")}`,
    `Max-Age=${apiKey === null ? 0 : KEPT_SECONDS}`,
    `Path=${RELAY_PATH}`,
    "HttpOnly",
    "SameSite=Strict",
    ...(isSecure ? ["Secure"] : []),
  ].join("; ");
}
