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
import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createKeyStore, type KeyStore } from "./keyStore";
import { createRelay, type Relay, type RelayRequest, type RelayResponse } from "./relay";

const KEY = "a-secret-key-1234";
const NOW = Date.parse("2026-12-30T21:35:00Z");

const FLIGHT = {
  now: NOW,
  ac: [
    {
      hex: "3c6704",
      flight: "DLH401  ",
      r: "D-AIXD",
      t: "A359",
      alt_baro: 41000,
      gs: 518,
      track: 89.7,
      baro_rate: 64,
      lat: 51.3,
      lon: -4.4,
      seen_pos: 2,
    },
  ],
};

function memoryKeys(initial: string | null = null): KeyStore {
  let key = initial;
  return {
    apiKey: () => Promise.resolve(key),
    setApiKey: (_provider, next) => {
      key = next;
      return Promise.resolve();
    },
  };
}

const json = (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init);

describe("relay", () => {
  let nowMs = NOW;
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
  let relay: Relay;

  function ask(url: string, change: Partial<RelayRequest> = {}): Promise<RelayResponse> {
    return relay({
      method: "GET",
      url,
      headers: { host: "wall:1420", "x-libration": "1" },
      body: "",
      ...change,
    });
  }

  beforeEach(() => {
    nowMs = NOW;
    fetch.mockReset().mockImplementation(() => Promise.resolve(json(FLIGHT)));
    relay = createRelay({ keys: memoryKeys(), fetch, now: () => nowMs });
  });

  it("answers where a flight is, without the provider's own words", async () => {
    fetch.mockResolvedValue(
      json(FLIGHT, {
        headers: {
          "x-ratelimit-limit": "500, 500;w=86400",
          "x-ratelimit-remaining": "497",
          "x-ratelimit-reset": "60",
        },
      }),
    );
    expect(await ask("/relay/flights/DLH401")).toEqual({
      status: 200,
      body: {
        relay: 1,
        provider: "adsbLol",
        flight: {
          aircraft: "3c6704",
          callSign: "DLH401",
          registration: "D-AIXD",
          typeCode: "A359",
          fix: {
            atMs: NOW - 2000,
            lonDeg: -4.4,
            latDeg: 51.3,
            onGround: false,
            altitudeFt: 41000,
            speedKt: 518,
            headingDeg: 89.7,
            climbFtMin: 64,
          },
        },
        quota: { left: 497, limit: 500, resetsAtMs: NOW + 60_000 },
      },
    });
    expect(fetch.mock.calls[0]![0]).toBe("https://api.adsb.lol/v2/callsign/DLH401");
  });

  it("answers null when nobody hears the flight, and for another's call sign", async () => {
    fetch.mockResolvedValueOnce(json({ now: NOW, ac: [] }));
    expect((await ask("/relay/flights/DLH402")).body).toMatchObject({ flight: null });
    expect((await ask("/relay/flights/DLH4")).body).toMatchObject({ flight: null });
  });

  it("asks the provider once for several screens, and again later", async () => {
    await Promise.all([ask("/relay/flights/DLH401"), ask("/relay/flights/DLH401")]);
    expect(fetch).toHaveBeenCalledTimes(1);
    nowMs += 20_000;
    await ask("/relay/flights/DLH401");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("stops asking once the day's allowance is used up, until it is renewed", async () => {
    fetch.mockResolvedValueOnce(json({}, { status: 429, headers: { "retry-after": "3600" } }));
    const refused = {
      status: 429,
      body: {
        relay: 1,
        problem: { code: "quota", provider: "adsbLol", retryAtMs: NOW + 3_600_000 },
      },
    };
    expect(await ask("/relay/flights/DLH401")).toEqual(refused);
    expect(await ask("/relay/flights/BAW117")).toEqual(refused);
    expect(fetch).toHaveBeenCalledTimes(1);
    nowMs += 3_600_000;
    expect((await ask("/relay/flights/DLH401")).status).toBe(200);
  });

  it.each([
    [() => Promise.reject(new TypeError("fetch failed")), "unreachable"],
    [() => Promise.resolve(json({}, { status: 500 })), "unreachable"],
    [() => Promise.resolve(new Response("<html>")), "unreachable"],
    [() => Promise.resolve(json({}, { status: 401 })), "keyRefused"],
  ])("says what went wrong, and asks again the next time", async (answer, code) => {
    fetch.mockImplementationOnce(answer);
    expect((await ask("/relay/flights/DLH401")).body).toMatchObject({ problem: { code } });
    expect((await ask("/relay/flights/DLH401")).status).toBe(200);
  });

  it.each([
    [{ headers: { host: "wall:1420" } }],
    [{ headers: { host: "wall:1420", "x-libration": "1", origin: "https://elsewhere.example" } }],
    [{ headers: { host: "wall:1420", "x-libration": "1", origin: "null" } }],
  ])("refuses other pages", async (change) => {
    expect((await ask("/relay/flights/DLH401", change)).body).toMatchObject({
      problem: { code: "forbidden" },
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers its own page when the browser names the origin", async () => {
    const headers = { host: "wall:1420", "x-libration": "1", origin: "http://wall:1420" };
    expect((await ask("/relay/status", { headers })).status).toBe(200);
  });

  it.each([
    "/relay/flights/DLH401%2F..%2F..",
    "/relay/flights/dlh401",
    "/relay/flights/",
    "/relay/aircraft/../track",
    "/relay/aircraft/3c6704/track/more",
    "/relay/https://elsewhere.example",
    "/relay/constructor",
  ])("asks providers nothing for %s", async (url) => {
    expect((await ask(url)).status).toBeGreaterThanOrEqual(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uses a key for its provider only and never gives it back", async () => {
    const answers = [
      await ask("/relay/providers/adsbLol/key", {
        method: "PUT",
        body: JSON.stringify({ apiKey: KEY }),
      }),
      await ask("/relay/status"),
      await ask("/relay/flights/DLH401"),
    ];
    expect(answers[1]!.body).toEqual({ relay: 1, providers: [{ id: "adsbLol", hasKey: true }] });
    expect(JSON.stringify(answers)).not.toContain(KEY);
    expect(fetch.mock.calls[0]![1]).toMatchObject({
      headers: { "x-api-key": KEY },
      redirect: "error",
    });

    await ask("/relay/providers/adsbLol/key", { method: "DELETE" });
    expect((await ask("/relay/status")).body).toMatchObject({
      providers: [{ hasKey: false }],
    });
  });

  it.each([
    ["adsbLol", JSON.stringify({ apiKey: "two\r\nlines-of-text" }), 400],
    ["adsbLol", JSON.stringify({ apiKey: "" }), 400],
    ["adsbLol", "null", 400],
    ["adsbLol", "{", 400],
    ["__proto__", JSON.stringify({ apiKey: KEY }), 404],
  ])("does not keep a wrong key", async (id, body, status) => {
    expect((await ask(`/relay/providers/${id}/key`, { method: "PUT", body })).status).toBe(status);
    expect((await ask("/relay/status")).body).toMatchObject({ providers: [{ hasKey: false }] });
  });
});

describe("relay track", () => {
  const START = NOW / 1000 - 40_000;

  async function track(trace: readonly unknown[]) {
    const relay = createRelay({
      keys: memoryKeys(),
      fetch: () => Promise.resolve(json({ desc: "AIRBUS A-350-900", timestamp: START, trace })),
    });
    const answer = await relay({
      method: "GET",
      url: "/relay/aircraft/3c6704/track",
      headers: { "x-libration": "1" },
      body: "",
    });
    return answer.body as { typeName: string; points: { atMs: number; onGround: boolean }[] };
  }
  const row = (offset: number, lat: number, alt: number | "ground", flags = 0) => [
    offset,
    lat,
    10,
    alt,
    0,
    0,
    flags,
  ];
  const offsets = (answer: { points: { atMs: number }[] }) =>
    answer.points.map((p) => p.atMs / 1000 - START);

  it("begins at the runway of the current leg", async () => {
    const answer = await track([
      row(0, 40, 9000),
      row(100, 41, "ground"),
      row(200, 41, "ground", 2),
      row(300, 41.01, "ground"),
      row(400, 41.02, 300),
      row(500, 42, 30_000),
    ]);
    expect(answer.typeName).toBe("AIRBUS A-350-900");
    expect(offsets(answer)).toEqual([300, 400, 500]);
    expect(answer.points[0]!.onGround).toBe(true);
  });

  it("keeps a leg whole when the aircraft is first heard again just before it lands", async () => {
    const answer = await track([
      row(0, 40, "ground"),
      row(100, 41, 30_000),
      row(9000, 50, 500, 2),
      row(9100, 50.1, "ground"),
      row(9200, 50.11, "ground"),
    ]);
    expect(offsets(answer)).toEqual([0, 100, 9000, 9100]);
  });

  it("shows no old leg while the aircraft waits for its next flight", async () => {
    const answer = await track([
      row(0, 40, "ground"),
      row(100, 41, 30_000),
      row(200, 42, "ground"),
      row(5000, 42, "ground", 2),
      row(5100, 42.01, "ground"),
    ]);
    expect(offsets(answer)).toEqual([5100]);
  });

  it("is empty when there is none", async () => {
    expect((await track([null, [1, 95, 0, 0]])).points).toEqual([]);
  });
});

describe("key store", () => {
  it("keeps keys in a file only the user can read, and leaves other keys alone", async () => {
    const path = join(await mkdtemp(join(tmpdir(), "libration-keys-")), "config", "keys.json");
    const store = createKeyStore(path);
    expect(await store.apiKey("adsbLol")).toBeNull();
    await store.setApiKey("adsbLol", KEY);
    expect(await createKeyStore(path).apiKey("adsbLol")).toBe(KEY);
    expect((await stat(path)).mode & 0o777).toBe(0o600);

    await writeFile(path, JSON.stringify({ adsbLol: { apiKey: KEY }, later: { id: "me" } }));
    await store.setApiKey("adsbLol", null);
    expect(JSON.parse(await readFile(path, "utf8"))).toEqual({ later: { id: "me" } });
  });

  it("does not write over a file it cannot read", async () => {
    const path = join(await mkdtemp(join(tmpdir(), "libration-keys-")), "keys.json");
    await writeFile(path, "not json");
    await expect(createKeyStore(path).setApiKey("adsbLol", KEY)).rejects.toMatchObject({
      code: "storage",
    });
    expect(await readFile(path, "utf8")).toBe("not json");
  });
});
