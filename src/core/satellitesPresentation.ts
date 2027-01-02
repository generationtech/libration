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

/** Which satellites are drawn, and how. */

import { normalizeAstronomyPathColorCss } from "./astronomyOverlayStrokeAppearance";

/** In the order in which one that is in several of them is drawn: once, for the first. */
export const SATELLITE_GROUP_IDS = [
  "tiangong",
  "hubble",
  "weather",
  "navigation",
  "amateur",
  "bright",
] as const;
export type SatelliteGroupId = (typeof SATELLITE_GROUP_IDS)[number];

/** Spacecraft of their own, drawn larger and named first. */
export function isMainSpacecraft(group: SatelliteGroupId): boolean {
  return group === "tiangong" || group === "hubble";
}

/** Whose areas are drawn: of Tiangong, Hubble, and the clicked one; of all; or of none. */
export const SATELLITE_AREAS = ["main", "all", "none"] as const;
export type SatelliteAreas = (typeof SATELLITE_AREAS)[number];

export type SatelliteGroupLook = { readonly shown: boolean; readonly color: string };

export type SatellitesPresentation = {
  readonly groups: Readonly<Record<SatelliteGroupId, SatelliteGroupLook>>;
  readonly areas: SatelliteAreas;
  readonly paths: boolean;
  readonly names: boolean;
};

export function shownSatelliteGroups({ groups }: SatellitesPresentation): SatelliteGroupId[] {
  return SATELLITE_GROUP_IDS.filter((id) => groups[id].shown);
}

const DEFAULT_GROUPS: SatellitesPresentation["groups"] = {
  tiangong: { shown: true, color: "#ff9d6e" },
  hubble: { shown: true, color: "#c9a8ff" },
  weather: { shown: false, color: "#7fd8a4" },
  navigation: { shown: false, color: "#7db4ff" },
  amateur: { shown: false, color: "#ff8fc0" },
  bright: { shown: false, color: "#ffe58a" },
};

export function normalizeSatellitesPresentation(raw: unknown): SatellitesPresentation {
  const o = asRecord(raw);
  const groups = asRecord(o.groups);
  const look = (id: SatelliteGroupId): SatelliteGroupLook => {
    const { shown, color } = asRecord(groups[id]);
    const fallback = DEFAULT_GROUPS[id];
    return {
      shown: typeof shown === "boolean" ? shown : fallback.shown,
      color: normalizeAstronomyPathColorCss(color, fallback.color),
    };
  };
  return {
    groups: Object.fromEntries(
      SATELLITE_GROUP_IDS.map((id) => [id, look(id)]),
    ) as SatellitesPresentation["groups"],
    areas: SATELLITE_AREAS.find((areas) => areas === o.areas) ?? "main",
    paths: o.paths !== false,
    names: o.names !== false,
  };
}

function asRecord(raw: unknown): Record<string, unknown> {
  return raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}
