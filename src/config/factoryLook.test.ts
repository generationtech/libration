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
import { getActiveAppConfig } from "./displayPresets";
import { applyLook, factoryLook, lookOf, sameLook } from "./factoryLook";
import { appConfigToV2, normalizeLibrationConfig } from "./v2/librationConfig";
import type { LibrationConfigV2 } from "./v2/librationConfig";
import { applyLayerEnablementToScene } from "./v2/sceneConfig";

function freshInstall(): LibrationConfigV2 {
  return normalizeLibrationConfig(appConfigToV2(getActiveAppConfig()));
}

/** A configuration with both its look and its personal settings changed. */
function personalized(): LibrationConfigV2 {
  const draft = freshInstall();
  draft.scene = applyLayerEnablementToScene(draft.scene, { grid: false, milkyWay: true });
  draft.chrome.layout.tickTapeAreaBackgroundColor = "#123456";
  draft.pins.presentation.scale = "large";
  draft.chrome.displayTime.topBandMode = "utc24";
  draft.chrome.displayTime.referenceTimeZone = { source: "fixed", timeZone: "Asia/Tokyo" };
  draft.chrome.displayTime.topBandAnchor = { mode: "fixedLongitude", longitudeDeg: 140 };
  draft.pins.reference.visibleCityIds = ["city.tokyo"];
  draft.pins.custom = [
    { id: "home", label: "Home", latitude: 35, longitude: 139, enabled: true },
  ];
  draft.data.showDataAnnotations = !draft.data.showDataAnnotations;
  return normalizeLibrationConfig(draft);
}

describe("factory look", () => {
  it("is what a fresh install looks like, also after a save and reload", () => {
    const reloaded = normalizeLibrationConfig(
      JSON.parse(JSON.stringify(freshInstall())) as LibrationConfigV2,
    );
    expect(sameLook(lookOf(reloaded), factoryLook())).toBe(true);
  });

  it("restores the look and keeps the person's own settings", () => {
    const before = personalized();
    expect(sameLook(lookOf(before), factoryLook())).toBe(false);

    const draft = normalizeLibrationConfig(before);
    applyLook(draft, factoryLook());
    const after = normalizeLibrationConfig(draft);

    expect(lookOf(after)).toEqual(factoryLook());
    expect(sameLook(lookOf(after), factoryLook())).toBe(true);
    expect(after.chrome.displayTime).toEqual(before.chrome.displayTime);
    expect(after.pins.reference).toEqual(before.pins.reference);
    expect(after.pins.custom).toHaveLength(1);
    expect(after.pins.custom).toEqual(before.pins.custom);
    expect(after.geography).toEqual(before.geography);
    expect(after.data).toEqual(before.data);
  });

  it("puts a previous look back exactly", () => {
    const before = personalized();
    const previous = lookOf(before);
    const draft = normalizeLibrationConfig(before);
    applyLook(draft, factoryLook());
    applyLook(draft, previous);
    expect(normalizeLibrationConfig(draft)).toEqual(before);
  });

  it("does not share objects with the configuration it was taken from", () => {
    const config = freshInstall();
    const look = lookOf(config);
    config.chrome.layout.tickTapeAreaBackgroundColor = "#123456";
    expect(look.chromeLayout.tickTapeAreaBackgroundColor).not.toBe("#123456");
  });
});
