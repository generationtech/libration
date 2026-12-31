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
/** The eruptions NASA listed as open on one day, for the `volcanoes` scenario. U.S. Government work. */

import type { PreparedPointFeaturesView } from "../lifecycle/dynamicPointFeaturesMaterializer";
import { VOLCANOES_SOURCE_ID } from "../lifecycle/dynamicPointFeaturesSourceCatalog";

export const VOLCANOES_SCENARIO_UTC = "2026-12-30T14:00:00.000Z";

export function buildVolcanoesScenarioView(): PreparedPointFeaturesView {
  const validTimeMs = Date.parse(VOLCANOES_SCENARIO_UTC);
  return {
    sourceId: VOLCANOES_SOURCE_ID,
    versionId: "volcanoes-recorded",
    features: RECORDED.map(([volcanoId, lonDeg, latDeg, start, name]) => ({
      id: volcanoId,
      lonDeg,
      latDeg,
      validTimeMs: Date.parse(start),
      properties: { volcanoId, name, endMs: null },
    })),
    validTimeMs,
    acquiredAtMs: validTimeMs,
    freshness: "ready",
    origin: "fixture",
    devAllowFixturePaint: true,
  };
}

/** Number in the Smithsonian's catalogue, longitude, latitude, listed since, name. */
const RECORDED: readonly (readonly [string, number, number, string, string])[] = [
  ["211040", 15.213, 38.789, "2022-08-07", "Stromboli"],
  ["211060", 14.999, 37.748, "2026-10-25", "Etna"],
  ["241040", 177.18, -37.52, "2026-10-30", "Whakaari/White Island"],
  ["243018", -176.43, -22.846, "2026-11-20", "Pelorus Reef"],
  ["251020", 145.037, -4.08, "2026-10-03", "Manam"],
  ["252010", 148.42, -5.525, "2026-05-08", "Langila"],
  ["257030", 167.835, -15.389, "2025-12-03", "Ambae"],
  ["257100", 169.447, -19.532, "2026-11-30", "Yasur"],
  ["261140", 100.474, -0.38, "2023-12-03", "Marapi"],
  ["262000", 105.4233, -6.1009, "2026-11-25", "Krakatau"],
  ["263250", 110.446, -7.54, "2021-01-07", "Merapi"],
  ["263300", 112.922, -8.108, "2020-01-18", "Semeru"],
  ["263310", 112.95, -7.942, "2026-11-05", "Tengger Caldera"],
  ["264230", 123.508, -8.274, "2025-02-19", "Lewotolok"],
  ["267020", 125.407, 2.781, "2026-12-08", "Karangtang"],
  ["268010", 127.8783, 1.6992, "2023-11-07", "Dukono"],
  ["268030", 127.63, 1.488, "2023-06-06", "Ibu"],
  ["272020", 123.13, 10.4096, "2025-09-10", "Kanlaon"],
  ["273030", 123.685, 13.257, "2026-01-07", "Mayon"],
  ["282030", 129.714, 29.638, "2024-08-02", "Suwanosejima"],
  ["282060", 130.305, 30.793, "2026-05-17", "Kikai"],
  ["282080", 130.657, 31.593, "2022-06-27", "Aira"],
  ["290360", 155.461, 50.324, "2026-10-26", "Chikurachki"],
  ["300190", 160.27, 54.596, "2025-08-25", "Krasheninnikov"],
  ["300270", 161.36, 56.653, "2024-08-17", "Sheveluch"],
  ["332010", -155.287, 19.421, "2024-12-23", "Kilauea"],
  ["341090", -98.622, 19.023, "2025-04-10", "Popocatepetl"],
  ["342030", -91.552, 14.757, "2020-03-18", "Santa Maria"],
  ["342090", -90.88, 14.473, "2002-01-04", "Fuego"],
  ["344040", -86.84, 12.606, "2026-05-30", "Telica"],
  ["344100", -86.1688, 11.9844, "2026-04-26", "Masaya"],
  ["351060", -76.3948, 2.3095, "2025-12-02", "Puracé"],
  ["352010", -77.65, -0.07, "2019-07-10", "Reventador"],
  ["352090", -78.341, -2.005, "2019-03-26", "Sangay"],
  ["354006", -71.857, -15.787, "2025-12-29", "Sabancaya"],
  ["357070", -71.378, -36.868, "2026-06-15", "Nevados del Chillan"],
];
