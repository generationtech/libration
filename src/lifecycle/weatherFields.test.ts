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

import { describe, expect, it } from "vitest";
import {
  createWeatherFieldLoader,
  fieldTimesAround,
  forecastFileUrl,
  forecastRunsFor,
  FORECASTS_FROM_MS,
  readForecastIndex,
  WEATHER_AHEAD_MS,
} from "./weatherFields";

const HOUR = 3_600_000;
const NOW = Date.UTC(2027, 0, 1, 20);
const hour = (ms: number) => new Date(ms).toISOString().slice(0, 13);
const { signal } = new AbortController();

describe("which forecast is read", () => {
  it("is the last one that started before the time, once it is out", () => {
    const past = Date.UTC(2026, 5, 10, 9);
    expect(forecastRunsFor(past, NOW).map(hour)).toEqual(["2026-06-10T06", "2026-06-10T00", "2026-06-09T18"]);
    // At 20:00 that of 12:00 is out, as it takes eight hours; at 19:00 it is not.
    expect(hour(forecastRunsFor(Date.UTC(2027, 0, 1, 21), NOW)[0]!)).toBe("2027-01-01T12");
    expect(hour(forecastRunsFor(Date.UTC(2027, 0, 1, 21), NOW - HOUR)[0]!)).toBe("2027-01-01T06");
  });

  it("is a long one for a time far ahead", () => {
    const ahead = Date.UTC(2027, 0, 8, 0);
    const runs = forecastRunsFor(ahead, NOW);
    expect(runs.map(hour)).toEqual(["2027-01-01T12", "2027-01-01T00", "2026-12-31T12"]);
  });

  it("exists for every time from the first to the last that is promised", () => {
    for (let wallMs = NOW; wallMs < NOW + 24 * HOUR; wallMs += HOUR) {
      for (let at = wallMs - 24 * HOUR; at <= wallMs + WEATHER_AHEAD_MS; at += HOUR) {
        expect(fieldTimesAround(at, wallMs)).not.toBeNull();
      }
    }
    expect(fieldTimesAround(FORECASTS_FROM_MS, NOW)).not.toBeNull();
    expect(fieldTimesAround(FORECASTS_FROM_MS - HOUR, NOW)).toBeNull();
  });

  it("is mixed from the two fields next to the time, which are further apart further ahead", () => {
    const around = (at: number) => fieldTimesAround(at, NOW)!.map(hour);
    expect(around(Date.UTC(2027, 0, 1, 19, 30))).toEqual(["2027-01-01T18", "2027-01-01T21"]);
    expect(around(Date.UTC(2027, 0, 1, 18))).toEqual(["2027-01-01T18", "2027-01-01T18"]);
    expect(around(Date.UTC(2027, 0, 9, 14))).toEqual(["2027-01-09T12", "2027-01-09T18"]);
  });

  it("is found where it was filed at the time", () => {
    const url = (run: number, valid: number) =>
      forecastFileUrl(run, valid).replace("https://storage.googleapis.com/ecmwf-open-data/", "");
    expect(url(Date.UTC(2026, 11, 31, 12), Date.UTC(2027, 0, 1, 3))).toBe(
      "20261231/12z/ifs/0p25/oper/20261231120000-15h-oper-fc",
    );
    expect(url(Date.UTC(2025, 0, 2, 6), Date.UTC(2025, 0, 2, 6))).toBe(
      "20250102/06z/ifs/0p25/scda/20250102060000-0h-scda-fc",
    );
    expect(url(Date.UTC(2026, 4, 12, 6), Date.UTC(2026, 4, 12, 9))).toContain("/oper/");
  });
});

describe("the index of a file", () => {
  it("tells where the fields near the ground are, and passes over the others", () => {
    const index = readForecastIndex(
      [
        '{"param": "t", "levtype": "pl", "levelist": "500", "_offset": 0, "_length": 5}',
        '{"param": "2t", "levtype": "sfc", "_offset": 5, "_length": 7}',
        '{"param": "msl", "levtype": "sfc", "_offset": "12", "_length": 7}',
        "",
      ].join("\n"),
    );
    expect([...index]).toEqual([["2t", { offset: 5, length: 7 }]]);
  });
});

describe("the loader", () => {
  const setup = (answer: (url: string) => Response) => {
    const asked: string[] = [];
    const load = createWeatherFieldLoader((url, init) => {
      const range = new Headers(init?.headers).get("range");
      asked.push(`${url.split("/").pop()!}${range ? ` ${range}` : ""}`);
      return Promise.resolve(answer(url));
    });
    return { asked, load };
  };
  const binary = { headers: { "content-type": "application/octet-stream" } };
  const index = () => new Response('{"param": "2t", "levtype": "sfc", "_offset": 5, "_length": 7}', binary);
  const request = { kind: "airTemperature", atMs: Date.UTC(2027, 0, 1, 18), wallMs: NOW } as const;

  it("turns to the forecast before when one is late, and says so when there is none", async () => {
    const { asked, load } = setup(() => new Response(null, { status: 404 }));
    await expect(load(request, signal)).resolves.toBeNull();
    expect(asked).toEqual([
      "20270101120000-6h-oper-fc.index",
      "20270101060000-12h-oper-fc.index",
      "20270101000000-18h-oper-fc.index",
    ]);
  });

  it("reads only the part of the file that holds the field", async () => {
    const { asked, load } = setup((url) =>
      url.endsWith(".index") ? index() : new Response("no grib", binary),
    );
    await expect(load(request, signal)).rejects.toThrow("not a GRIB2 message");
    expect(asked[1]).toBe("20270101120000-6h-oper-fc.grib2 bytes=5-11");
  });

  it("turns to ERA5 for a time before the forecasts, at the full hour, and to nothing before that", async () => {
    const { asked, load } = setup(() => new Response(null, { status: 404 }));
    const at = (atMs: number) => load({ ...request, atMs }, signal);
    await expect(at(Date.UTC(2005, 7, 29, 12, 40))).resolves.toBeNull();
    expect(asked[0]).toMatch(/2m_temperature%2F926196\.0\.0\?alt=media$/);
    await expect(at(Date.UTC(1939, 11, 31))).resolves.toBeNull();
    expect(asked).toHaveLength(1);
  });

  it("fails when the files cannot be reached", async () => {
    const { load } = setup(() => new Response(null, { status: 503 }));
    await expect(load(request, signal)).rejects.toThrow();
  });
});
