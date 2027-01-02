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

/** The volcanoes of the world, erupting or not, from the bundled list. `tools/earth/prepareVolcanoes.ts` writes it. */

import type { CardText } from "./cardText";
import type { LonLat } from "./greatCircle";
import { describeEruption, type VolcanicEruption } from "./volcanicEruptions";

/** When a volcano last erupted, as far as it is known: the classes of NOAA's list. */
export const LAST_ERUPTIONS = {
  D1: "1964 or later",
  D2: "1900 to 1963",
  D3: "1800 to 1899",
  D4: "1700 to 1799",
  D5: "1500 to 1699",
  D6: "between the years 1 and 1499",
  D7: "before the year 1",
  U: "probably in the last 12,000 years",
} as const;

export type LastEruption = keyof typeof LAST_ERUPTIONS;

export type Volcano = LonLat & {
  /** The Smithsonian's number, which the list of eruptions uses too. Some have none. */
  readonly id: string | null;
  readonly name: string;
  /** Of its top above the sea; below it if negative. */
  readonly heightM: number | null;
  /** Its form, such as "Shield volcano". */
  readonly form: string | null;
  readonly lastEruption: LastEruption | null;
};

/** One volcano in the file: number, name, longitude, latitude, height, form, last eruption. */
export type VolcanoRow = readonly [
  string | null,
  string,
  number,
  number,
  number | null,
  string | null,
  LastEruption | null,
];

export function decodeVolcanoList(bytes: Uint8Array): readonly Volcano[] {
  const rows = JSON.parse(new TextDecoder().decode(bytes)) as VolcanoRow[];
  return rows.map(([id, name, lonDeg, latDeg, heightM, form, lastEruption]) => ({
    id,
    name,
    lonDeg,
    latDeg,
    heightM,
    form,
    lastEruption,
  }));
}

/** Those without an eruption in the list, so that none is drawn twice. */
export function restingVolcanoes(
  volcanoes: readonly Volcano[],
  eruptions: readonly VolcanicEruption[],
): readonly Volcano[] {
  const erupting = new Set(eruptions.map(({ volcanoId }) => volcanoId));
  return volcanoes.filter(({ id }) => id === null || !erupting.has(id));
}

export function describeVolcano(volcano: Volcano): CardText {
  const { name, lastEruption } = volcano;
  return {
    name,
    details: [
      ...formAndHeight(volcano),
      lastEruption
        ? `Last known eruption: ${LAST_ERUPTIONS[lastEruption]}`
        : "When it last erupted is not known",
    ],
    links: [],
  };
}

/** What the bundled list knows of the volcano is added, once it is loaded. */
export function describeEruptingVolcano(
  eruption: VolcanicEruption,
  volcanoes: readonly Volcano[],
): CardText {
  const volcano = volcanoes.find(({ id }) => id === eruption.volcanoId);
  return {
    name: describeEruption(eruption),
    details: volcano ? formAndHeight(volcano) : [],
    links: [],
  };
}

function formAndHeight({ form, heightM }: Volcano): string[] {
  const height =
    heightM === null
      ? null
      : heightM < 0
        ? `top ${(-heightM).toLocaleString("en-US")} m under the sea`
        : `${heightM.toLocaleString("en-US")} m high`;
  const text = [form ?? (height && "Volcano"), height].filter(Boolean).join(", ");
  return text ? [text] : [];
}
