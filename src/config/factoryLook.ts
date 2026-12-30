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

import { getActiveAppConfig } from "./displayPresets";
import {
  appConfigToV2,
  normalizeLibrationConfig,
  type LibrationConfigV2,
} from "./v2/librationConfig";

/**
 * The part of a configuration that decides how the instrument looks: the scene (which layers are
 * shown and how they are drawn), the instrument layout, and how pins are drawn.
 *
 * Everything else is about the person and the place, not the look: reference city and time zone,
 * hour format, chosen and custom pins, geography, and data mode.
 */
export type ConfigLook = {
  scene: LibrationConfigV2["scene"];
  chromeLayout: LibrationConfigV2["chrome"]["layout"];
  pinPresentation: LibrationConfigV2["pins"]["presentation"];
};

export function lookOf(config: LibrationConfigV2): ConfigLook {
  return structuredClone({
    scene: config.scene,
    chromeLayout: config.chrome.layout,
    pinPresentation: config.pins.presentation,
  });
}

/** Puts `look` into `draft` and leaves the rest of the draft alone. */
export function applyLook(draft: LibrationConfigV2, look: ConfigLook): void {
  const copy = structuredClone(look);
  draft.scene = copy.scene;
  draft.chrome.layout = copy.chromeLayout;
  draft.pins.presentation = copy.pinPresentation;
}

/** The look of a fresh install. */
export function factoryLook(): ConfigLook {
  return lookOf(normalizeLibrationConfig(appConfigToV2(getActiveAppConfig())));
}

/** Compares looks taken from normalized configurations. */
export function sameLook(a: ConfigLook, b: ConfigLook): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
