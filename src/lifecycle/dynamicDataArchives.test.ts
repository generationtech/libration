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

import type { ColorMapKind } from "../core/colorMaps";
import { gibsSeaSteps } from "./gibsSeaColorMaps";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SatelliteGroupId } from "../core/satellitesPresentation";
import { FLOW_KINDS } from "../core/flow";
import { SATELLITES_SCENARIO_UTC } from "../dev/satellitesScenario";
import recordedSatellites from "../dev/satellitesScenario.json";
import { encodeRgbaPng } from "./cloudsPng";
import { vectorTile } from "./mapboxVectorTile.testkit";
import {
  AIR_TEMPERATURE_SOURCE_ID,
  COLOR_MAP_SOURCE_IDS,
  GLOBAL_CLOUDS_IR_SOURCE_ID,
  PRECIPITATION_SOURCE_ID,
  TRUE_COLOR_CLOUDS_SOURCE_ID,
} from "./dynamicEquirectSourceCatalog";
import {
  armDynamicLifecycleConsumers,
  createDynamicDataLifecycleHost,
} from "./dynamicDataLifecycleHost";
import { FLOODS_SOURCE_ID, USGS_EARTHQUAKES_SOURCE_ID, VOLCANOES_SOURCE_ID } from "./dynamicPointFeaturesSourceCatalog";
import { ISS_ORBITAL_TRACK_SOURCE_ID } from "./dynamicTracksSourceCatalog";
import { ISS_ORIGIN_PROPERTY } from "./issOrbitalTrackAcquisition";
import { satelliteOrbitsUrl } from "./satelliteArchive";
import { AIR_PRESSURE_SOURCE_ID, FLOW_SOURCE_IDS } from "./weatherArchive";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 5, 15, 12);
const quake = (id: string, time: number) => ({
  id,
  geometry: { type: "Point", coordinates: [0, 0] },
  properties: { mag: 5, time },
});
const reply = (...features: unknown[]) =>
  new Response(JSON.stringify({ type: "FeatureCollection", features }), {
    headers: { "content-type": "application/json" },
  });

