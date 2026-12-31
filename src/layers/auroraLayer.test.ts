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
import { createTimeContext } from "../core/time";
import { IDENTITY_SCENE_CAMERA } from "../core/sceneCamera";
import { EARTH_FIXED_SCENE_REFERENCE_FRAME } from "../core/sceneReferenceFrame";
import { WORLD_GRID_COLUMNS, WORLD_GRID_ROWS } from "../core/worldGrid";
import { createDynamicDataLifecycleHost } from "../lifecycle/dynamicDataLifecycleHost";
import type { PreparedScalarGridView } from "../lifecycle/dynamicScalarGridMaterializer";
import { AURORA_FORECAST_SOURCE_ID } from "../lifecycle/dynamicScalarGridSourceCatalog";
import { buildAuroraRenderPlan } from "../renderer/renderPlan/auroraPlan";
import { createAuroraLayer } from "./auroraLayer";
import { isAuroraPayload, type AuroraPayload } from "./auroraPayload";

const NOW = Date.UTC(2026, 11, 31, 1, 0, 5);

function view(change: Partial<PreparedScalarGridView> = {}): PreparedScalarGridView {
  return {
    sourceId: AURORA_FORECAST_SOURCE_ID,
    versionId: "v",
    grid: { values: new Uint8Array(WORLD_GRID_COLUMNS * WORLD_GRID_ROWS).fill(20) },
    validTimeMs: NOW,
    acquiredAtMs: NOW,
    origin: "live",
    ...change,
  };
}

function stateAt(
  layer: ReturnType<typeof createAuroraLayer>,
  now: number,
  prepared: PreparedScalarGridView | null,
) {
  const attachment = createDynamicDataLifecycleHost().attachForProductInstant(now);
  return layer.getState({
    ...createTimeContext(now, 0, false),
    dynamicDataLifecycle: { ...attachment, getPreparedScalarGrid: () => prepared },
  });
}

const create = () =>
  createAuroraLayer({ sourceId: AURORA_FORECAST_SOURCE_ID, zIndex: 1, opacity: 0.6 });

describe("aurora layer", () => {
  it("draws nothing without a forecast for the time shown", () => {
    const layer = create();
    expect(stateAt(layer, NOW, null).visible).toBe(false);
    const old = view({ validTimeMs: NOW - 5 * 3_600_000 });
    expect(stateAt(layer, NOW, old).visible).toBe(false);
  });

  it("paints again only for another minute or another forecast", () => {
    const layer = create();
    const forecast = view();
    const glowAt = (now: number, prepared: PreparedScalarGridView) => {
      const { data, visible } = stateAt(layer, now, prepared);
      expect(visible).toBe(true);
      expect(isAuroraPayload(data)).toBe(true);
      return (data as AuroraPayload).glow;
    };
    const first = glowAt(NOW, forecast);
    expect(glowAt(NOW + 20_000, forecast)).toBe(first);
    const later = glowAt(NOW + 60_000, forecast);
    expect(later.rgba).not.toBe(first.rgba);
    expect(glowAt(NOW + 60_000, view()).rgba).not.toBe(later.rgba);
  });

  it("adds its light to every copy of the world, at the brightness that is set", () => {
    const { data } = stateAt(create(), NOW, view());
    const { items } = buildAuroraRenderPlan({
      viewportWidthPx: 1000,
      viewportHeightPx: 500,
      camera: IDENTITY_SCENE_CAMERA,
      frame: EARTH_FIXED_SCENE_REFERENCE_FRAME,
      layerOpacity: 0.6,
      payload: data as AuroraPayload,
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: "rasterPatch",
      destWidth: 1000,
      destHeight: 500,
      alpha: 0.6,
      blend: "screen",
    });
  });
});
