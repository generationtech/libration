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
import { normalizePinRoutes, resolvePinRoutes } from "./pinRoutes";
import { defaultLibrationConfigV2, normalizeLibrationConfig, v2ToAppConfig } from "./v2/librationConfig";
import { addPinRoute } from "./v2/pins";
import { isSceneLayerEnabled } from "./v2/sceneConfig";

const HOME = { id: "home", label: "Home", latitude: 1, longitude: 2, enabled: false };
const route = (id: string, stopIds: string[], rest = {}) => ({ id, label: "", stopIds, enabled: true, ...rest });

describe("routes from pin to pin", () => {
  it("lose stops that are gone, and are dropped when they are not routes", () => {
    const routes = normalizePinRoutes(
      [route("a", ["city.london", "gone", "home"]), route("a", []), { id: "b" }, null, "c"],
      [HOME],
    );
    expect(routes).toEqual([route("a", ["city.london", "home"])]);
    expect(normalizePinRoutes(undefined, [])).toEqual([]);
  });

  it("are drawn through pins that are hidden too, and named after them", () => {
    const pinRoutes = [
      route("a", ["city.london", "home"]),
      route("b", ["home", "city.cairo"], { label: "Out" }),
      route("c", ["home"]),
      route("d", ["home", "city.cairo"], { enabled: false }),
    ];
    const drawn = resolvePinRoutes({ pinRoutes, customPins: [HOME] });
    expect(drawn.map(({ name }) => name)).toEqual(["London – Home", "Out"]);
    expect(drawn[0]!.stops[1]).toMatchObject({ lonDeg: 2, latDeg: 1 });
  });

  it("are saved, lose a pin when it is deleted, and turn the layer on when added", () => {
    const draft = defaultLibrationConfigV2();
    draft.pins.custom = [{ ...HOME, enabled: true }];
    addPinRoute(draft);
    const saved = normalizeLibrationConfig(draft);
    expect(isSceneLayerEnabled(saved.scene, "routes")).toBe(true);
    expect(v2ToAppConfig(saved).pinRoutes[0]!.stopIds).toEqual(["home", "city.london"]);
    saved.pins.custom = [];
    expect(normalizeLibrationConfig(saved).pins.routes[0]!.stopIds).toEqual(["city.london"]);
  });
});
