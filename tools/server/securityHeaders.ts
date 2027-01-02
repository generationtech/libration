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
/** What a browser may do with the page: run this app's own code, and ask these places for live data. */

/** Everything the page itself asks for live data. A test compares it with the source. */
export const LIVE_DATA_ORIGINS: readonly string[] = [
  "https://air-quality-api.open-meteo.com",
  "https://api.wheretheiss.at",
  "https://celestrak.org",
  "https://drought.emergency.copernicus.eu",
  "https://earthquake.usgs.gov",
  "https://eonet.gsfc.nasa.gov",
  "https://gibs.earthdata.nasa.gov",
  "https://maps.effis.emergency.copernicus.eu",
  "https://nowcoast.noaa.gov",
  "https://ogs-arco-ocean.s3.eu-south-1.amazonaws.com",
  "https://services.swpc.noaa.gov",
  "https://storage.googleapis.com",
  "https://view.eumetsat.int",
  "https://www.gdacs.org",
  "https://www.jma.go.jp",
];

const LIVE = LIVE_DATA_ORIGINS.join(" ");

const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  `img-src 'self' blob: data: ${LIVE}`,
  `connect-src 'self' blob: data: ${LIVE}`,
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

export function securityHeaders(origin: string): Readonly<Record<string, string>> {
  return {
    "content-security-policy": CONTENT_SECURITY_POLICY,
    "cross-origin-opener-policy": "same-origin",
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-content-type-options": "nosniff",
    ...(origin.startsWith("https:") ? { "strict-transport-security": "max-age=31536000" } : {}),
  };
}
