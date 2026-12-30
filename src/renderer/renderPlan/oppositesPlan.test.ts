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
  normalizeOppositesPresentation,
  type OppositesPresentation,
} from "../../core/oppositesPresentation";
import type { DrawnPinNames } from "../../layers/cityLabelsPayload";
import { isOppositesPayload } from "../../layers/oppositesPayload";
import { createOppositesLayer } from "../../layers/oppositesLayer";
import { createTimeContext } from "../../core/time";
import { buildOppositesRenderPlan } from "./oppositesPlan";

const NEW_YORK = { name: "New York", lonDeg: -74, latDeg: 40 };
const itemsFor = (
  pins = [NEW_YORK],
  presentation: Partial<OppositesPresentation> = {},
  drawnPins: DrawnPinNames["pins"] = [],
) => {
  const { data } = createOppositesLayer({
    pins,
    pinNames: { scale: "medium", pins: drawnPins },
    presentation: normalizeOppositesPresentation(presentation),
  }).getState(createTimeContext(0, 0, false));
  if (!isOppositesPayload(data)) {
    throw new Error("not the payload of this layer");
  }
  return buildOppositesRenderPlan({
    viewportWidthPx: 1800,
    viewportHeightPx: 900,
    layerOpacity: 1,
    payload: data,
  }).items;
};
const labelsFor = (...args: Parameters<typeof itemsFor>) =>
  itemsFor(...args).flatMap((item) => (item.kind === "text" ? [item] : []));

describe("opposite points plan", () => {
  it("puts the opposite of New York south-west of Australia", () => {
    const [label] = labelsFor();
    expect(label!.text).toBe("Opposite New York");
    expect(label!.x).toBeGreaterThan((106 + 180) * 5);
    expect(label!.x).toBeLessThan((106 + 180) * 5 + 20);
    expect(label!.y).toBeCloseTo((90 + 40) * 5, 0);
  });

  it("moves a label off the name of a pin, and drops it where there is no room", () => {
    const beside = { name: "A pin", lonDeg: 108, latDeg: -40, hasTime: false };
    expect(labelsFor(undefined, {}, [beside])[0]!.x).toBeLessThan((106 + 180) * 5);
    const twice = [NEW_YORK, { ...NEW_YORK, name: "The same place" }];
    expect(labelsFor(twice)).toHaveLength(1);
    expect(itemsFor(twice).filter(({ kind }) => kind === "path2d")).toHaveLength(4);
  });

  it("leaves the labels out when they are off", () => {
    expect(labelsFor(undefined, { showLabels: false })).toEqual([]);
    expect(itemsFor(undefined, { showLabels: false })).toHaveLength(2);
  });

  it("shows nothing without pins", () => {
    expect(createOppositesLayer().getState(createTimeContext(0, 0, false)).visible).toBe(false);
  });
});
