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
import { mkdir, mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import type { Server } from "node:http";
import { request as ask } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_DATA_ORIGINS } from "./securityHeaders";
import { createSiteServer } from "./server";
import { readSettings } from "./settings";
import { readSiteFiles } from "./siteFiles";
import { visitorOf } from "./visitorOf";

type Got = { status: number; headers: Record<string, string>; body: Buffer };

describe("public server", () => {
  let server: Server;
  const warn = vi.fn();
  const fetch = vi.fn(async () => new Response(JSON.stringify({ now: Date.now(), ac: [] })));

  /** Not `fetch`, which tidies the path before it is sent. */
  function get(path: string, headers: Record<string, string> = {}, method = "GET"): Promise<Got> {
    const { port } = server.address() as AddressInfo;
    return new Promise((resolve, reject) => {
      ask({ port, path, headers, method }, (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            status: response.statusCode!,
            headers: response.headers as Record<string, string>,
            body: Buffer.concat(chunks),
          }),
        );
      })
        .on("error", reject)
        .end();
    });
  }

  beforeEach(async () => {
    warn.mockReset();
    const top = await mkdtemp(join(tmpdir(), "libration-site-"));
    const directory = join(top, "dist");
    await mkdir(join(directory, "assets"), { recursive: true });
    await writeFile(join(top, "secret.js"), "secret");
    await writeFile(join(directory, "index.html"), "<!doctype html>app");
    await writeFile(join(directory, "assets", "zeroes one-1.ttf"), "font ".repeat(100));
    await writeFile(join(directory, "assets", "map-1.webp"), "picture");
    await writeFile(join(directory, "notes.md"), "not for the public");
    server = createSiteServer({
      settings: { origin: "https://map.example", lookupsWithoutKey: 5, proxies: 0, offersOpenSky: true },
      files: await readSiteFiles(directory),
      fetch,
      warn,
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  });
  afterEach(() => new Promise((done) => server.close(done)));

  it("serves the app with its protections", async () => {
    const page = await get("/?view=1");
    expect(page.status).toBe(200);
    expect(page.body.toString()).toBe("<!doctype html>app");
    expect(page.headers).toMatchObject({
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-cache",
      "x-content-type-options": "nosniff",
      "strict-transport-security": "max-age=31536000",
    });
    expect(page.headers["content-security-policy"]).toContain("script-src 'self';");
  });

  it("lets named files be kept for good, and sends them small", async () => {
    const font = await get("/assets/zeroes%20one-1.ttf", { "accept-encoding": "br, gzip" });
    expect(font.headers["cache-control"]).toContain("immutable");
    expect(font.headers["content-encoding"]).toBe("gzip");
    expect(gunzipSync(font.body).toString()).toBe("font ".repeat(100));
    const again = await get("/assets/zeroes%20one-1.ttf", {
      "accept-encoding": "gzip",
      "if-none-match": font.headers.etag!,
    });
    expect([again.status, again.body.length]).toEqual([304, 0]);

    const whole = await get("/assets/zeroes%20one-1.ttf");
    expect(whole.headers["content-encoding"]).toBeUndefined();
    expect(whole.headers.etag).not.toBe(font.headers.etag);
    expect((await get("/assets/map-1.webp")).body.toString()).toBe("picture");
    expect(await get("/assets/map-1.webp", {}, "HEAD")).toMatchObject({
      status: 200,
      headers: { "content-length": "7" },
    });
  });

  it.each(["/../secret.js", "/%2e%2e/secret.js", "/assets/..%2f..%2fsecret.js", "/notes.md", "/%", "/x"])(
    "has nothing at %s",
    async (path) => {
      expect((await get(path)).status).toBe(404);
    },
  );

  it("answers questions about flights, and takes nothing else", async () => {
    const flight = await get("/relay/flights/DLH401", { "x-libration": "1" });
    expect(JSON.parse(flight.body.toString())).toMatchObject({ flight: null, quota: { left: 4 } });
    expect(flight.headers["cache-control"]).toBe("no-store");
    expect((await get("/relay/flights/DLH401")).status).toBe(403);
    expect((await get("/", {}, "POST")).status).toBe(405);
  });

  it("sends the world's aircraft small to a browser that can read that", async () => {
    const row = ["3c6704", "DLH401", "", 1000, 1000, 5, 50, 9000, false, 200, 90, 0];
    const world = { time: 1000, states: Array(200).fill(row), access_token: "token", expires_in: 1800 };
    fetch.mockImplementation(() => Promise.resolve(new Response(JSON.stringify(world))));
    const headers = { "x-libration": "1", cookie: "libration-key-openSky=ann%3Asecret" };
    const whole = await get("/relay/aircraft", headers);
    const small = await get("/relay/aircraft", { ...headers, "accept-encoding": "gzip" });
    expect(small.headers["content-encoding"]).toBe("gzip");
    expect(gunzipSync(small.body).toString()).toBe(whole.body.toString());
    expect(JSON.parse(whole.body.toString()).aircraft).toHaveLength(200);
  });

  it("says once when it is behind a proxy it was not told of", async () => {
    await get("/", { "x-forwarded-for": "203.0.113.9" });
    await get("/", { "x-forwarded-for": "203.0.113.9" });
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("visitorOf", () => {
  const visitor = (remoteAddress: string, passedOn: string | undefined, proxies: number) =>
    visitorOf({ headers: { "x-forwarded-for": passedOn }, socket: { remoteAddress } }, proxies);

  it("believes only what the host's own proxies wrote", () => {
    expect(visitor("198.51.100.1", "203.0.113.9", 0)).toBe("198.51.100.1");
    expect(visitor("10.0.0.1", "made-up, 203.0.113.9", 1)).toBe("203.0.113.9");
    expect(visitor("10.0.0.1", "made-up, 203.0.113.9, 10.0.0.2", 2)).toBe("203.0.113.9");
    expect(visitor("10.0.0.1", undefined, 1)).toBe("10.0.0.1");
  });

  it("takes a household for one visitor", () => {
    expect(visitor("::ffff:203.0.113.9", undefined, 0)).toBe("203.0.113.9");
    expect(visitor("2001:db8:0:7:1:2:3:4", undefined, 0)).toBe("2001:db8:0:7");
    expect(visitor("2001:db8:0:7::9", undefined, 0)).toBe("2001:db8:0:7");
    expect(visitor("2001:db8::9", undefined, 0)).toBe("2001:db8:0:0");
    expect(visitor("::1", undefined, 0)).toBe("0:0:0:0");
  });
});

describe("readSettings", () => {
  it("needs to know where the site is", () => {
    expect(readSettings({ LIBRATION_ORIGIN: "https://map.example/" })).toEqual({
      host: "0.0.0.0",
      port: 8080,
      origin: "https://map.example",
      lookupsWithoutKey: 25,
      proxies: 0,
      offersOpenSky: false,
    });
    for (const LIBRATION_ORIGIN of [undefined, "", "map.example", "ftp://a.b", "https://a.b/map"]) {
      expect(() => readSettings({ LIBRATION_ORIGIN })).toThrow("LIBRATION_ORIGIN");
    }
  });

  it("refuses numbers that are none", () => {
    const env = { LIBRATION_ORIGIN: "https://map.example" };
    expect(() => readSettings({ ...env, LIBRATION_PROXIES: "-1" })).toThrow("LIBRATION_PROXIES");
    expect(() => readSettings({ ...env, PORT: "http" })).toThrow("PORT");
    expect(readSettings({ ...env, LIBRATION_LOOKUPS_WITHOUT_KEY: "0" }).lookupsWithoutKey).toBe(0);
  });

  it("offers OpenSky only when the host says so", () => {
    const env = { LIBRATION_ORIGIN: "https://map.example" };
    expect(readSettings({ ...env, LIBRATION_OPENSKY: "on" }).offersOpenSky).toBe(true);
    expect(() => readSettings({ ...env, LIBRATION_OPENSKY: "yes" })).toThrow("LIBRATION_OPENSKY");
  });
});

describe("content security policy", () => {
  it("allows every place that the lifecycle asks for live data", async () => {
    const directory = join(import.meta.dirname, "../../src/lifecycle");
    const names = (await readdir(directory)).filter((n) => /\.ts$/.test(n) && !/test|fixture/i.test(n));
    const source = (await Promise.all(names.map((n) => readFile(join(directory, n), "utf8"))))
      .join("\n")
      .replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    const asked = new Set(source.match(/https:\/\/[a-z0-9.-]+/g));
    asked.delete("https://wheretheiss.at"); // A link in the credits.
    expect([...asked].sort()).toEqual([...LIVE_DATA_ORIGINS]);
  });
});
