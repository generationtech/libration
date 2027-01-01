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
import { IDENTITY_SCENE_CAMERA } from "../../core/sceneCamera";
import { createTimeContext } from "../../core/time";
import { aircraftRow, HEARD_AT_MS, snapshotOf } from "../../core/liveAircraft.testSupport";
import { createLiveAircraftLayer } from "../../layers/liveAircraftLayer";
import { isLiveAircraftPayload } from "../../layers/liveAircraftPayload";
import type { RelayAircraftRow } from "../../relay/relayApi";
import { buildLiveAircraftRenderPlan } from "./liveAircraftPlan";

function payloadOf(rows: readonly RelayAircraftRow[]) {
  const { data } = createLiveAircraftLayer().getState({
    ...createTimeContext(HEARD_AT_MS, 0, false),
    aircraftSnapshot: snapshotOf(...rows),
  });
  if (!isLiveAircraftPayload(data)) {
    throw new Error("not the payload of this layer");
  }
  return data;
}

const plan = (payload: ReturnType<typeof payloadOf>, scale = 1) =>
  buildLiveAircraftRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload,
    camera: { ...IDENTITY_SCENE_CAMERA, scale },
  });

const filled = ({ items }: ReturnType<typeof plan>) =>
  items.flatMap((item) => (item.kind === "path2d" && item.pathKind === "descriptor" && item.fill ? [item] : []));
const texts = ({ items }: ReturnType<typeof plan>): string[] =>
  items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
const shapesIn = (item: ReturnType<typeof filled>[number]): number =>
  item.pathDescriptor.commands.filter(({ kind }) => kind === "moveTo").length;

const FEW = [
  aircraftRow({ aircraft: "a", callSign: "DLH401", altitudeFt: 36_000 }),
  aircraftRow({ aircraft: "b", callSign: "N1LB", altitudeFt: 3_000, lonDeg: 5, kind: 1 }),
  aircraftRow({ aircraft: "c", callSign: null, altitudeFt: null, lonDeg: -5, headingDeg: null }),
];

describe("all aircraft on the map", () => {
  it("are darts by altitude, each over a dark edge, without names on the whole world", () => {
    const world = plan(payloadOf(FEW));
    const colors = filled(world).map(({ fill }) => fill);
    expect(new Set(colors.filter((_, i) => i % 2 === 0)).size).toBe(1);
    expect(new Set(colors.filter((_, i) => i % 2 === 1)).size).toBe(3);
    expect(texts(world)).toEqual(["Aircraft: The OpenSky Network, https://opensky-network.org"]);
  });

  it("have their own shapes and names close up", () => {
    const near = plan(payloadOf(FEW), 8);
    const [low, , high] = filled(near);
    expect(low!.pathDescriptor.commands.length).not.toBe(high!.pathDescriptor.commands.length);
    expect(texts(near)).toEqual(expect.arrayContaining(["DLH401", "N1LB"]));
  });

  it("point the way they fly", () => {
    const [, east] = filled(plan(payloadOf([aircraftRow({ headingDeg: 90 })])));
    const nose = east!.pathDescriptor.commands[0]!;
    expect(nose).toMatchObject({ kind: "moveTo" });
    expect("x" in nose && nose.x).toBeGreaterThan(900);
    expect("y" in nose && nose.y).toBeCloseTo(450, 6);
  });

  it("are drawn once on each copy of the world, and not out of view", () => {
    const rows = [aircraftRow({ lonDeg: 0 }), aircraftRow({ lonDeg: 170 }), aircraftRow({ latDeg: 80 })];
    const count = (scale: number): number =>
      filled(plan(payloadOf(rows), scale)).reduce((sum, item) => sum + shapesIn(item), 0) / (scale === 1 ? 2 : 1);
    expect(count(1)).toBe(3);
    expect(count(8)).toBe(1);
  });

  it("are thousands in many small paths, in a plan that is kept while nothing changes", () => {
    const many = Array.from({ length: 5000 }, (_, i) =>
      aircraftRow({ aircraft: `${i}`, lonDeg: (i % 350) - 175, latDeg: (i % 150) - 75 }),
    );
    const payload = payloadOf(many);
    const world = plan(payload);
    expect(world.isKept).toBe(true);
    expect(Math.max(...filled(world).map(shapesIn))).toBeLessThan(100);
    expect(plan(payload)).toBe(world);
    expect(plan(payload, 2)).not.toBe(world);
    expect(plan(payloadOf(FEW)).isKept).toBeFalsy();
  });
});
