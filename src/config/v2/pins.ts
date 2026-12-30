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

/** Edits of the pins on the map. */

import type { MapPointPin } from "../../core/mapPoint";
import { haversineKm } from "../../core/eclipse/besselianGeographic";
import { REFERENCE_CITIES } from "../../data/referenceCities";
import { ALL_REFERENCE_CITY_IDS, type CustomPinConfig } from "../appConfig";
import type { LibrationConfigV2 } from "./librationConfig";
import { applyLayerEnablementToScene } from "./sceneConfig";

const SAME_PLACE_KM = 30;

export function addCustomPin(
  draft: LibrationConfigV2,
  pin: Pick<CustomPinConfig, "label" | "latitude" | "longitude">,
): void {
  draft.pins.custom = [...draft.pins.custom, { id: newCustomPinId(), ...pin, enabled: true }];
}

/**
 * Puts a pin on the map, and shows the pins if they are off, or nothing would be seen to happen. A place
 * that already has a pin gets no second one; a reference city shows its own, which knows the time there.
 */
export function addPinAt(draft: LibrationConfigV2, pin: MapPointPin): void {
  const isThere = (at: { readonly latitude: number; readonly longitude: number }): boolean =>
    haversineKm(at.latitude, at.longitude, pin.latDeg, pin.lonDeg) < SAME_PLACE_KM;
  const city = REFERENCE_CITIES.find((c) => c.name === pin.label && isThere(c));
  const own = draft.pins.custom.find((p) => p.label === pin.label && isThere(p));
  if (city) {
    showReferenceCity(draft, city.id, true);
  } else if (own) {
    draft.pins.custom = draft.pins.custom.map((p) => (p === own ? { ...p, enabled: true } : p));
  } else {
    const round = (deg: number): number => Math.round(deg * 1e4) / 1e4;
    addCustomPin(draft, {
      label: pin.label,
      latitude: round(pin.latDeg),
      longitude: round(pin.lonDeg),
    });
  }
  draft.scene = applyLayerEnablementToScene(draft.scene, { cityPins: true });
}

export function showReferenceCity(
  draft: LibrationConfigV2,
  cityId: string,
  visible: boolean,
): void {
  const selected = new Set(draft.pins.reference.visibleCityIds);
  if (visible) {
    selected.add(cityId);
  } else {
    selected.delete(cityId);
  }
  draft.pins.reference.visibleCityIds = ALL_REFERENCE_CITY_IDS.filter((id) =>
    selected.has(id),
  );
}

function newCustomPinId(): string {
  try {
    if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.randomUUID) {
      return `custom.${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    /* ignore */
  }
  return `custom.${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
