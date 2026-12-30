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
  ALL_CONFIG_PARTS,
  CONFIG_PARTS,
  applyParts,
  revivePartialConfig,
  takeParts,
} from "./configParts";
import {
  defaultLibrationConfigV2,
  normalizeLibrationConfig,
  type LibrationConfigV2,
} from "./librationConfig";
import { applyLayerEnablementToScene } from "./sceneConfig";

/** Every part changed, some more than once. */
function changed(): LibrationConfigV2 {
  const draft = defaultLibrationConfigV2();
  draft.scene = applyLayerEnablementToScene(draft.scene, { grid: false, milkyWay: true });
  draft.scene.baseMap.opacity = 0.5;
  draft.scene.illumination.moonlight.mode = "off";
  draft.chrome.layout.tickTapeAreaBackgroundColor = "#123456";
  draft.pins.presentation.scale = "large";
  draft.pins.reference.visibleCityIds = ["city.tokyo"];
  draft.pins.custom = [{ id: "home", label: "Home", latitude: 35, longitude: 139, enabled: true }];
  draft.pins.routes = [
    { id: "trip", label: "", stopIds: ["home", "city.tokyo"], enabled: true },
  ];
  draft.chrome.displayTime.topBandMode = "utc24";
  draft.geography.showFixedCoordinateLabelInTimezoneStrip = true;
  draft.data.showDataAnnotations = !draft.data.showDataAnnotations;
  return normalizeLibrationConfig(draft);
}

describe("configuration parts", () => {
  it("cover every setting, each in one part", () => {
    const { settings } = takeParts(changed(), ALL_CONFIG_PARTS);
    const { meta, ...rest } = changed();
    const { version, ...scene } = rest.scene;
    expect({ meta, version }).toEqual({ meta: { schemaVersion: 2 }, version: 1 });
    const { skyPanelVisible: _, ...layout } = rest.chrome.layout;
    expect(settings).toEqual({ ...rest, scene, chrome: { ...rest.chrome, layout } });
    const paths = CONFIG_PARTS.flatMap((part) => part.paths);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it.each(ALL_CONFIG_PARTS)("%s alone changes nothing else", (id) => {
    const draft = defaultLibrationConfigV2();
    applyParts(draft, takeParts(changed(), [id]));
    const after = normalizeLibrationConfig(draft);
    const others = ALL_CONFIG_PARTS.filter((other) => other !== id);
    expect(takeParts(after, [id])).toEqual(takeParts(changed(), [id]));
    expect(takeParts(after, [id])).not.toEqual(takeParts(defaultLibrationConfigV2(), [id]));
    expect(takeParts(after, others)).toEqual(takeParts(defaultLibrationConfigV2(), others));
  });

  it("hold nothing of the parts that were not chosen", () => {
    expect(JSON.stringify(takeParts(changed(), ["map", "layers"]))).not.toContain("Home");
  });

  it("take away a setting that the source does not have", () => {
    const draft = changed();
    applyParts(draft, takeParts(defaultLibrationConfigV2(), ["instrument"]));
    expect(draft.chrome.layout).not.toHaveProperty("tickTapeAreaBackgroundColor");
  });

  it("leave the Sky panel open or closed as it is", () => {
    const draft = defaultLibrationConfigV2();
    draft.chrome.layout.skyPanelVisible = true;
    applyParts(draft, takeParts(defaultLibrationConfigV2(), ["instrument"]));
    expect(draft.chrome.layout.skyPanelVisible).toBe(true);
  });

  it("do not share objects with either side", () => {
    const source = changed();
    const taken = takeParts(source, ["pinLabels"]);
    source.pins.presentation.scale = "small";
    const draft = defaultLibrationConfigV2();
    applyParts(draft, taken);
    draft.pins.presentation.scale = "small";
    expect(taken.settings).toMatchObject({ pins: { presentation: { scale: "large" } } });
  });
});

describe("revivePartialConfig", () => {
  it("reads back what was stored", () => {
    const taken = takeParts(changed(), ALL_CONFIG_PARTS);
    expect(revivePartialConfig(JSON.parse(JSON.stringify(taken)))).toEqual(taken);
  });

  it("drops a part that cannot be read and keeps the others", () => {
    const { settings } = takeParts(changed(), ["map", "place"]);
    const revived = revivePartialConfig({
      parts: ["map", "place", "layers", "nonsense"],
      settings: { ...settings, chrome: { displayTime: { topBandMode: "sideways" } } },
    });
    expect(revived).toEqual(takeParts(changed(), ["map"]));
  });

  it("ignores settings outside the listed parts", () => {
    const { settings } = takeParts(changed(), ALL_CONFIG_PARTS);
    expect(revivePartialConfig({ parts: ["pinLabels"], settings })).toEqual(
      takeParts(changed(), ["pinLabels"]),
    );
  });

  it.each([null, [], {}, { parts: ["map"] }, { parts: [], settings: {} }, { parts: ["map"], settings: {} }])(
    "refuses %j",
    (raw) => {
      expect(revivePartialConfig(raw)).toBeNull();
    },
  );
});
