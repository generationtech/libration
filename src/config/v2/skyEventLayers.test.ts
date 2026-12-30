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
import { skyEventsOfYear, type SkyEventKind } from "../../core/skyEvents/skyEvents";
import { applyPlanetaryObjectsPresentationToScene, buildDefaultSceneConfig } from "./sceneConfig";
import { isSkyEventOnMap, showSkyEventOnMap } from "./skyEventLayers";

const KINDS: readonly SkyEventKind[] = [
  "solarEclipse",
  "lunarEclipse",
  "season",
  "supermoon",
  "conjunction",
];
const EVENTS = KINDS.map((kind) => skyEventsOfYear(2026, "UTC").find((e) => e.kind === kind)!);

describe("sky event layers", () => {
  it("knows the default scene shows everything but planets", () => {
    const scene = buildDefaultSceneConfig();
    expect(EVENTS.filter((e) => !isSkyEventOnMap(scene, e)).map((e) => e.kind)).toEqual(["conjunction"]);
  });

  it.each(EVENTS)("turns on what $title needs", (event) => {
    const off = buildDefaultSceneConfig({
      solarEclipse: false,
      lunarEclipse: false,
      subsolarMarker: false,
      sublunarMarker: false,
    });
    expect(isSkyEventOnMap(off, event)).toBe(false);
    expect(isSkyEventOnMap(showSkyEventOnMap(off, event), event)).toBe(true);
  });

  it("asks for both planets of a pair", () => {
    const pair = EVENTS[4]!;
    const shown = showSkyEventOnMap(buildDefaultSceneConfig(), pair);
    const oneHidden = applyPlanetaryObjectsPresentationToScene(shown, {
      bodies: { [pair.planets![1]!]: { enabled: false } },
    });
    expect(isSkyEventOnMap(oneHidden, pair)).toBe(false);
    expect(isSkyEventOnMap(showSkyEventOnMap(oneHidden, pair), pair)).toBe(true);
  });
});
