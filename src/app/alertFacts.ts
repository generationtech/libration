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

/** What alerts need: the places they are about, the sources to read, and what those have brought. */

import { twoline2satrec } from "satellite.js";
import type { AlertSettings } from "../config/alertSettings";
import type { LibrationConfigV2 } from "../config/v2/librationConfig";
import type { AlertFacts, AlertPlace } from "../core/alerts";
import { magnitudeFromEarthquakeProperties } from "../core/earthquakePresentation";
import { distanceKm } from "../core/greatCircle";
import { resolveReferenceCityObserverLocation } from "../core/referenceCityObserver";
import { REFERENCE_CITIES } from "../data/referenceCities";
import { mayShowAurora } from "../lifecycle/auroraStatus";
import type { DynamicDataLifecycleAttachment } from "../lifecycle/dynamicDataLifecycleHostTypes";
import {
  USGS_EARTHQUAKES_SOURCE_ID,
  VOLCANOES_SOURCE_ID,
} from "../lifecycle/dynamicPointFeaturesSourceCatalog";
import { AURORA_FORECAST_SOURCE_ID } from "../lifecycle/dynamicScalarGridSourceCatalog";
import { ISS_ORBITAL_TRACK_SOURCE_ID } from "../lifecycle/dynamicTracksSourceCatalog";
import { resolveAuthoritativeIssCanonicalPositionFromAttachment } from "../lifecycle/issAuthoritativePosition";
import { tleLinesFromTrackProperties } from "../lifecycle/issOrbitalTrackAcquisition";
import { eruptionsOfView } from "../lifecycle/volcanoArchive";

const SAME_PLACE_KM = 30;

/** The user's own pins that are on, and the reference city unless a pin is there. */
export function alertPlaces({ pins, chrome }: LibrationConfigV2): AlertPlace[] {
  const places = pins.custom
    .filter(({ enabled }) => enabled)
    .map(({ id, label, latitude, longitude }) => ({
      id,
      name: label.trim() || "your pin",
      lonDeg: longitude,
      latDeg: latitude,
    }));
  const home = resolveReferenceCityObserverLocation(chrome.displayTime);
  if (home === null) return places;
  const city = {
    id: home.cityId,
    name: REFERENCE_CITIES.find(({ id }) => id === home.cityId)?.name ?? home.cityId,
    lonDeg: home.longitudeDeg,
    latDeg: home.latitudeDeg,
  };
  return places.some((place) => distanceKm(place, city) < SAME_PLACE_KM) ? places : [city, ...places];
}

export type AlertSources = {
  readonly earthquakes: boolean;
  readonly volcanoes: boolean;
  readonly tropicalStorms: boolean;
  readonly aurora: boolean;
  readonly orbitalTracks: boolean;
};

/** The sources to read, which are none that could not lead to an alert. */
export function sourcesForAlerts(settings: AlertSettings, hasPlaces: boolean): AlertSources {
  const { earthquakes, eruptions, storms, aurora, iss, where } = settings;
  const canBeTold = where === "everywhere" || hasPlaces;
  return {
    earthquakes: earthquakes.on && canBeTold,
    volcanoes: eruptions.on && canBeTold,
    tropicalStorms: storms.on && hasPlaces,
    aurora: aurora.on && hasPlaces,
    orbitalTracks: iss.on && hasPlaces,
  };
}

export function alertFacts(
  data: DynamicDataLifecycleAttachment,
  sources: AlertSources,
  nowMs: number,
): AlertFacts {
  const volcanoes = sources.volcanoes ? data.getPreparedPointFeatures(VOLCANOES_SOURCE_ID) : null;
  const aurora = sources.aurora ? data.getPreparedScalarGrid(AURORA_FORECAST_SOURCE_ID) : null;
  return {
    earthquakes: sources.earthquakes ? earthquakesOf(data) : [],
    eruptions: volcanoes ? eruptionsOfView(volcanoes) : [],
    storms: (sources.tropicalStorms && data.getPreparedStorms?.()?.storms) || [],
    aurora:
      aurora && mayShowAurora(aurora, nowMs)
        ? { grid: aurora.grid, forecastMs: aurora.validTimeMs }
        : null,
    iss: sources.orbitalTracks ? issOrbitOf(data, nowMs) : null,
  };
}

function earthquakesOf(data: DynamicDataLifecycleAttachment): AlertFacts["earthquakes"] {
  const view = data.getPreparedPointFeatures(USGS_EARTHQUAKES_SOURCE_ID);
  if (view === null || view.origin === "fixture") return [];
  return view.features.map(({ id, lonDeg, latDeg, depthKm, validTimeMs, properties }) => {
    const magnitude = magnitudeFromEarthquakeProperties(properties);
    return {
      id,
      lonDeg,
      latDeg,
      ...(magnitude === undefined ? {} : { magnitude }),
      ...(depthKm === undefined ? {} : { depthKm }),
      ...(validTimeMs === undefined ? {} : { eventTimeMs: validTimeMs }),
      ...(properties === undefined ? {} : { properties }),
    };
  });
}

/** Null too when its elements are too old to say where it is. */
function issOrbitOf(data: DynamicDataLifecycleAttachment, nowMs: number): AlertFacts["iss"] {
  if (resolveAuthoritativeIssCanonicalPositionFromAttachment(data, nowMs) === null) return null;
  const track = data.getPreparedTracks(ISS_ORBITAL_TRACK_SOURCE_ID)?.tracks[0];
  const tle = tleLinesFromTrackProperties(track?.properties);
  return tle && { satrec: twoline2satrec(tle.line1, tle.line2) };
}
