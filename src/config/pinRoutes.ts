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

/** Routes from pin to pin, and where the pins are. */

import type { LonLat } from "../core/greatCircle";
import { REFERENCE_CITIES } from "../data/referenceCities";

/** Saved in v2 `pins.routes`. A route follows its stops when they are moved. */
export type PinRouteConfig = {
  id: string;
  /** Empty for the names of the stops. */
  label: string;
  /** Ids of reference cities and custom pins, in order. With fewer than two there is nothing to draw. */
  stopIds: readonly string[];
  enabled: boolean;
};

export type PinPlace = LonLat & { readonly id: string; readonly name: string };

type CustomPin = { id: string; label: string; latitude: number; longitude: number };

/** Every pin there is, shown on the map or not. */
export function pinPlaces(customPins: readonly CustomPin[]): PinPlace[] {
  return [
    ...REFERENCE_CITIES.map(({ id, name, latitude, longitude }) => ({
      id,
      name,
      latDeg: latitude,
      lonDeg: longitude,
    })),
    ...customPins.map(({ id, label, latitude, longitude }) => ({
      id,
      name: label.trim() || "Unnamed pin",
      latDeg: latitude,
      lonDeg: longitude,
    })),
  ];
}

/** Drops what is not a route or has an id already used, and stops that are no longer there. */
export function normalizePinRoutes(
  raw: unknown,
  customPins: readonly CustomPin[],
): PinRouteConfig[] {
  const stops = new Set(pinPlaces(customPins).map(({ id }) => id));
  const routes = new Map<string, PinRouteConfig>();
  for (const item of Array.isArray(raw) ? (raw as unknown[]) : []) {
    const { id, label, stopIds, enabled } = (item ?? {}) as Record<string, unknown>;
    if (typeof id === "string" && id !== "" && Array.isArray(stopIds) && !routes.has(id)) {
      routes.set(id, {
        id,
        label: typeof label === "string" ? label : "",
        stopIds: stopIds.filter((stop): stop is string => stops.has(stop as string)),
        enabled: enabled !== false,
      });
    }
  }
  return [...routes.values()];
}

/** The routes to draw. */
export function resolvePinRoutes(config: {
  readonly pinRoutes: readonly PinRouteConfig[];
  readonly customPins: readonly CustomPin[];
}): { name: string; stops: PinPlace[] }[] {
  const places = new Map(pinPlaces(config.customPins).map((place) => [place.id, place]));
  return config.pinRoutes.flatMap(({ enabled, label, stopIds }) => {
    const stops = stopIds.flatMap((id) => places.get(id) ?? []);
    return enabled && stops.length >= 2
      ? [{ name: label.trim() || stops.map(({ name }) => name).join(" – "), stops }]
      : [];
  });
}