describe("live data and the archive", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  function setup() {
    const urls: string[] = [];
    let answerArchive = (_url: string): Promise<Response> => Promise.resolve(reply(quake("past", NOW)));
    const host = createDynamicDataLifecycleHost({
      earthquakesLiveFetchFn: (url) => {
        urls.push(url);
        return url.includes("/feed/")
          ? Promise.resolve(reply(quake("live", NOW - HOUR)))
          : answerArchive(url);
      },
    });
    let utcMs = NOW;
    const arm = (liveEnough: boolean, earthquakes = true, earthquakesMaxAgeMs = 24 * HOUR) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes,
        earthquakesMaxAgeMs,
        orbitalTracks: false,
        productTimeLiveEnough: liveEnough,
        followedTime: () => ({ utcMs, speed: 1 }),
      });
    const at = (ms: number) => {
      utcMs = ms;
      const attachment = host.attachForProductInstant(ms, { wallClockUtcMs: Date.now() });
      return {
        ids: attachment.getPreparedPointFeatures(USGS_EARTHQUAKES_SOURCE_ID)?.features.map((f) => f.id),
        status: attachment.getArchiveStatus?.(USGS_EARTHQUAKES_SOURCE_ID),
      };
    };
    return {
      host,
      urls,
      arm,
      at,
      /** The catalogue then lists one earthquake, in the first hour asked for. */
      answerByStart: () => {
        answerArchive = (url) => {
          const start = new URL(url).searchParams.get("starttime") ?? "";
          return Promise.resolve(reply(quake(start.slice(0, 10), Date.parse(`${start}Z`) + HOUR)));
        };
      },
      holdArchive: () => {
        answerArchive = () => new Promise(() => undefined);
      },
    };
  }

  it("uses the feed in the present and the catalogue elsewhere", async () => {
    const { host, urls, arm, at } = setup();
    arm(true);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(at(NOW)).toEqual({ ids: ["live"], status: null });
    expect(urls.some((url) => url.includes("fdsnws"))).toBe(false);

    at(NOW - 5 * 24 * HOUR);
    arm(false);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(at(NOW - 5 * 24 * HOUR)).toEqual({ ids: ["past"], status: "shown" });
    expect(at(NOW + 5 * 24 * HOUR)).toEqual({ ids: undefined, status: "future" });
    host.dispose();
  });

  it("adds up to a month from the catalogue, now and in the past, only while it is shown", async () => {
    const { host, urls, arm, at, answerByStart } = setup();
    const asked = () => urls.filter((url) => url.includes("fdsnws")).length;
    const DAY = 24 * HOUR;
    answerByStart();
    arm(true, true, 7 * DAY);
    at(NOW);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(at(NOW).ids?.slice().sort()).toEqual(["2026-06-08", "live"]);
    expect(asked()).toBe(1);

    arm(true, true, 30 * DAY);
    at(NOW);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(at(NOW).ids?.slice().sort()).toEqual(["2026-05-16", "2026-06-08", "live"]);

    at(NOW - 60 * DAY);
    arm(false, true, 30 * DAY);
    await vi.advanceTimersByTimeAsync(5_000);
    const past = at(NOW - 60 * DAY);
    expect(past.status).toBe("shown");
    expect(past.ids).toEqual(expect.arrayContaining(["2026-03-17", "2026-04-09"]));

    arm(true, true, DAY);
    const before = asked();
    at(NOW + DAY);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(asked()).toBe(before);
    expect(at(NOW).ids).toEqual(["live"]);
    arm(true, false, 30 * DAY);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(asked()).toBe(before);
    host.dispose();
  });

  it("keeps the feed's day of events up while the catalogue loads, but no further back", async () => {
    const { host, arm, at, holdArchive } = setup();
    holdArchive();
    arm(true);
    await vi.advanceTimersByTimeAsync(1_000);
    arm(false);
    expect(at(NOW - 3 * HOUR)).toEqual({ ids: ["live"], status: "loading" });
    expect(at(NOW - 30 * HOUR)).toEqual({ ids: undefined, status: "loading" });
    host.dispose();
  });

  it("reads rain and snow from the archive in the present too, and only while it is on", async () => {
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:rain");
    const urls: string[] = [];
    const png = encodeRgbaPng(2, 2, Uint8Array.from(Array.from({ length: 4 }, () => [0, 118, 78, 255]).flat()));
    const host = createDynamicDataLifecycleHost({
      precipitationFetchFn: (url) => {
        urls.push(url);
        return Promise.resolve(
          url.endsWith(".xml")
            ? new Response(`<Domain>${new Date(NOW - 6 * HOUR).toISOString().slice(0, 19)}Z</Domain>`, {
                headers: { "content-type": "text/xml" },
              })
            : new Response(png as Uint8Array<ArrayBuffer>, { headers: { "content-type": "image/png" } }),
        );
      },
    });
    const arm = (precipitation: boolean) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        precipitation,
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: NOW, speed: 1 }),
      });
    const view = () => host.attachForProductInstant(NOW, { wallClockUtcMs: Date.now() });
    arm(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    arm(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(view().getPreparedEquirectRaster(PRECIPITATION_SOURCE_ID)).toMatchObject({
      src: "blob:rain",
      validTimeMs: NOW - 6 * HOUR,
    });
    expect(view().getArchiveStatus?.(PRECIPITATION_SOURCE_ID)).toBe("shown");
    arm(false);
    expect(view().getPreparedEquirectRaster(PRECIPITATION_SOURCE_ID)).toBeNull();
    host.dispose();
    createObjectURL.mockRestore();
  });

  it("asks for the clouds in true colors only while they are on", async () => {
    const urls: string[] = [];
    const host = createDynamicDataLifecycleHost({
      trueColorCloudsFetchFn: (url) => {
        urls.push(url);
        return Promise.resolve(new Response(null, { status: 404 }));
      },
    });
    const arm = (trueColorClouds: boolean) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        trueColorClouds,
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: NOW, speed: 1 }),
      });
    arm(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    arm(true);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls.length).toBeGreaterThan(0);
    const attachment = host.attachForProductInstant(NOW, { wallClockUtcMs: Date.now() });
    expect(attachment.getPreparedEquirectRaster(TRUE_COLOR_CLOUDS_SOURCE_ID)).toBeNull();
    expect(attachment.getArchiveStatus?.(TRUE_COLOR_CLOUDS_SOURCE_ID)).toBe("missing");
    host.dispose();
  });

  it.each([
    ["temperature", "airTemperature", AIR_TEMPERATURE_SOURCE_ID],
    ["air pressure", "airPressure", AIR_PRESSURE_SOURCE_ID],
    ["wind", "wind", FLOW_SOURCE_IDS.wind],
    ["jet stream", "jetStream", FLOW_SOURCE_IDS.jetStream],
    ["waves", "waves", FLOW_SOURCE_IDS.waves],
    ["sea currents", "seaCurrents", FLOW_SOURCE_IDS.seaCurrents],
  ] as const)("reads the %s from the forecasts, and only while it is on", async (_, kind, sourceId) => {
    const urls: string[] = [];
    const host = createDynamicDataLifecycleHost({
      weatherFetchFn: (url) => {
        urls.push(url);
        return Promise.resolve(new Response(null, { status: 404 }));
      },
    });
    const arm = (isOn: boolean) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        airTemperature: isOn && kind === "airTemperature",
        airPressure: isOn && kind === "airPressure",
        flowKinds: FLOW_KINDS.filter((windKind) => isOn && windKind === kind),
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: NOW, speed: 1 }),
      });
    arm(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    arm(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(new Set(urls.map((url) => new URL(url).host))).toEqual(new Set(["storage.googleapis.com"]));
    const shown = host.attachForProductInstant(NOW, { wallClockUtcMs: Date.now() });
    expect(shown.getArchiveStatus?.(sourceId)).toBe("missing");
    host.dispose();
  });

  it("reads the sea from the archive, each kind only while it is on, and drawn with its numbers", async () => {
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:sea");
    const urls: string[] = [];
    const [color] = [...gibsSeaSteps("seaIce").keys()].slice(90);
    const png = encodeRgbaPng(1, 1, Uint8Array.of(color! >> 16, (color! >> 8) & 255, color! & 255, 255));
    const newestDay = new Date(NOW - 24 * HOUR).toISOString().slice(0, 10);
    const host = createDynamicDataLifecycleHost({
      colorMapFetchFn: (url) => {
        urls.push(url);
        return Promise.resolve(
          url.endsWith(".xml")
            ? new Response(`<Domain>${newestDay}</Domain>`, { headers: { "content-type": "text/xml" } })
            : new Response(png as Uint8Array<ArrayBuffer>, { headers: { "content-type": "image/png" } }),
        );
      },
    });
    const arm = (colorMapKinds: readonly ColorMapKind[]) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        colorMapKinds,
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: NOW, speed: 1 }),
      });
    const iceNow = () =>
      host
        .attachForProductInstant(NOW, { wallClockUtcMs: Date.now() })
        .getPreparedEquirectRaster(COLOR_MAP_SOURCE_IDS.seaIce);
    arm([]);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    arm(["seaIce"]);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.every((url) => url.includes("Sea_Ice_Concentration"))).toBe(true);
    expect(iceNow()).toMatchObject({
      src: "blob:sea",
      validTimeMs: Date.parse(newestDay),
      colorMapGrid: { kind: "seaIce" },
    });
    arm([]);
    expect(iceNow()).toBeNull();
    host.dispose();
    createObjectURL.mockRestore();
  });

  it("reads volcanoes from the list in the present too, and only while they are on", async () => {
    const urls: string[] = [];
    const host = createDynamicDataLifecycleHost({
      volcanoesFetchFn: (url) => {
        urls.push(url);
        const geometry = [{ date: "2002-01-04T00:00:00Z", coordinates: [-90.88, 14.473] }];
        return Promise.resolve(
          Response.json({ events: [{ id: "fuego", title: "Fuego Volcano, Guatemala", geometry }] }),
        );
      },
    });
    const arm = (volcanoes: boolean) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        volcanoes,
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: NOW, speed: 1 }),
      });
    const ids = () =>
      host
        .attachForProductInstant(NOW, { wallClockUtcMs: Date.now() })
        .getPreparedPointFeatures(VOLCANOES_SOURCE_ID)
        ?.features.map(({ id }) => id);
    arm(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    arm(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls).toHaveLength(1);
    expect(ids()).toEqual(["fuego"]);
    arm(false);
    expect(ids()).toBeUndefined();
    host.dispose();
  });

  it("reads the list of floods in the present too, and only while they are on", async () => {
    const urls: string[] = [];
    const host = createDynamicDataLifecycleHost({
      floodsFetchFn: (url) => {
        urls.push(url);
        const properties = {
          eventtype: "FL",
          eventid: 7,
          fromdate: "2020-01-01T00:00:00",
          todate: "2020-01-02T00:00:00",
          iscurrent: "true",
        };
        return Promise.resolve(
          Response.json({ features: [{ geometry: { coordinates: [15, 20] }, properties }] }),
        );
      },
    });
    const arm = (floods: boolean) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        floods,
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: NOW, speed: 1 }),
      });
    const ids = () =>
      host
        .attachForProductInstant(NOW, { wallClockUtcMs: Date.now() })
        .getPreparedPointFeatures(FLOODS_SOURCE_ID)
        ?.features.map(({ id }) => id);
    arm(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    arm(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls).toHaveLength(1);
    expect(ids()).toEqual(["gdacs-7"]);
    arm(false);
    expect(ids()).toBeUndefined();
    host.dispose();
  });

  it("asks for the air at cities and pins only while it is on, and at the pins anew when they change", async () => {
    const urls: string[] = [];
    const host = createDynamicDataLifecycleHost({
      loadAirQualityCities: async () => [{ name: "Cairo", lonDeg: 31.25, latDeg: 30.05, isPin: false }],
      airQualityFetchFn: (url) => {
        urls.push(url);
        const time = [NOW / 1000];
        const names = new URL(url).searchParams.get("hourly")!.split(",");
        return Promise.resolve(
          Response.json({ hourly: { time, ...Object.fromEntries(names.map((name) => [name, [42]])) } }),
        );
      },
    });
    const arm = (airQuality: boolean, pin: string, lonDeg: number) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        airQuality,
        airQualityPins: [{ name: pin, lonDeg, latDeg: 10, isPin: true }],
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: NOW, speed: 1 }),
      });
    const names = () =>
      host
        .attachForProductInstant(NOW, { wallClockUtcMs: Date.now() })
        .getPreparedAirQuality!()
        .flatMap(({ series }) => series.map(({ place }) => place.name));
    arm(false, "Home", 20);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls).toEqual([]);
    arm(true, "Home", 20);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls).toHaveLength(2);
    expect(names()).toEqual(["Home", "Cairo"]);
    arm(true, "Home", 20);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls).toHaveLength(2);
    arm(true, "Cabin", 21);
    expect(names()).toEqual(["Cairo"]);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls).toHaveLength(3);
    expect(names()).toEqual(["Cabin", "Cairo"]);
    arm(false, "Cabin", 21);
    expect(names()).toEqual([]);
    host.dispose();
  });

  it("asks for lightning only while it is on", async () => {
    const urls: string[] = [];
    const host = createDynamicDataLifecycleHost({
      lightningFetchFn: (url) => {
        urls.push(url);
        return Promise.resolve(new Response("", { status: 503 }));
      },
    });
    const arm = (lightning: boolean) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        lightning,
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: NOW, speed: 1 }),
      });
    arm(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    arm(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls.some((url) => url.includes("eumetsat"))).toBe(true);
    const attachment = host.attachForProductInstant(NOW, { wallClockUtcMs: Date.now() });
    expect(attachment.getPreparedLightning?.()).toBeNull();
    host.dispose();
  });

  it("reads the fires of the day shown and the day before, and only while they are on", async () => {
    const urls: string[] = [];
    const host = createDynamicDataLifecycleHost({
      wildfiresFetchFn: (url) => {
        if (url.endsWith(".xml")) {
          return Promise.resolve(
            new Response("<Domain>2026-06-14/2026-06-15/P1D</Domain>", {
              headers: { "content-type": "text/xml" },
            }),
          );
        }
        urls.push(url);
        const seen = {
          LATITUDE: 5,
          LONGITUDE: 10,
          ACQ_DATE: "2026-06-15",
          ACQ_TIME: "10:00",
          CONFIDENCE: "high",
          FRP: 25,
        };
        return Promise.resolve(
          new Response(vectorTile([seen]) as Uint8Array<ArrayBuffer>, {
            headers: { "content-type": "application/octet" },
          }),
        );
      },
    });
    const arm = (wildfires: boolean) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        wildfires,
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: NOW, speed: 1 }),
      });
    const view = () =>
      host
        .attachForProductInstant(NOW, { wallClockUtcMs: Date.now() })
        .getPreparedWildfires?.();
    arm(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    arm(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(urls.map((url) => /\d{4}-\d\d-\d\d/.exec(url)![0])).toEqual([
      "2026-06-14",
      "2026-06-14",
      "2026-06-15",
      "2026-06-15",
    ]);
    expect(view()?.days).toHaveLength(2);
    arm(false);
    expect(view()).toBeNull();
    host.dispose();
  });

  it("reads the orbits of the chosen groups, each once, and only while satellites are on", async () => {
    vi.setSystemTime(Date.parse(SATELLITES_SCENARIO_UTC));
    const now = Date.now();
    const urls: string[] = [];
    const host = createDynamicDataLifecycleHost({
      orbitalTracksLiveFetchFn: (url) => {
        urls.push(url);
        return Promise.resolve(new Response(recordedSatellites.hubble.join("\n")));
      },
    });
    const arm = (...satelliteGroups: SatelliteGroupId[]) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        satelliteGroups,
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: now, speed: 1 }),
      });
    const view = (group: SatelliteGroupId) =>
      host.attachForProductInstant(now, { wallClockUtcMs: Date.now() }).getPreparedSatellites?.(group);
    arm();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    arm("hubble");
    await vi.advanceTimersByTimeAsync(2 * HOUR);
    expect(urls).toEqual([satelliteOrbitsUrl("hubble")]);
    expect(view("hubble")?.orbits).toHaveLength(1);
    expect(view("weather")).toBeNull();
    arm();
    expect(view("hubble")).toBeNull();
    host.dispose();
  });

  it("reads storms and their possible paths only while they are on", async () => {
    const urls: string[] = [];
    const host = createDynamicDataLifecycleHost({
      stormsFetchFn: (url) => {
        urls.push(new URL(url).host);
        return Promise.resolve(Response.json({ features: [], items: [] }));
      },
    });
    const arm = (tropicalStorms: boolean, stormRuns = tropicalStorms) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: false,
        tropicalStorms,
        stormRuns,
        productTimeLiveEnough: true,
        followedTime: () => ({ utcMs: NOW, speed: 1 }),
      });
    const storms = () =>
      host.attachForProductInstant(NOW, { wallClockUtcMs: Date.now() }).getPreparedStorms?.()?.storms;
    arm(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    arm(true, false);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(new Set(urls)).toEqual(new Set(["www.gdacs.org"]));
    arm(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(new Set(urls)).toEqual(new Set(["www.gdacs.org", "storage.googleapis.com"]));
    expect(storms()).toEqual([]);
    arm(false);
    expect(storms()).toBeUndefined();
    host.dispose();
  });

  it("asks for nothing while the layer is off", async () => {
    const { host, urls, arm, at } = setup();
    at(NOW - 5 * 24 * HOUR);
    arm(false, false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(urls).toEqual([]);
    host.dispose();
  });

  it("draws the ISS from the live elements until the archived ones arrive", async () => {
    const elements = [
      "ISS (ZARYA)",
      "1 25544U 98067A   26166.25000000  .00001846  00000-0  35084-4 0  9990",
      "2 25544  51.6406  70.7550 0005080 161.3029 292.5190 15.54181235 71970",
    ].join("\n");
    const text = () => new Response(elements, { headers: { "content-type": "text/plain" } });
    let answerArchive: (response: Response) => void = () => undefined;
    const host = createDynamicDataLifecycleHost({
      orbitalTracksLiveFetchFn: (url) =>
        url.includes("timestamp=")
          ? new Promise((resolve) => {
              answerArchive = resolve;
            })
          : Promise.resolve(text()),
    });
    const shownMs = NOW - 7 * HOUR;
    const arm = (liveEnough: boolean) =>
      armDynamicLifecycleConsumers(host, {
        cloudsIrOverlay: false,
        cloudParticipationOn: false,
        earthquakes: false,
        orbitalTracks: true,
        productTimeLiveEnough: liveEnough,
        followedTime: () => ({ utcMs: shownMs, speed: 1 }),
      });
    const at = () => {
      const attachment = host.attachForProductInstant(shownMs, { wallClockUtcMs: Date.now() });
      return {
        origin: attachment.getPreparedTracks(ISS_ORBITAL_TRACK_SOURCE_ID)?.tracks[0]?.properties?.[
          ISS_ORIGIN_PROPERTY
        ],
        status: attachment.getArchiveStatus?.(ISS_ORBITAL_TRACK_SOURCE_ID),
      };
    };
    arm(true);
    await vi.advanceTimersByTimeAsync(1_000);
    arm(false);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(at()).toEqual({ origin: "live-tle", status: "loading" });
    answerArchive(text());
    await vi.advanceTimersByTimeAsync(100);
    expect(at()).toEqual({ origin: "archive-tle", status: "shown" });
    host.dispose();
  });

  it("shows clouds of the time on screen, and says when there can be none", async () => {
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:past");
    vi.spyOn(URL, "revokeObjectURL").mockReturnValue(undefined);
    const host = createDynamicDataLifecycleHost({
      cloudsIrLiveFetchFn: async (url) => {
        const size = (name: string) => Number(new RegExp(`${name}=(\\d+)`, "i").exec(url)?.[1]);
        const [width, height] = [size("WIDTH"), size("HEIGHT")];
        const png = encodeRgbaPng(width, height, new Uint8Array(width * height * 4).fill(255));
        return new Response(png as Uint8Array<ArrayBuffer>, {
          headers: { "content-type": "image/png" },
        });
      },
    });
    const at = (shownMs: number) => {
      const attachment = host.attachForProductInstant(shownMs, { wallClockUtcMs: Date.now() });
      return {
        src: attachment.getPreparedEquirectRaster(GLOBAL_CLOUDS_IR_SOURCE_ID)?.src,
        status: attachment.getArchiveStatus?.(GLOBAL_CLOUDS_IR_SOURCE_ID),
      };
    };
    const shownMs = Date.UTC(2024, 5, 1, 16);
    at(shownMs);
    armDynamicLifecycleConsumers(host, {
      cloudsIrOverlay: true,
      cloudParticipationOn: false,
      earthquakes: false,
      orbitalTracks: false,
      productTimeLiveEnough: false,
      followedTime: () => ({ utcMs: shownMs, speed: 600 }),
    });
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.waitFor(() => expect(at(shownMs)).toEqual({ src: "blob:past", status: "shown" }));
    expect(createObjectURL).toHaveBeenCalled();
    expect(at(NOW + 5 * 24 * HOUR)).toEqual({ src: undefined, status: "future" });
    host.dispose();
    vi.restoreAllMocks();
  });
});
