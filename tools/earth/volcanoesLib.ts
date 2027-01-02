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

/** Turns NOAA's list of volcanoes into the rows of the bundled one. */

import { LAST_ERUPTIONS, type LastEruption, type VolcanoRow } from "../../src/core/volcanoList";

export type NoaaVolcano = {
  readonly newNum?: number | null;
  readonly name: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly elevation?: number | null;
  readonly morphology?: string | null;
  readonly timeErupt?: string | null;
};

const NOT_VOLCANOES = new Set(["Not Volcanic", "Mud volcano"]);

const FORMS = new Map([
  ["Stratovolcanoes", "Stratovolcano"],
  ["Stratovolcano(es)", "Stratovolcano"],
  ["Shield", "Shield volcano"],
  ["Shield volcanoes", "Shield volcano"],
  ["Submarine", "Submarine volcano"],
  ["Submarine volcano?", "Submarine volcano"],
  ["Submarine volcanoes", "Submarine volcano"],
  ["Crater rows", "Row of craters"],
  ["Cone", "Volcanic cone"],
]);

/** `eruptedIds` are the volcanoes known to have erupted since 1964 from a newer list than NOAA's. */
export function volcanoRow(volcano: NoaaVolcano, eruptedIds: ReadonlySet<string>): VolcanoRow | null {
  const { newNum, latitude, longitude, elevation, morphology, timeErupt } = volcano;
  if (NOT_VOLCANOES.has(morphology ?? "")) {
    return null;
  }
  const id = newNum ? String(newNum) : null;
  const form = morphology === "Unknown" || !morphology ? null : (FORMS.get(morphology) ?? morphology);
  return [
    id,
    plainName(volcano.name),
    round(longitude),
    round(latitude),
    elevation ?? null,
    form,
    id !== null && eruptedIds.has(id) ? "D1" : lastEruption(timeErupt),
  ];
}

/** The list puts the word it sorts by first, as in "Ruiz, Nevado del", and short forms in some names. */
export function plainName(listed: string): string {
  const name = listed
    .replace(/\s+/g, " ")
    .replace(/\[([^\]]*)\]/, "($1)")
    .replace(/\bEPR\b/, "East Pacific Rise")
    .trim();
  if (name === "Unnamed") {
    return "Unnamed volcano";
  }
  const [, main, before] = /^([^,]+), (.+)$/.exec(name) ?? [];
  return main && before ? `${before}${/['’-]$/.test(before) ? "" : " "}${main}` : name;
}

function lastEruption(code: string | null | undefined): LastEruption | null {
  // Three entries have "U1" or "U7": undated, like "U".
  const known = code?.startsWith("U") && code !== "Unknown" ? "U" : code;
  return known && known in LAST_ERUPTIONS ? (known as LastEruption) : null;
}

function round(deg: number): number {
  return Math.round(deg * 1000) / 1000;
}
