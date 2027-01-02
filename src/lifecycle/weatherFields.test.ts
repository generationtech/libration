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
import { GAP } from "../core/numberField";
import {
  createWeatherFieldLoader,
  CURRENT_FORECASTS_FROM_MS,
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

  it("has files of their own for the waves", () => {
    const file = (run: number) => forecastFileUrl(run, run + 3 * HOUR, true).split("/0p25/")[1];
    expect(file(Date.UTC(2026, 11, 31, 12))).toBe("wave/20261231120000-3h-wave-fc");
    expect(file(Date.UTC(2025, 0, 2, 6))).toBe("scwv/20250102060000-3h-scwv-fc");
    expect(file(Date.UTC(2026, 4, 12, 6))).toBe("wave/20260512060000-3h-wave-fc");
  });
});

describe("the index of a file", () => {
  it("tells where the fields are, near the ground and at a height, and passes over what it cannot read", () => {
    const index = readForecastIndex(
      [
        '{"param": "t", "levtype": "pl", "levelist": "500", "_offset": 0, "_length": 5}',
        '{"param": "2t", "levtype": "sfc", "_offset": 5, "_length": 7}',
        '{"param": "msl", "levtype": "sfc", "_offset": "12", "_length": 7}',
        "",
      ].join("\n"),
    );
    expect([...index]).toEqual([
      ["t:500", { offset: 0, length: 5 }],
      ["2t", { offset: 5, length: 7 }],
    ]);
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
  const request = { names: ["airTemperature"], atMs: Date.UTC(2027, 0, 1, 18), wallMs: NOW } as const;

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

  /** An index with these names near the ground, each part five bytes long. */
  const indexWith = (...params: string[]) =>
    new Response(
      params
        .map((param, i) => JSON.stringify({ param, levtype: "sfc", _offset: i * 5, _length: 5 }))
        .join("\n"),
      binary,
    );

  it("reads all that belongs together from one forecast, the newest that has it all", async () => {
    const { asked, load } = setup((url) => {
      if (!url.endsWith(".index")) return new Response("no grib", binary);
      return url.includes("20270101120000") ? indexWith("10u") : indexWith("10v", "2t", "10u");
    });
    const wind = { ...request, names: ["windEast", "windNorth"] } as const;
    await expect(load(wind, signal)).rejects.toThrow("not a GRIB2 message");
    expect(asked).toEqual([
      "20270101120000-6h-oper-fc.index",
      "20270101060000-12h-oper-fc.index",
      "20270101060000-12h-oper-fc.grib2 bytes=10-14",
      "20270101060000-12h-oper-fc.grib2 bytes=0-4",
    ]);
  });

  it("reads the gusts of the hours around the time, by either name, and never from the start of a forecast", async () => {
    const { asked, load } = setup((url) =>
      url.endsWith(".index") ? indexWith("10fg3") : new Response("no grib", binary),
    );
    const gusts = { names: ["gust"], atMs: Date.UTC(2026, 11, 31, 11), wallMs: NOW } as const;
    await expect(load(gusts, signal)).rejects.toThrow("not a GRIB2 message");
    // That of 12:00 would be the last one, but has none yet.
    expect(asked).toEqual([
      "20261231060000-6h-oper-fc.index",
      "20261231060000-6h-oper-fc.grib2 bytes=0-4",
    ]);
  });

  it("knows no gusts before the forecasts, and asks nobody for them", async () => {
    const { asked, load } = setup(() => new Response(null, { status: 503 }));
    const gusts = { names: ["gust"], atMs: Date.UTC(2005, 0, 1), wallMs: NOW } as const;
    await expect(load(gusts, signal)).resolves.toBeNull();
    expect(asked).toEqual([]);
  });

  it("reads the height of the jet stream alone out of a file of ERA5", async () => {
    const fieldBytes = 1440 * 721 * 4;
    const head = new Uint8Array(4096);
    head.set([2, 1, 0b00100010, 4]);
    const size = 37 * fieldBytes;
    [size, size, size + 16].forEach((word, i) => new DataView(head.buffer).setUint32(4 + i * 4, word, true));
    const winds = new Uint8Array(new Float32Array(1440 * 721).fill(12.5).buffer);
    const asked: string[] = [];
    const load = createWeatherFieldLoader((url, init) => {
      const range = new Headers(init?.headers).get("range")!;
      asked.push(`${/[uv]_component_of_wind/.exec(url)![0]} ${range}`);
      return Promise.resolve(new Response(range === "bytes=0-4095" ? head : winds, binary));
    });
    const jet = { names: ["jetEast", "jetNorth"], atMs: Date.UTC(1987, 9, 16, 3, 20), wallMs: NOW } as const;
    const found = await load(jet, signal);
    expect(found!.runMs).toBeNull();
    expect(found!.fields.map(({ step, values }) => step * values[0]!)).toEqual([12.5, 12.5]);
    const start = 16 + 16 * fieldBytes;
    const part = `bytes=${start}-${start + fieldBytes - 1}`;
    expect(asked.sort()).toEqual([
      "u_component_of_wind bytes=0-4095",
      `u_component_of_wind ${part}`,
      "v_component_of_wind bytes=0-4095",
      `v_component_of_wind ${part}`,
    ]);
    await load(jet, signal);
    expect(asked).toHaveLength(4);
  });

  it("reads the waves from files of their own, and the currents from that of the weather", async () => {
    const { asked, load } = setup((url) =>
      url.endsWith(".index") ? indexWith("mwd", "swh", "svn", "sve") : new Response("no grib", binary),
    );
    const names = [["waveHeight", "waveDirection"], ["currentEast", "currentNorth"]] as const;
    for (const pair of names) {
      await expect(load({ ...request, names: pair }, signal)).rejects.toThrow("not a GRIB2 message");
    }
    expect(asked).toEqual([
      "20270101120000-6h-wave-fc.index",
      "20270101120000-6h-wave-fc.grib2 bytes=5-9",
      "20270101120000-6h-wave-fc.grib2 bytes=0-4",
      "20270101120000-6h-oper-fc.index",
      "20270101120000-6h-oper-fc.grib2 bytes=15-19",
      "20270101120000-6h-oper-fc.grib2 bytes=10-14",
    ]);
  });

  /** A whole field of the past with one number everywhere, as it is packed when it cannot be made smaller. */
  const pastField = (value: number) => {
    const numbers = new Uint8Array(new Float32Array(1440 * 721).fill(value).buffer);
    const bytes = new Uint8Array(16 + numbers.length);
    bytes.set([2, 1, 0b00100010, 4]);
    [numbers.length, numbers.length, bytes.length].forEach((word, i) =>
      new DataView(bytes.buffer).setUint32(4 + i * 4, word, true),
    );
    bytes.set(numbers, 16);
    return new Response(bytes, binary);
  };

  it("reads the waves before the forecasts from ERA5, with gaps on land", async () => {
    const { asked, load } = setup((url) => pastField(url.includes("direction") ? 270 : NaN));
    const waves = { names: ["waveHeight", "waveDirection"], atMs: Date.UTC(1987, 9, 16, 3), wallMs: NOW } as const;
    const found = await load(waves, signal);
    expect(found!.fields.map(({ values }) => values[0])).toEqual([GAP, 2700]);
    expect(found!.runMs).toBeNull();
    expect(asked.map((url) => url.split("%2F")[2])).toEqual([
      "significant_height_of_combined_wind_waves_and_swell",
      "mean_wave_direction",
    ]);
  });

  it("reads the currents before the forecasts once for a day, and has none in between", async () => {
    const urls: string[] = [];
    const load = createWeatherFieldLoader((url) => {
      urls.push(url);
      return Promise.resolve(pastField(url.includes("/uo/") ? 0.5 : -0.25));
    });
    const at = (atMs: number) =>
      load({ names: ["currentEast", "currentNorth"], atMs, wallMs: NOW }, signal);
    const found = await at(Date.UTC(2005, 7, 29, 12));
    expect(found!.fields.map(({ step, values }) => step * values[0]!)).toEqual([0.5, -0.25]);
    await at(Date.UTC(2005, 7, 29, 18));
    expect(urls.map((url) => url.split("/0p25/").pop()!.split("res=0p25/").pop())).toEqual([
      "uo/4623.0.0.0",
      "vo/4623.0.0.0",
    ]);
    await expect(at(Date.UTC(2024, 0, 20))).resolves.toBeNull();
    expect(urls).toHaveLength(2);
    expect(CURRENT_FORECASTS_FROM_MS).toBeGreaterThan(FORECASTS_FROM_MS);
  });

  it("fails when the files cannot be reached", async () => {
    const { load } = setup(() => new Response(null, { status: 503 }));
    await expect(load(request, signal)).rejects.toThrow();
  });
});
