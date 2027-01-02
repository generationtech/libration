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
import { normalizeAirPressurePresentation } from "../../core/airPressurePresentation";
import { buildAirPressureScenario } from "../../dev/weatherScenario";
import { AIR_PRESSURE_KIND, type AirPressurePayload } from "../../layers/airPressurePayload";
import { buildAirPressureRenderPlan } from "./airPressurePlan";
import type { RenderTextItem } from "./renderPlanTypes";

const recorded = buildAirPressureScenario();
const payloadWith = (
  presentation: object = {},
  pins: AirPressurePayload["pinNames"]["pins"] = [],
): AirPressurePayload => ({
  kind: AIR_PRESSURE_KIND,
  ...recorded,
  pinNames: { scale: "medium", pins },
  presentation: normalizeAirPressurePresentation(presentation),
});
const planOf = (payload: AirPressurePayload, layerOpacity = 1) =>
  buildAirPressureRenderPlan({ viewportWidthPx: 1920, viewportHeightPx: 960, layerOpacity, payload })
    .items;
const textsOf = (payload: AirPressurePayload) =>
  planOf(payload).filter((item): item is RenderTextItem => item.kind === "text");
const letters = (texts: readonly RenderTextItem[]) => texts.filter(({ text }) => /^[HL]$/.test(text));

describe("air pressure plan", () => {
  it("draws the lines, the strong ones wider, then what is written", () => {
    const items = planOf(payloadWith());
    const widths = items.flatMap((item) => (item.kind === "path2d" ? [item.strokeWidthPx!] : []));
    expect(widths).toHaveLength(4);
    expect(widths[3]).toBeGreaterThan(widths[1]!);
    expect(items.slice(4).every(({ kind }) => kind === "text")).toBe(true);
  });

  it("writes letters with the pressure beneath, and numbers on the lines, each if wanted", () => {
    const texts = textsOf(payloadWith({ showValues: false }));
    const centers = letters(texts);
    expect(centers.length).toBeGreaterThan(20);
    expect(texts).toHaveLength(centers.length * 2);
    const values = textsOf(payloadWith({ showCenters: false }));
    expect(letters(values)).toEqual([]);
    expect(values.length).toBeGreaterThan(50);
    expect(values.every(({ text }) => Number(text) % 4 === 0)).toBe(true);
    expect(textsOf(payloadWith({ showCenters: false, showValues: false }))).toEqual([]);
  });

  it("writes nothing over anything else", () => {
    const boxes = textsOf(payloadWith()).map(({ x, y, text, font }) => ({
      x,
      y,
      halfWidth: text.length * 0.28 * font.sizePx,
      halfHeight: font.sizePx / 2,
    }));
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => {
        const isApart =
          Math.abs(a.x - b.x) >= a.halfWidth + b.halfWidth ||
          Math.abs(a.y - b.y) >= (a.halfHeight + b.halfHeight) * 0.9;
        expect(isApart).toBe(true);
      }),
    );
  });

  it("moves a letter out of the way of a city's name", () => {
    const low = recorded.centers.find(({ kind, hPa }) => kind === "low" && hPa < 980)!;
    const pin = { lonDeg: low.lonDeg - 4, latDeg: low.latDeg, name: "Some city", hasTime: false };
    const at = (pins: (typeof pin)[]) =>
      letters(textsOf(payloadWith({}, pins))).map(({ x, y }) => `${x.toFixed(0)},${y.toFixed(0)}`);
    const free = at([]);
    const moved = at([pin]);
    expect(moved).toHaveLength(free.length);
    expect(moved).not.toEqual(free);
  });

  it("is empty when it cannot be seen", () => {
    expect(planOf(payloadWith(), 0)).toEqual([]);
  });
});
