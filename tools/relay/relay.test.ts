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

const json = (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init);

/** What the browser sends back of a cookie it was given. */
const sent = (answer: RelayResponse): string => answer.cookie!.split(";")[0]!;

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
      visitor: "",
      ...change,
    });
  }

  beforeEach(() => {
    nowMs = NOW;
    fetch.mockReset().mockImplementation(() => Promise.resolve(json(FLIGHT)));
    relay = createRelay({ fetch, now: () => nowMs });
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

  it("leaves a key with the browser that gave it, and uses it for its provider only", async () => {
    const own = { host: "wall:1420", "x-libration": "1" };
    const saved = await ask("/relay/providers/adsbLol/key", {
      method: "PUT",
      body: JSON.stringify({ apiKey: KEY }),
    });
    expect(saved.cookie).toBe(
      `libration-key-adsbLol=${encodeURIComponent(KEY)}; Max-Age=34560000; Path=/relay; HttpOnly; SameSite=Strict`,
    );
    const headers = { ...own, cookie: `other=1; ${sent(saved)}` };
    const answers = [
      saved,
      await ask("/relay/status", { headers }),
      await ask("/relay/flights/DLH401", { headers }),
    ].map(({ body }) => body);
    expect(answers.slice(0, 2)).toEqual(
      Array(2).fill({
        relay: 1,
        providers: [
          { id: "adsbLol", hasKey: true },
          { id: "openSky", hasKey: false },
        ],
        lookupsWithoutKey: null,
      }),
    );
    expect(JSON.stringify(answers)).not.toContain(KEY);
    expect(fetch.mock.calls[0]![1]).toMatchObject({
      headers: { "x-api-key": KEY },
      redirect: "error",
    });

    await ask("/relay/flights/DLH401");
    expect(fetch.mock.calls[1]![1].headers).not.toHaveProperty("x-api-key");
    const removed = await ask("/relay/providers/adsbLol/key", { method: "DELETE", headers });
    expect(removed.cookie).toMatch(/^libration-key-adsbLol=; Max-Age=0; Path=\/relay;/);
    expect(removed.body).toMatchObject({ providers: [{ hasKey: false }, { hasKey: false }] });
  });

  it("has a key sent over a safe connection only, once it came over one", async () => {
    const saved = await ask("/relay/providers/adsbLol/key", {
      method: "PUT",
      headers: { host: "wall", "x-libration": "1", origin: "https://wall" },
      body: JSON.stringify({ apiKey: KEY }),
    });
    expect(saved.cookie).toMatch(/; Secure$/);
  });

  it.each(["%", "two%0D%0Alines-of-text", "", "short"])("passes on no key from the cookie %s", async (value) => {
    const headers = { "x-libration": "1", cookie: `libration-key-adsbLol=${value}` };
    expect((await ask("/relay/status", { headers })).body).toMatchObject({
      providers: [{ hasKey: false }, { hasKey: false }],
    });
    await ask("/relay/flights/DLH401", { headers });
    expect(fetch.mock.calls[0]![1].headers).not.toHaveProperty("x-api-key");
  });

  it.each([
    ["adsbLol", JSON.stringify({ apiKey: "two\r\nlines-of-text" }), 400],
    ["adsbLol", JSON.stringify({ apiKey: "" }), 400],
    ["adsbLol", "null", 400],
    ["adsbLol", "{", 400],
    ["__proto__", JSON.stringify({ apiKey: KEY }), 404],
  ])("does not keep a wrong key", async (id, body, status) => {
    const answer = await ask(`/relay/providers/${id}/key`, { method: "PUT", body });
    expect(answer.status).toBe(status);
    expect(answer.cookie).toBeUndefined();
  });
});

