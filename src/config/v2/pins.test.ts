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
import { defaultLibrationConfigV2, normalizeLibrationConfig } from "./librationConfig";
import { addPinAt } from "./pins";
import { applyLayerEnablementToScene, isSceneLayerEnabled } from "./sceneConfig";

const draftWithoutPins = () => {
  const draft = defaultLibrationConfigV2();
  draft.scene = applyLayerEnablementToScene(draft.scene, { cityPins: false });
  draft.pins.reference.visibleCityIds = [];
  return draft;
};

describe("a pin added from the map", () => {
  it("is a custom pin that is saved, and turns the pins on", () => {
    const draft = draftWithoutPins();
    addPinAt(draft, { label: "Lyon", lonDeg: 4.830001, latDeg: 45.77 });
    const saved = normalizeLibrationConfig(draft);
    expect(saved.pins.custom).toMatchObject([
      { label: "Lyon", longitude: 4.83, latitude: 45.77, enabled: true },
    ]);
    expect(isSceneLayerEnabled(saved.scene, "cityPins")).toBe(true);
  });

  it("is the pin of the reference city where there is one", () => {
    const draft = draftWithoutPins();
    addPinAt(draft, { label: "London", lonDeg: -0.12, latDeg: 51.5 });
    expect(draft.pins.custom).toEqual([]);
    expect(draft.pins.reference.visibleCityIds).toEqual(["city.london"]);
    addPinAt(draft, { label: "London", lonDeg: -81.25, latDeg: 42.98 });
    expect(draft.pins.custom).toHaveLength(1);
  });

  it("is not doubled", () => {
    const draft = draftWithoutPins();
    const lyon = { label: "Lyon", lonDeg: 4.83, latDeg: 45.77 };
    addPinAt(draft, lyon);
    draft.pins.custom = draft.pins.custom.map((pin) => ({ ...pin, enabled: false }));
    addPinAt(draft, lyon);
    expect(draft.pins.custom).toMatchObject([{ enabled: true }]);
  });
});
