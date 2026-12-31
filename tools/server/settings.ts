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
/** What the person who hosts the server tells it, from the environment. */

export type ServerSettings = {
  readonly host: string;
  readonly port: number;
  /** Where visitors reach the site, as `https://example.org`. */
  readonly origin: string;
  readonly lookupsWithoutKey: number;
  /** How many proxies of the host's own are in front, each of which adds the address it was asked from. */
  readonly proxies: number;
  /** Whether visitors may use their own OpenSky accounts, which OpenSky has to agree to first (ADR 0060). */
  readonly offersOpenSky: boolean;
};

export function readSettings(env: Readonly<Record<string, string | undefined>>): ServerSettings {
  return {
    host: env.HOST || "0.0.0.0",
    port: wholeNumber(env, "PORT", 8080, 65_535),
    origin: readOrigin(env.LIBRATION_ORIGIN),
    lookupsWithoutKey: wholeNumber(env, "LIBRATION_LOOKUPS_WITHOUT_KEY", 25, 100_000),
    proxies: wholeNumber(env, "LIBRATION_PROXIES", 0, 10),
    offersOpenSky: onOrOff(env, "LIBRATION_OPENSKY"),
  };
}

function readOrigin(value: string | undefined): string {
  let url: URL | null = null;
  try {
    url = new URL(value ?? "");
  } catch {
    // Reported below.
  }
  if (!url || !/^https?:$/.test(url.protocol) || url.href !== `${url.origin}/`) {
    throw new Error(
      "LIBRATION_ORIGIN must be the address at which visitors reach the site, such as https://example.org",
    );
  }
  return url.origin;
}

function wholeNumber(
  env: Readonly<Record<string, string | undefined>>,
  name: string,
  otherwise: number,
  most: number,
): number {
  const text = env[name] || String(otherwise);
  const value = Number(text);
  if (!/^\d+$/.test(text) || value > most) {
    throw new Error(`${name} must be a whole number from 0 to ${most}`);
  }
  return value;
}

function onOrOff(env: Readonly<Record<string, string | undefined>>, name: string): boolean {
  const text = env[name] || "off";
  if (text !== "on" && text !== "off") {
    throw new Error(`${name} must be on or off`);
  }
  return text === "on";
}
