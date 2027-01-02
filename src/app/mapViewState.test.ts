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
  DEFAULT_MAP_VIEW_STATE,
  MAP_VIEW_LOCAL_STORAGE_KEY,
  formatMapViewState,
  parseMapViewState,
  resolveStartupMapView,
  searchWithMapView,
  type MapViewState,
} from "./mapViewState";

const earthView: MapViewState = {
  selection: { target: null, rememberedMode: "position" },
  camera: { scale: 3.2, centerU: 0.5 + 12.5 / 360, centerV: 0.5 - 41.9 / 180 },
  coverPolicy: "off",
};

function storageWith(text: string | null): Storage {
  return { getItem: (key: string) => (key === MAP_VIEW_LOCAL_STORAGE_KEY ? text : null) } as Storage;
}

describe("map view text", () => {
  it("leaves out everything that is at its default", () => {
    expect(formatMapViewState(DEFAULT_MAP_VIEW_STATE)).toBe("");
    expect(parseMapViewState("")).toBeNull();
    expect(parseMapViewState("?scenario=baseline")).toBeNull();
  });

  it("names a place on Earth by latitude and longitude", () => {
    const text = formatMapViewState(earthView);
    expect(text).toBe("zoom=3.2&at=41.9,12.5");
    const back = parseMapViewState(text);
    expect(back?.camera.scale).toBe(3.2);
    expect(back?.camera.centerU).toBeCloseTo(earthView.camera.centerU);
    expect(back?.camera.centerV).toBeCloseTo(earthView.camera.centerV);
    expect(back?.coverPolicy).toBe("off");
  });

  it("writes one longitude however many times the map has been turned", () => {
    const { camera } = earthView;
    const turned = { ...earthView, camera: { ...camera, centerU: camera.centerU + 3 } };
    expect(formatMapViewState(turned)).toBe(formatMapViewState(earthView));
  });

  it("forgets a followed flight with the view around it, for it is watched only until the page closes", () => {
    const selection = { target: { kind: "flight", id: "3c6704" }, rememberedMode: "longitude" } as const;
    expect(formatMapViewState({ ...earthView, selection })).toBe("lock=longitude");
    expect(parseMapViewState("track=flight:3c6704&zoom=4")?.selection.target ?? null).toBeNull();
  });

  it("keeps a followed satellite, whose number stays the same", () => {
    const selection = { target: { kind: "satellite", id: "48274" }, rememberedMode: "position" } as const;
    const text = formatMapViewState({ ...earthView, selection });
    expect(text).toContain("track=satellite:48274");
    expect(parseMapViewState(text)?.selection).toEqual(selection);
  });

  it("keeps an automatic scale automatic and a chosen one chosen", () => {
    const camera = { scale: 1.35, centerU: 0.5, centerV: 0.5 };
    const selection = { target: "moon", rememberedMode: "position" } as const;
    const automatic = formatMapViewState({ selection, camera, coverPolicy: "auto" });
    expect(automatic).toBe("track=moon");
    expect(parseMapViewState(automatic)?.coverPolicy).toBe("auto");
    const chosen = formatMapViewState({ selection, camera, coverPolicy: "manual" });
    expect(chosen).toBe("track=moon&zoom=1.35");
    expect(parseMapViewState(chosen)?.coverPolicy).toBe("manual");
  });

  it.each([
    [{ kind: "city", id: "city.são paulo & co" }],
    [{ kind: "planet", id: "mars" }],
    [{ kind: "milkyWayPoint", id: "galacticCenter" }],
    ["iss"],
  ] as const)("round-trips the target %j", (target) => {
    const selection = { target, rememberedMode: "longitude" } as const;
    const text = formatMapViewState({ ...DEFAULT_MAP_VIEW_STATE, selection });
    expect(parseMapViewState(text)?.selection).toEqual(selection);
  });

  it("ignores what makes no sense", () => {
    expect(parseMapViewState("track=atlantis&zoom=5&at=10,10")).toEqual(DEFAULT_MAP_VIEW_STATE);
    expect(parseMapViewState("track=city:%25E0%25A4%25A")).toEqual(DEFAULT_MAP_VIEW_STATE);
    expect(parseMapViewState("zoom=lots&at=north&lock=tight")).toEqual(DEFAULT_MAP_VIEW_STATE);
    expect(parseMapViewState("zoom=&at=1,2,3")).toEqual(DEFAULT_MAP_VIEW_STATE);
    expect(parseMapViewState("zoom=Infinity&at=9999,1e99")).toEqual(DEFAULT_MAP_VIEW_STATE);
    expect(parseMapViewState("zoom=500")?.camera.scale).toBe(8);
  });

  it("replaces only the view in an address", () => {
    expect(searchWithMapView("?cloudsSectorDebug=1&zoom=2&at=1,2", "track=sun")).toBe(
      "?cloudsSectorDebug=1&track=sun",
    );
    expect(searchWithMapView("?zoom=2", "")).toBe("");
    expect(searchWithMapView("?a=%2C&b", "")).toBe("?a=%2C&b");
  });

  it("starts from the address, then the saved view, then the default", () => {
    const saved = storageWith("track=moon");
    expect(resolveStartupMapView("?track=sun", saved).selection.target).toBe("sun");
    expect(resolveStartupMapView("", saved).selection.target).toBe("moon");
    expect(resolveStartupMapView("", storageWith("%%%"))).toEqual(DEFAULT_MAP_VIEW_STATE);
    expect(resolveStartupMapView("", null)).toEqual(DEFAULT_MAP_VIEW_STATE);
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
    } as unknown as Storage;
    expect(resolveStartupMapView("", broken)).toEqual(DEFAULT_MAP_VIEW_STATE);
  });
});
