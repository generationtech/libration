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
import { createTimeContext } from "../../core/time";
import { flightPoint as at, watchedFlight } from "../../core/watchedFlight.testSupport";
import type { DrawnPinNames } from "../../layers/cityLabelsPayload";
import { createLiveFlightLayer } from "../../layers/liveFlightLayer";
import { isLiveFlightPayload } from "../../layers/liveFlightPayload";
import type { RenderableLayerState } from "../types";
import {
  trackableAuthoritativeMapsFromCatalog,
  collectTrackableTargetCatalog,
} from "../trackableTargetCatalog";
import { buildLiveFlightRenderPlan } from "./liveFlightPlan";

const MINUTE = 60_000;
/** East along the equator, with an hour nobody heard it. */
const FLIGHT = watchedFlight([at(0, 0, 0), at(5, 5, 0), at(65, 35, 0), at(70, 40, 0)]);

const stateAt = (minutes: number, pins: DrawnPinNames["pins"] = []) =>
  createLiveFlightLayer({ pinNames: { scale: "medium", pins } }).getState({
    ...createTimeContext(minutes * MINUTE, 0, false),
    watchedFlight: FLIGHT,
  });

function draw(minutes: number, pins: DrawnPinNames["pins"] = []) {
  const { data } = stateAt(minutes, pins);
  if (!isLiveFlightPayload(data)) {
    throw new Error("not the payload of this layer");
  }
  const { items } = buildLiveFlightRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload: data,
  });
  const texts = items.flatMap((item) => (item.kind === "text" ? [item] : []));
  return { items, name: texts[0]!, credit: texts[1]! };
}

describe("live flight", () => {
  it("is not there without a flight, nor before it was heard", () => {
    const { visible } = createLiveFlightLayer().getState(createTimeContext(0, 0, false));
    expect(visible).toBe(false);
    expect(stateAt(-1).visible).toBe(false);
  });

  it("keeps its name off the way it came and off the name of a pin", () => {
    const x = (40 + 180) * 5;
    expect(draw(70).name).toMatchObject({ text: "LH 401" });
    expect(draw(70).name.x).toBeGreaterThan(x);
    const beside = { name: "A pin", lonDeg: 41, latDeg: 0, hasTime: false };
    const { name } = draw(70, [beside]);
    expect(name.x).toBeCloseTo(x, 0);
    expect(name.y).toBeGreaterThan(450);
  });

  it("says that it was last heard there, once it has flown on", () => {
    expect(draw(200).name.text).toBe("LH 401 (last heard)");
  });

  it("names its source", () => {
    expect(draw(70).credit.text).toBe("Flight: adsb.lol (ODbL)");
  });

  it("can be followed where it is at the time shown", () => {
    const layer = { ...stateAt(35), id: "layer.liveFlight" } as unknown as RenderableLayerState;
    const catalog = collectTrackableTargetCatalog([layer]);
    expect(catalog.flights).toMatchObject([{ id: "3c6704", label: "LH 401" }]);
    const place = trackableAuthoritativeMapsFromCatalog(catalog).flights.get("3c6704")!;
    expect(place.lonDeg).toBeCloseTo(20, 6);
  });
});
