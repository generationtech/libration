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
import { beforeEach, describe, expect, it, vi } from "vitest";
import { keyOfApiClient } from "../../src/relay/relayApi";
import { readOpenSkyStates } from "./openSky";
import { createRelay, type PublicSite, type RelayRequest, type RelayResponse } from "./relay";

const NOW = Date.parse("2026-12-31T12:00:00Z");
const SECONDS = NOW / 1000;
const MINUTE_MS = 60_000;

/** Made up, in the form of OpenSky's documentation. */
function state(change: Record<number, unknown> = {}): unknown[] {
  const row: unknown[] = [
    "3c6704", "DLH401  ", "Germany", SECONDS - 4, SECONDS - 1, -4.412345, 51.312345, 10668, false, 250, 89.7, 1.5,
    null, 10700, "1000", false, 0, 6,
  ];
  for (const [at, value] of Object.entries(change)) {
    row[Number(at)] = value;
  }
  return row;
}

const json = (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init);
const cookieOf = (id: string, secret = "secret-of-it") =>
  `libration-key-openSky=${encodeURIComponent(keyOfApiClient(id, secret)!)}`;

describe("all aircraft from OpenSky", () => {
  let nowMs = NOW;
  let tokens = 0;
  let states: () => Response;
  const signIns = vi.fn<(form: Record<string, string>) => Response>();
  const asked = vi.fn<(authorization: string) => void>();
  const fetch = vi.fn((url: string, init: RequestInit) => {
    if (new URL(url).host === "auth.opensky-network.org") {
      expect(init.method).toBe("POST");
      return Promise.resolve(signIns(Object.fromEntries(init.body as URLSearchParams)));
    }
    expect(url).toBe("https://opensky-network.org/api/states/all?extended=1");
    expect(init.redirect).toBe("error");
    asked((init.headers as Record<string, string>).authorization!);
    return Promise.resolve(states());
  });

  function visitors(site?: PublicSite) {
    const relay = createRelay({ fetch, now: () => nowMs, ...(site ? { site } : {}) });
    return (url: string, cookie?: string, change: Partial<RelayRequest> = {}): Promise<RelayResponse> =>
      relay({
        method: "GET",
        url,
        headers: { host: "wall:1420", "x-libration": "1", ...(cookie === undefined ? {} : { cookie }) },
        body: "",
        visitor: "",
        ...change,
      });
  }
  const save = (id: string, secret = "secret-of-it"): [string, undefined, Partial<RelayRequest>] => [
    "/relay/providers/openSky/key",
    undefined,
    { method: "PUT", body: JSON.stringify({ apiKey: keyOfApiClient(id, secret) }) },
  ];

  beforeEach(() => {
    nowMs = NOW;
    tokens = 0;
    fetch.mockClear();
    asked.mockReset();
    signIns.mockReset().mockImplementation(() => json({ access_token: `token-${++tokens}`, expires_in: 1800 }));
    states = () => json({ time: SECONDS, states: [state()] }, { headers: { "x-rate-limit-remaining": "3999" } });
  });

  it("gives each aircraft as a short row in the units of the app", async () => {
    expect(await visitors()("/relay/aircraft", cookieOf("ann"))).toEqual({
      status: 200,
      body: {
        relay: 1,
        provider: "openSky",
        atMs: NOW,
        aircraft: [["3c6704", "DLH401", -4.4123, 51.3123, 35000, 486, 90, 295, 4, 2]],
        asksLeft: 999,
      },
    });
    expect(signIns).toHaveBeenCalledWith({
      grant_type: "client_credentials",
      client_id: "ann",
      client_secret: "secret-of-it",
    });
  });

  it("leaves out what is not in the air, not an aircraft, or in no known place", () => {
    const rows = [
      state(),
      state({ 8: true }),
      state({ 17: 17 }),
      state({ 5: null }),
      state({ 6: 91 }),
      state({ 3: null }),
      state({ 3: SECONDS - 301 }),
      state({ 0: "<b>" }),
      "nonsense",
    ];
    expect(readOpenSkyStates({ time: SECONDS, states: rows }).aircraft).toHaveLength(1);
    expect(readOpenSkyStates({ time: SECONDS, states: null }).aircraft).toEqual([]);
    expect(() => readOpenSkyStates({ error: "x" })).toThrow();
  });

  it("does without what an aircraft does not say", () => {
    const row = state({ 1: null, 7: null, 9: null, 10: null, 11: null, 17: undefined });
    expect(readOpenSkyStates({ time: SECONDS, states: [row] }).aircraft[0]).toEqual([
      "3c6704", null, -4.4123, 51.3123, 35105, null, null, null, 4, 0,
    ]);
    expect(readOpenSkyStates({ time: SECONDS, states: [state({ 1: "<script>" })] }).aircraft[0]![1]).toBeNull();
  });

  it("asks nothing without an account, and says so", async () => {
    expect(await visitors()("/relay/aircraft")).toMatchObject({
      status: 403,
      body: { problem: { code: "keyNeeded", provider: "openSky" } },
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("saves an account only after OpenSky has accepted it", async () => {
    const ask = visitors();
    const saved = await ask(...save("ann"));
    expect(saved.body).toMatchObject({ providers: [{ hasKey: false }, { id: "openSky", hasKey: true }] });
    expect(saved.cookie).toMatch(/^libration-key-openSky=ann%3Asecret-of-it; .*HttpOnly; SameSite=Strict$/);
    expect(JSON.stringify(saved.body)).not.toContain("secret-of-it");

    for (const status of [400, 401]) {
      signIns.mockImplementation(() => json({ error: "invalid_client" }, { status }));
      expect(await ask(...save("bob"))).toEqual({
        status: 424,
        body: { relay: 1, problem: { code: "keyRefused", provider: "openSky" } },
      });
    }
  });

  it("signs in once for as long as that lasts, and again when OpenSky has forgotten it", async () => {
    const ask = visitors();
    await ask(...save("ann"));
    for (let minute = 0; minute <= 28; minute += 2) {
      nowMs = NOW + minute * MINUTE_MS;
      await ask("/relay/aircraft", cookieOf("ann"));
    }
    expect(signIns).toHaveBeenCalledTimes(1);
    nowMs += 2 * MINUTE_MS;
    await ask("/relay/aircraft", cookieOf("ann"));
    expect(signIns).toHaveBeenCalledTimes(2);

    nowMs += 2 * MINUTE_MS;
    const answers = [json({}, { status: 401 }), json({ time: SECONDS, states: [] })];
    states = () => answers.shift()!;
    expect((await ask("/relay/aircraft", cookieOf("ann"))).status).toBe(200);
    expect(asked.mock.calls.slice(-2)).toEqual([["Bearer token-2"], ["Bearer token-3"]]);
  });

  it("asks once in two minutes for all screens with one account, and never answers one with another's", async () => {
    const ask = visitors();
    const [first] = await Promise.all([
      ask("/relay/aircraft", cookieOf("ann")),
      ask("/relay/aircraft", cookieOf("ann")),
    ]);
    nowMs += 100_000;
    expect(await ask("/relay/aircraft", cookieOf("ann"))).toEqual(first);
    expect(asked).toHaveBeenCalledTimes(1);
    await ask("/relay/aircraft", cookieOf("bob"));
    expect(asked).toHaveBeenCalledTimes(2);
    nowMs += 20_000;
    await ask("/relay/aircraft", cookieOf("ann"));
    expect(asked).toHaveBeenCalledTimes(3);
  });

  it("waits as long as OpenSky says when a day's credits are used up, for that account alone", async () => {
    const ask = visitors();
    states = () => json({}, { status: 429, headers: { "x-rate-limit-retry-after-seconds": "3600" } });
    const refused = { status: 429, body: { problem: { code: "quota", retryAtMs: NOW + 3_600_000 } } };
    expect(await ask("/relay/aircraft", cookieOf("ann"))).toMatchObject(refused);
    nowMs += 10 * MINUTE_MS;
    expect(await ask("/relay/aircraft", cookieOf("ann"))).toMatchObject(refused);
    expect(asked).toHaveBeenCalledTimes(1);
    states = () => json({ time: SECONDS, states: [] });
    expect((await ask("/relay/aircraft", cookieOf("bob"))).status).toBe(200);
    // Flights come from another provider.
    expect((await ask("/relay/status", cookieOf("ann"))).status).toBe(200);
  });

  it("is not on a public site whose host has not turned it on", async () => {
    const site = { origin: "https://map.example", lookupsWithoutKey: 5 };
    const without = visitors({ ...site, offersOpenSky: false });
    const problem = { code: "notOffered", provider: "openSky" };
    expect((await without("/relay/status")).body).toMatchObject({ providers: [{ id: "adsbLol" }] });
    expect((await without("/relay/aircraft", cookieOf("ann"))).body).toMatchObject({ problem });
    expect((await without(...save("ann"))).body).toMatchObject({ problem });
    expect(fetch).not.toHaveBeenCalled();
    const withIt = visitors({ ...site, offersOpenSky: true });
    expect((await withIt("/relay/aircraft", cookieOf("ann"))).status).toBe(200);
  });
});
