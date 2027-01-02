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

/** The plans of the layers that need nothing but the time: twilight, seasons, day length, tide, and locators. */

import { describe, expect, it } from "vitest";
import { IDENTITY_SCENE_CAMERA, type SceneCamera } from "../../core/sceneCamera";
import { sublunarPoint } from "../../core/sublunarPoint";
import { subsolarPoint } from "../../core/subsolarPoint";
import { createTimeContext } from "../../core/time";
import { createDayLengthLayer } from "../../layers/dayLengthLayer";
import { isDayLengthPayload } from "../../layers/dayLengthPayload";
import { createLocatorGridLayer } from "../../layers/locatorGridLayer";
import { isLocatorGridPayload } from "../../layers/locatorGridPayload";
import { createSeasonLinesLayer } from "../../layers/seasonLinesLayer";
import { isSeasonLinesPayload } from "../../layers/seasonLinesPayload";
import { createTidalPullLayer } from "../../layers/tidalPullLayer";
import { isTidalPullPayload } from "../../layers/tidalPullPayload";
import { createTwilightLinesLayer } from "../../layers/twilightLinesLayer";
import { isTwilightLinesPayload } from "../../layers/twilightLinesPayload";
import type { Layer } from "../../layers/types";
import { normalizeDayLengthPresentation } from "../../core/dayLengthPresentation";
import { normalizeLocatorGridPresentation } from "../../core/locatorGridPresentation";
import { normalizeSeasonLinesPresentation } from "../../core/seasonLinesPresentation";
import { normalizeTidalPullPresentation } from "../../core/tidalPullPresentation";
import { normalizeTwilightLinesPresentation } from "../../core/twilightLinesPresentation";
import { buildDayLengthRenderPlan } from "./dayLengthPlan";
import { buildLocatorGridRenderPlan } from "./locatorGridPlan";
import { buildSeasonLinesRenderPlan } from "./seasonLinesPlan";
import { buildTidalPullRenderPlan } from "./tidalPullPlan";
import { buildTwilightLinesRenderPlan } from "./twilightLinesPlan";
import type { RenderPlan, RenderTextItem } from "./renderPlanTypes";

const W = 1800;
const H = 900;
const MAY = "2026-05-05T15:00:00Z";

/** The layer's own payload at a time, through its plan. */
function planOf<P>(
  layer: Layer,
  isPayload: (data: unknown) => data is P,
  build: (options: {
    viewportWidthPx: number;
    viewportHeightPx: number;
    camera: SceneCamera;
    layerOpacity: number;
    payload: P;
  }) => RenderPlan,
  iso: string,
  { camera = IDENTITY_SCENE_CAMERA, layerOpacity = 1 } = {},
): RenderPlan {
  const { data } = layer.getState(createTimeContext(Date.parse(iso), 0, false));
  if (!isPayload(data)) throw new Error("not the payload of the layer");
  return build({ viewportWidthPx: W, viewportHeightPx: H, camera, layerOpacity, payload: data });
}
const texts = ({ items }: RenderPlan): RenderTextItem[] =>
  items.filter((item): item is RenderTextItem => item.kind === "text");
const names = (plan: RenderPlan): string[] => texts(plan).map(({ text }) => text);
const fills = ({ items }: RenderPlan) => items.filter((item) => item.kind === "path2d" && item.fill);

type Options = Parameters<typeof planOf>[4];
const twilight = (iso: string, raw: object = {}, options?: Options) =>
  planOf(
    createTwilightLinesLayer({ presentation: normalizeTwilightLinesPresentation(raw) }),
    isTwilightLinesPayload,
    buildTwilightLinesRenderPlan,
    iso,
    options,
  );
const seasons = (iso: string, raw: object = {}, options?: Options) =>
  planOf(
    createSeasonLinesLayer({ presentation: normalizeSeasonLinesPresentation(raw) }),
    isSeasonLinesPayload,
    buildSeasonLinesRenderPlan,
    iso,
    options,
  );
const days = (iso: string, raw: object = {}, options?: Options) =>
  planOf(
    createDayLengthLayer({ presentation: normalizeDayLengthPresentation(raw) }),
    isDayLengthPayload,
    buildDayLengthRenderPlan,
    iso,
    options,
  );
const tide = (iso: string, raw: object = {}, options?: Options) =>
  planOf(
    createTidalPullLayer({ presentation: normalizeTidalPullPresentation(raw) }),
    isTidalPullPayload,
    buildTidalPullRenderPlan,
    iso,
    options,
  );
const locators = (raw: object = {}, options?: Options) =>
  planOf(
    createLocatorGridLayer({ presentation: normalizeLocatorGridPresentation(raw) }),
    isLocatorGridPayload,
    buildLocatorGridRenderPlan,
    MAY,
    options,
  );

const ALL_TWILIGHTS = [
  "Astronomical dawn",
  "Astronomical dusk",
  "Civil dawn",
  "Civil dusk",
  "Nautical dawn",
  "Nautical dusk",
  "Sunrise",
  "Sunset",
];

