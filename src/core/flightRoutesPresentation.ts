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

import {
  normalizeAstronomyPathColorCss,
  normalizeAstronomyPathThicknessId,
  type AstronomyPathThicknessId,
} from "./astronomyOverlayStrokeAppearance";
import { FLIGHT_ROUTES_DENSITY_IDS, type FlightRoutesDensityId } from "./flightRoutes";

export const DEFAULT_FLIGHT_ROUTES_RGB = "#a5ecdf";

export type FlightRoutesPresentation = {
  strokeColor: string;
  strokeThickness: AstronomyPathThicknessId;
  density: FlightRoutesDensityId;
  showNames: boolean;
};

export function normalizeFlightRoutesPresentation(raw: unknown): FlightRoutesPresentation {
  const o = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    strokeColor: normalizeAstronomyPathColorCss(o.strokeColor, DEFAULT_FLIGHT_ROUTES_RGB),
    strokeThickness: normalizeAstronomyPathThicknessId(o.strokeThickness),
    density: FLIGHT_ROUTES_DENSITY_IDS.find((id) => id === o.density) ?? "normal",
    showNames: o.showNames !== false,
  };
}
