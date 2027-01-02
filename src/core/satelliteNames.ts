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

/** Catalogue names of satellites, such as "GPS BIIF-3  (PRN 24)" or "SL-16 R/B", made fit to read. */

export type SatelliteName = { readonly name: string; readonly what: string };

/** What a satellite of a group is, unless its name says more. */
export type SatelliteGroupKind = "main" | "bright" | "navigation" | "weather" | "amateur";

const WHAT: Record<SatelliteGroupKind, string> = {
  main: "Spacecraft",
  bright: "Satellite",
  navigation: "Navigation satellite",
  weather: "Weather satellite",
  amateur: "Amateur radio satellite",
};

/** Rockets by the codes the catalogue has for them. */
const ROCKETS: Readonly<Record<string, string>> = {
  "SL-3": "Vostok",
  "SL-4": "Soyuz",
  "SL-6": "Molniya",
  "SL-8": "Kosmos-3M",
  "SL-12": "Proton",
  "SL-14": "Tsyklon-3",
  "SL-16": "Zenit",
};

/** Words that are names in capitals, though they look like words. */
const CAPITALS: ReadonlySet<string> = new Set(["XRISM", "INSAT", "GAGAN", "EGNOS"]);

const FIXED: Readonly<Record<string, SatelliteName>> = {
  "CSS (TIANHE)": { name: "Tiangong", what: "Chinese space station" },
  HST: { name: "Hubble", what: "Space telescope" },
  "ISS (ZARYA)": { name: "International Space Station", what: "Space station" },
};

export function satelliteName(catalogueName: string, group: SatelliteGroupKind): SatelliteName {
  const raw = catalogueName
    .trim()
    .replace(/\s+/g, " ")
    // A long name is cut off, with an asterisk where the rest was.
    .replace(/ \([^)]*\*\)$/, "");
  return (
    FIXED[raw] ??
    rocketStage(raw) ??
    (group === "navigation" ? navigationSatellite(raw) : null) ?? {
      name: readable(raw),
      what: WHAT[group],
    }
  );
}

function rocketStage(raw: string): SatelliteName | null {
  const stage = /^(.*?)\+? R\/B(\(\d\))?$/.exec(raw);
  if (!stage) return null;
  const code = stage[1]!;
  const rocket = ROCKETS[code] ?? readable(code.replace(/^CZ-/, "LONG MARCH "));
  return { name: `${rocket} rocket stage`, what: "Left in orbit after a launch" };
}

function navigationSatellite(raw: string): SatelliteName | null {
  const [, before = raw, inside = ""] = /^(.*) \((.*)\)$/.exec(raw) ?? [];
  const system = (name: string, whose: string): SatelliteName => ({
    name,
    what: `Navigation satellite, ${whose}`,
  });
  const gps = /^PRN (\d+)$/.exec(inside);
  if (gps && raw.startsWith("GPS")) return system(`GPS ${gps[1]!}`, "United States");
  const galileo = /^GALILEO[ -](.+)$/.exec(inside);
  if (galileo) return system(`Galileo ${galileo[1]!}`, "European Union");
  if (raw.startsWith("COSMOS")) return system(`GLONASS ${inside || before.slice(7)}`, "Russia");
  if (raw.startsWith("BEIDOU")) return system(`BeiDou ${inside || before.slice(7)}`, "China");
  if (raw.startsWith("QZS")) return system(before, "Japan");
  const navic = /IRNSS-(\w+)/.exec(raw);
  if (navic) return system(`NavIC ${navic[1]!}`, "India");
  // The rest are communications satellites that carry a transmitter for it.
  return { name: readable(before), what: "Sends corrections for navigation" };
}

/** Words in capitals as names: "METEOSAT-9" is "Meteosat-9", while "NOAA 20" and "CYGFM05" stay. */
function readable(raw: string): string {
  return raw
    .replace(/^SZ-/, "SHENZHOU ")
    .replace(/^(TIANZHOU)-/, "$1 ")
    .replace(/[A-Z0-9]+/g, (word) =>
      /^[A-Z]{5,}$/.test(word) && !CAPITALS.has(word) ? word[0]! + word.slice(1).toLowerCase() : word,
    )
    .replace(/\b(AQUA|LONG|THOR|MODULE)\b/gi, (word) => word[0]!.toUpperCase() + word.slice(1).toLowerCase());
}