describe("twilight lines", () => {
  it.each(["2026-02-10T08:30:00Z", "2026-06-21T12:00:00Z", "2026-09-23T03:00:00Z", "2026-12-21T20:00:00Z"])(
    "have all their names at %s",
    (iso) => {
      // At the edge of the map a line may leave too little room for a name.
      expect(names(twilight(iso)).sort()).toEqual(ALL_TWILIGHTS);
    },
  );

  it("have names and tint by choice", () => {
    expect(names(twilight(MAY, { showNames: false }))).toEqual([]);
    expect(fills(twilight(MAY))).toHaveLength(0);
    expect(fills(twilight(MAY, { showTint: true }))).toHaveLength(1);
  });
});

describe("solstice and equinox lines", () => {
  it("name each line where it is sunrise and where it is sunset", () => {
    expect(names(seasons(MAY)).sort()).toEqual(
      ["December solstice", "Equinoxes", "June solstice", "Today"].flatMap((name) => [name, name]),
    );
  });

  it("have the colors chosen", () => {
    const june = texts(seasons(MAY, { juneColor: "#102030" })).find(({ text }) => text === "June solstice")!;
    expect(june.fill).toContain("16, 32, 48");
  });
});

describe("day length", () => {
  it("writes the hours on lines, twelve of them near the equator", () => {
    const plan = days("2026-07-20T12:00:00Z");
    const twelve = texts(plan).find(({ text }) => text === "12 h")!;
    expect(Math.abs(twelve.y - H / 2)).toBeLessThan(40);
    const fourteen = texts(plan).find(({ text }) => text === "14 h")!;
    expect(fourteen.y).toBeLessThan(twelve.y);
    expect(names(plan)).toContain("The Sun does not set");
    expect(names(plan)).toContain("The Sun does not rise");
  });

  it("has names and tint by choice", () => {
    expect(names(days(MAY, { showNames: false }))).toEqual([]);
    expect(fills(days(MAY)).length).toBeGreaterThan(10);
    expect(fills(days(MAY, { showTint: false }))).toHaveLength(0);
  });
});

describe("pull of the tide", () => {
  it("names both peaks, higher at spring than at neap tides", () => {
    const spring = names(tide("2026-08-12T17:00:00Z"));
    const neap = names(tide("2026-08-20T03:00:00Z"));
    expect(spring.filter((name) => name === "Spring tides")).toHaveLength(2);
    expect(neap.filter((name) => name === "Neap tides")).toHaveLength(2);
    const height = (all: string[]) => parseInt(all[0]!.slice(1), 10);
    expect(height(spring)).toBeGreaterThan(height(neap) + 10);
  });

  it("writes the height clear of the marks of Moon and Sun", () => {
    const iso = "2026-08-12T17:00:00Z";
    const plan = tide(iso);
    for (const { lonDeg, latDeg } of [sublunarPoint(Date.parse(iso)), subsolarPoint(Date.parse(iso))]) {
      const [x, y] = [((lonDeg + 180) / 360) * W, ((90 - latDeg) / 180) * H];
      for (const text of texts(plan)) {
        expect(Math.abs(text.x - x) > 60 || Math.abs(text.y - y) > 20).toBe(true);
      }
    }
  });

  it("has names and tint by choice", () => {
    expect(names(tide(MAY, { showNames: false }))).toEqual([]);
    expect(fills(tide(MAY)).length).toBeGreaterThan(1);
    expect(fills(tide(MAY, { showTint: false }))).toHaveLength(0);
  });
});

describe("locator grid", () => {
  const near: SceneCamera = { scale: 9, centerU: 0.5, centerV: 0.5 };

  it("names every field on the whole world", () => {
    const all = names(locators());
    expect(all).toHaveLength(18 * 18);
    expect(new Set(all).size).toBe(18 * 18);
    const jo = texts(locators()).find(({ text }) => text === "JO")!;
    expect([jo.x, jo.y]).toEqual([(190 / 360) * W, (35 / 180) * H]);
  });

  it("names squares instead when they are wide enough", () => {
    const all = names(locators({}, { camera: near }));
    expect(all).toContain("JJ00");
    expect(all.every((name) => /^[A-R]{2}\d\d$/.test(name))).toBe(true);
  });

  it("works out the grid once for each view", () => {
    const layer = createLocatorGridLayer();
    const plan = (camera: SceneCamera) =>
      planOf(layer, isLocatorGridPayload, buildLocatorGridRenderPlan, MAY, { camera });
    const first = plan(near);
    expect(plan(near)).toBe(first);
    expect(plan({ ...near, centerU: 0.51 })).not.toBe(first);
  });

  it("has names by choice", () => {
    expect(names(locators({ showNames: false }))).toEqual([]);
  });
});

it("draws nothing for a layer that is not seen", () => {
  const unseen = { layerOpacity: 0 };
  for (const plan of [
    twilight(MAY, {}, unseen),
    seasons(MAY, {}, unseen),
    days(MAY, {}, unseen),
    tide(MAY, {}, unseen),
    locators({}, unseen),
  ]) {
    expect(plan.items).toEqual([]);
  }
});
