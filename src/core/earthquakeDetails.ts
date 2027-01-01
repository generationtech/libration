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

/** What the card of a clicked earthquake says: only what USGS says of it. */

import { formatEarthquakeMarkerLabel, type EarthquakeDepthClass, earthquakeDepthClass } from "./earthquakePresentation";
import { utcHour } from "./tropicalStorms";

export type EarthquakeRecord = {
  readonly magnitude?: number;
  readonly eventTimeMs?: number;
  readonly depthKm?: number;
  /** As USGS gives them. */
  readonly properties?: Readonly<Record<string, unknown>>;
};

export type EarthquakeLink = { readonly label: string; readonly href: string };

export type EarthquakeText = {
  readonly name: string;
  readonly details: readonly string[];
  readonly links: readonly EarthquakeLink[];
};

const USGS_ORIGIN = "https://earthquake.usgs.gov/";
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** The Modified Mercalli scale in the words of USGS, from I. */
const SHAKING = [
  ["I", "Shaking too weak to feel"],
  ["II", "Weak shaking"],
  ["III", "Weak shaking"],
  ["IV", "Shaking up to light"],
  ["V", "Shaking up to moderate"],
  ["VI", "Shaking up to strong"],
  ["VII", "Shaking up to very strong"],
  ["VIII", "Shaking up to severe"],
  ["IX", "Shaking up to violent"],
  ["X", "Shaking up to extreme"],
] as const;

/** What the colors of a PAGER alert stand for. */
const EXPECTED_DAMAGE: Readonly<Record<string, string>> = {
  green: "Little or no damage expected",
  yellow: "Some damage possible",
  orange: "Serious damage likely",
  red: "Widespread damage likely",
};

const DEPTH_WORD: Readonly<Record<EarthquakeDepthClass, string>> = {
  shallow: "Shallow",
  intermediate: "Fairly deep",
  deep: "Deep",
};

export function describeEarthquake(quake: EarthquakeRecord, utcMs: number): EarthquakeText {
  const { eventTimeMs, depthKm, properties = {} } = quake;
  const number = (key: string): number | null => {
    const value = properties[key];
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  };
  const text = (key: string): string => {
    const value = properties[key];
    return typeof value === "string" ? value.trim() : "";
  };
  const details: string[] = [];
  const type = text("type");
  if (type !== "" && type !== "earthquake") {
    details.push(`${type[0]!.toUpperCase()}${type.slice(1)}, not an earthquake`);
  }
  if (eventTimeMs !== undefined) {
    details.push(`${utcHour(eventTimeMs)}, ${timeSince(utcMs - eventTimeMs)}`);
  }
  if (depthKm !== undefined) {
    const km = Math.max(0, Math.round(depthKm));
    details.push(`${DEPTH_WORD[earthquakeDepthClass(depthKm)]}, ${km} km down`);
  }
  const shaking = number("mmi");
  if (shaking !== null) {
    const [degree, words] = SHAKING[Math.min(10, Math.max(1, Math.round(shaking))) - 1]!;
    details.push(`${words} (${degree})`);
  }
  const felt = number("felt");
  if (felt !== null && felt > 0) {
    details.push(
      felt === 1 ? "1 person reported feeling it" : `${felt.toLocaleString("en-US")} people reported feeling it`,
    );
  }
  const damage = EXPECTED_DAMAGE[text("alert")];
  if (damage) details.push(damage);
  if (text("status") === "automatic") details.push("Not yet checked by a seismologist");

  const links: EarthquakeLink[] = [];
  const page = text("url");
  if (page.startsWith(USGS_ORIGIN)) links.push({ label: "More from USGS", href: page });
  // USGS sets this for any large earthquake at sea. It does not mean that there was a tsunami.
  const mayMatter = eventTimeMs !== undefined && utcMs - eventTimeMs <= DAY_MS;
  if (number("tsunami") === 1 && mayMatter) {
    details.push("Large and at sea: look for tsunami notices");
    links.push({ label: "Tsunami notices", href: "https://www.tsunami.gov/" });
  }
  return {
    name: formatEarthquakeMarkerLabel(quake.magnitude, text("place")) ?? "Earthquake",
    details,
    links,
  };
}

function timeSince(ms: number): string {
  const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return count(minutes, "minute");
  if (ms < 2 * DAY_MS) return count(Math.floor(ms / HOUR_MS), "hour");
  return count(Math.floor(ms / DAY_MS), "day");
}