describe("relay track", () => {
  const START = NOW / 1000 - 40_000;

  async function track(trace: readonly unknown[]) {
    const relay = createRelay({
      fetch: () => Promise.resolve(json({ desc: "AIRBUS A-350-900", timestamp: START, trace })),
    });
    const answer = await relay({
      method: "GET",
      url: "/relay/aircraft/3c6704/track",
      headers: { "x-libration": "1" },
      body: "",
      visitor: "",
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

describe("relay of a public site", () => {
  const ORIGIN = "https://map.example";
  let nowMs = NOW;
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

  function site(lookupsWithoutKey: number) {
    const relay = createRelay({
      fetch,
      now: () => nowMs,
      site: { origin: ORIGIN, lookupsWithoutKey, offersOpenSky: false },
    });
    return (visitor: string, url: string, key?: string, change: Partial<RelayRequest> = {}) =>
      relay({
        method: "GET",
        url,
        headers: {
          "x-libration": "1",
          ...(key === undefined ? {} : { cookie: `libration-key-adsbLol=${key}` }),
        },
        body: "",
        visitor,
        ...change,
      });
  }
  const headers = { "x-ratelimit-limit": "500", "x-ratelimit-remaining": "400" };
  const TOMORROW = Date.parse("2026-12-31T00:00:00Z");

  beforeEach(() => {
    nowMs = NOW;
    fetch.mockReset().mockImplementation(() => Promise.resolve(json(FLIGHT, { headers })));
  });

  it("gives each visitor without a key a share for the day", async () => {
    const ask = site(2);
    expect((await ask("ann", "/relay/status")).body).toMatchObject({ lookupsWithoutKey: 2 });
    expect((await ask("ann", "/relay/flights/DLH401")).body).toMatchObject({
      quota: { left: 1, limit: 2, resetsAtMs: TOMORROW },
    });
    expect((await ask("ann", "/relay/flights/DLH402")).body).toMatchObject({ quota: { left: 0 } });
    expect(await ask("ann", "/relay/flights/DLH403")).toMatchObject({
      status: 429,
      body: { problem: { code: "quota", retryAtMs: TOMORROW } },
    });
    expect((await ask("bob", "/relay/flights/DLH403")).status).toBe(200);
    nowMs = TOMORROW;
    expect((await ask("ann", "/relay/flights/DLH403")).status).toBe(200);
  });

  it("asks once in a minute for all who watch one flight, and takes it from one share", async () => {
    const ask = site(2);
    await ask("ann", "/relay/flights/DLH401");
    nowMs += 59_000;
    expect((await ask("bob", "/relay/flights/DLH401")).body).toMatchObject({ quota: { left: 2 } });
    expect(fetch).toHaveBeenCalledTimes(1);
    nowMs += 2000;
    await ask("bob", "/relay/flights/DLH401");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps visitors with keys apart from each other and from the shares", async () => {
    const ask = site(1);
    const quotaOf = async (visitor: string, key?: string) =>
      (await ask(visitor, "/relay/flights/DLH401", key)).body;
    expect(await quotaOf("ann", "key-of-ann")).toMatchObject({ quota: { left: 400, limit: 500 } });
    await quotaOf("bob", "key-of-bob");
    await quotaOf("cat");
    expect(fetch.mock.calls.map(([, init]) => (init.headers as Record<string, string>)["x-api-key"])).toEqual([
      "key-of-ann",
      "key-of-bob",
      undefined,
    ]);
    // One whose allowance is used up stops nobody else.
    fetch.mockResolvedValueOnce(json({}, { status: 429, headers: { "retry-after": "3600" } }));
    expect((await ask("ann", "/relay/flights/DLH1", "key-of-ann")).status).toBe(429);
    expect((await ask("ann", "/relay/flights/DLH2", "key-of-ann")).status).toBe(429);
    expect((await ask("bob", "/relay/flights/DLH2", "key-of-bob")).status).toBe(200);
  });

  it("can be for visitors with keys only", async () => {
    const ask = site(0);
    expect((await ask("ann", "/relay/flights/DLH401")).body).toMatchObject({
      problem: { code: "keyNeeded" },
    });
    expect((await ask("ann", "/relay/flights/DLH401", "key-of-ann")).status).toBe(200);
  });

  it("refuses a flood from one visitor, and from all of them", async () => {
    const ask = site(100);
    for (let i = 0; i < 60; i++) {
      await ask("ann", "/relay/status");
    }
    expect((await ask("ann", "/relay/status")).body).toMatchObject({ problem: { code: "tooMany" } });
    expect((await ask("bob", "/relay/status")).status).toBe(200);
    nowMs += 60_000;
    expect((await ask("ann", "/relay/status")).status).toBe(200);

    const waiting: (() => void)[] = [];
    fetch.mockImplementation(() => new Promise((done) => waiting.push(() => done(json(FLIGHT)))));
    const answers = Array.from({ length: 20 }, (_, i) => ask(`v${i}`, `/relay/flights/DLH${i}`));
    expect((await ask("bob", "/relay/flights/DLH99")).body).toMatchObject({
      problem: { code: "tooMany" },
    });
    waiting.forEach((done) => done());
    expect((await Promise.all(answers)).every(({ status }) => status === 200)).toBe(true);
    fetch.mockResolvedValue(json(FLIGHT));
    expect((await ask("bob", "/relay/flights/DLH99")).status).toBe(200);
  });

  it("answers the page of the site and no other, whatever the host is said to be", async () => {
    const ask = site(5);
    const from = async (origin: string) =>
      (
        await ask("ann", "/relay/status", undefined, {
          headers: { "x-libration": "1", host: "elsewhere.example", origin },
        })
      ).status;
    expect(await from(ORIGIN)).toBe(200);
    expect(await from("https://elsewhere.example")).toBe(403);
    expect(await from("http://map.example")).toBe(403);
  });
});
