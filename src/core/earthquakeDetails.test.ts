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
import { describeEarthquake } from "./earthquakeDetails";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 18, 15);
const page = "https://earthquake.usgs.gov/earthquakes/eventpage/us1";

describe("the card of an earthquake", () => {
  it("says all that USGS says of a great one", () => {
    const quake = {
      magnitude: 7.1,
      eventTimeMs: NOW - 3.5 * HOUR,
      depthKm: 79.744,
      properties: {
        place: "East of Hokkaido, Japan",
        type: "earthquake",
        felt: 1309,
        mmi: 7.2,
        alert: "yellow",
        tsunami: 1,
        status: "automatic",
        url: page,
      },
    };
    expect(describeEarthquake(quake, NOW)).toEqual({
      name: "M7.1 · East of Hokkaido, Japan",
      details: [
        "18 Dec, 11:30 UTC, 3 hours ago",
        "Fairly deep, 80 km down",
        "Shaking up to very strong (VII)",
        "1,309 people reported feeling it",
        "Some damage possible",
        "Not yet checked by a seismologist",
        "Large and at sea: look for tsunami notices",
      ],
      links: [
        { label: "More from USGS", href: page },
        { label: "Tsunami notices", href: "https://www.tsunami.gov/" },
      ],
    });
    // Notices matter on the day, not weeks later.
    const later = describeEarthquake(quake, NOW + 72 * HOUR);
    expect(later.details[0]).toBe("18 Dec, 11:30 UTC, 3 days ago");
    expect(later.links).toEqual([{ label: "More from USGS", href: page }]);
  });

  it("says no more than is known", () => {
    expect(describeEarthquake({}, NOW)).toEqual({ name: "Earthquake", details: [], links: [] });
    const unasked = { properties: { felt: null, mmi: null, alert: null, tsunami: 0 } };
    expect(describeEarthquake(unasked, NOW).details).toEqual([]);
  });

  it("puts an earthquake above sea level at no depth, and names what is not an earthquake", () => {
    const { details } = describeEarthquake(
      { depthKm: -1.4, eventTimeMs: NOW - 61_000, properties: { type: "quarry blast", felt: 1 } },
      NOW,
    );
    expect(details).toEqual([
      "Quarry blast, not an earthquake",
      "18 Dec, 14:58 UTC, 1 minute ago",
      "Shallow, 0 km down",
      "1 person reported feeling it",
    ]);
  });

  it("links to USGS only", () => {
    const quake = { properties: { url: "javascript:alert(1)" } };
    expect(describeEarthquake(quake, NOW).links).toEqual([]);
  });
});
