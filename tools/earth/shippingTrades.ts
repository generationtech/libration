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

/** The great cargo ports, the trades between them, and the narrows on the way. Chosen by hand. */

import type { LonLat } from "../../src/core/greatCircle";

const at = (latDeg: number, lonDeg: number): LonLat => ({ lonDeg, latDeg });

export const PORTS: Readonly<Record<string, LonLat>> = {
  Shanghai: at(31.0, 122.1),
  Ningbo: at(29.9, 122.0),
  Qingdao: at(36.0, 120.4),
  "Hong Kong": at(22.25, 114.15),
  Busan: at(35.05, 129.05),
  Yokohama: at(35.4, 139.7),
  Kaohsiung: at(22.6, 120.25),
  Singapore: at(1.22, 103.88),
  Manila: at(14.55, 120.9),
  Jakarta: at(-6.08, 106.88),
  Colombo: at(6.95, 79.83),
  Mumbai: at(18.93, 72.83),
  "Jebel Ali": at(25.02, 55.05),
  "Ras Tanura": at(26.65, 50.17),
  Jeddah: at(21.45, 39.13),
  Mombasa: at(-4.07, 39.67),
  Durban: at(-29.88, 31.05),
  "Cape Town": at(-33.9, 18.42),
  Lagos: at(6.42, 3.38),
  Dakar: at(14.68, -17.42),
  "Tanger Med": at(35.95, -5.5),
  Piraeus: at(37.94, 23.62),
  Genoa: at(44.4, 8.92),
  Valencia: at(39.44, -0.31),
  Odesa: at(46.48, 30.76),
  Rotterdam: at(51.98, 4.05),
  Hamburg: at(53.87, 8.7),
  "Gdańsk": at(54.42, 18.75),
  "New York": at(40.5, -73.95),
  Savannah: at(32.03, -80.85),
  Houston: at(29.35, -94.75),
  "Los Angeles": at(33.73, -118.26),
  Vancouver: at(49.29, -123.25),
  Santos: at(-24.0, -46.3),
  "Buenos Aires": at(-34.6, -58.36),
  Callao: at(-12.05, -77.16),
  "Valparaíso": at(-33.03, -71.62),
  "Port Hedland": at(-20.3, 118.57),
  Fremantle: at(-32.05, 115.73),
  Melbourne: at(-37.95, 144.9),
  Sydney: at(-33.97, 151.22),
  Auckland: at(-36.84, 174.78),
};

/** Each pair once. A lane is as busy as the number of them that take it. */
export const TRADES: Readonly<Record<string, readonly string[]>> = {
  Shanghai: ["Rotterdam", "Hamburg", "Piraeus", "Genoa", "Los Angeles", "Vancouver", "New York", "Savannah", "Singapore", "Santos", "Port Hedland", "Sydney", "Jebel Ali", "Durban", "Callao", "Ras Tanura"],
  Ningbo: ["Rotterdam", "Los Angeles", "Singapore", "Jebel Ali", "Houston", "Ras Tanura"],
  Qingdao: ["Los Angeles", "Singapore", "Port Hedland", "Rotterdam", "Santos"],
  Busan: ["Los Angeles", "Vancouver", "Singapore", "Rotterdam", "New York", "Ras Tanura"],
  Yokohama: ["Los Angeles", "Vancouver", "Singapore", "Port Hedland", "Houston", "Ras Tanura", "Sydney"],
  "Hong Kong": ["Rotterdam", "Los Angeles", "Singapore", "Manila", "Jebel Ali", "Sydney", "Kaohsiung"],
  Kaohsiung: ["Los Angeles", "Singapore", "Yokohama"],
  Singapore: ["Rotterdam", "Hamburg", "Genoa", "Jebel Ali", "Colombo", "Mumbai", "Fremantle", "Melbourne", "Jakarta", "Durban", "Ras Tanura", "Manila", "Jeddah", "Santos"],
  Mumbai: ["Rotterdam", "Jebel Ali", "Durban", "New York", "Mombasa"],
  Colombo: ["Rotterdam", "Jebel Ali", "Fremantle", "Mombasa"],
  "Ras Tanura": ["Rotterdam", "Houston", "Genoa", "Durban", "Mumbai"],
  "Jebel Ali": ["Mombasa", "Rotterdam", "Jeddah"],
  "Cape Town": ["Rotterdam", "Singapore", "Santos", "New York", "Durban", "Lagos", "Fremantle"],
  Lagos: ["Rotterdam", "New York", "Santos", "Tanger Med", "Mumbai"],
  Dakar: ["Rotterdam", "Tanger Med", "Lagos"],
  Odesa: ["Piraeus", "Tanger Med", "Mumbai", "Shanghai"],
  Rotterdam: ["New York", "Savannah", "Houston", "Santos", "Buenos Aires", "Tanger Med", "Gdańsk", "Hamburg", "Callao", "Los Angeles", "Piraeus"],
  "Gdańsk": ["Hamburg", "New York"],
  Genoa: ["New York", "Tanger Med", "Piraeus", "Valencia"],
  Valencia: ["New York", "Santos", "Tanger Med", "Piraeus"],
  "New York": ["Savannah", "Santos", "Houston"],
  Houston: ["Santos", "Tanger Med"],
  "Los Angeles": ["Vancouver", "Callao", "Auckland", "Sydney", "Valparaíso"],
  Santos: ["Buenos Aires"],
  "Valparaíso": ["Callao", "New York", "Rotterdam", "Buenos Aires"],
  Callao: ["New York"],
  Sydney: ["Melbourne", "Auckland", "Singapore"],
  Melbourne: ["Fremantle", "Auckland"],
  Auckland: ["Houston", "New York"],
};

/** Too narrow for the grid. The first and last place of each is in open water. */
export const PASSAGES: readonly (readonly LonLat[])[] = [
  // Suez.
  [at(32.1, 32.5), at(31.27, 32.32), at(30.58, 32.33), at(30.3, 32.38), at(29.92, 32.56), at(29.4, 32.62), at(28.6, 33.05), at(27.85, 33.75), at(27.2, 34.4)],
  // Panama.
  [at(9.8, -79.95), at(9.35, -79.93), at(9.2, -79.88), at(9.1, -79.7), at(8.93, -79.56), at(8.4, -79.35), at(7.9, -79.3)],
  // The Dardanelles, the Sea of Marmara, and the Bosporus.
  [at(39.6, 25.4), at(40.02, 26.15), at(40.13, 26.38), at(40.21, 26.4), at(40.4, 26.7), at(40.6, 27.3), at(40.85, 28.5), at(40.98, 28.98), at(41.05, 29.05), at(41.12, 29.08), at(41.22, 29.12), at(41.6, 29.4)],
  // Gibraltar.
  [at(35.9, -7.0), at(35.93, -5.9), at(35.95, -5.5), at(36.0, -5.25), at(36.1, -4.4)],
  // Dover.
  [at(50.25, -0.6), at(50.75, 1.1), at(51.1, 1.6), at(51.6, 2.5)],
  // The Great Belt.
  [at(57.9, 10.5), at(57.4, 11.4), at(56.4, 11.6), at(55.7, 10.85), at(55.3, 11.0), at(54.7, 10.8), at(54.5, 11.4), at(54.5, 12.2), at(54.9, 13.0)],
  // Malacca and Singapore.
  [at(6.3, 97.4), at(4.3, 99.6), at(2.75, 101.05), at(1.95, 102.2), at(1.2, 103.35), at(1.13, 103.7), at(1.22, 103.88), at(1.28, 104.15), at(1.32, 104.4), at(1.5, 104.8)],
  // Bab-el-Mandeb.
  [at(14.3, 42.3), at(13.4, 42.8), at(12.65, 43.3), at(12.1, 44.1)],
  // Juan de Fuca.
  [at(48.5, -125.6), at(48.48, -124.8), at(48.25, -123.9), at(48.22, -123.45), at(48.35, -123.15), at(48.55, -123.22), at(48.7, -123.23), at(48.8, -122.98), at(49.1, -123.38), at(49.29, -123.25)],
  // Port Phillip.
  [at(-37.95, 144.9), at(-38.3, 144.62), at(-38.7, 144.4)],
  // Tokyo Bay.
  [at(35.4, 139.7), at(35.2, 139.77), at(34.95, 139.7), at(34.5, 140.0)],
  // The River Plate.
  [at(-34.6, -58.36), at(-34.85, -57.4), at(-35.3, -56.0), at(-35.7, -54.8)],
  // Between Cape Malea and Kythira.
  [at(36.2, 22.3), at(36.42, 22.93), at(36.42, 23.15), at(36.55, 23.4), at(37.0, 23.7)],
  // Gaspar, between Sumatra and Borneo.
  [at(0.3, 105.9), at(-1.6, 107.0), at(-2.5, 107.15), at(-3.4, 107.0)],
  // Sunda.
  [at(-5.1, 106.4), at(-5.6, 105.95), at(-5.92, 105.75), at(-6.3, 105.2), at(-6.9, 104.8)],
  // Lombok.
  [at(-7.8, 115.95), at(-8.35, 115.85), at(-8.8, 115.75), at(-9.3, 115.6)],
  // Hauraki Gulf: the nearest sea to Auckland is the harbour on the other coast.
  [at(-36.84, 174.78), at(-36.65, 174.95), at(-36.2, 174.9), at(-35.5, 174.9)],
  // Hormuz.
  [at(25.2, 57.3), at(26.0, 56.75), at(26.55, 56.45), at(26.2, 55.5)],
];

/** Names for the map. All are at sea or on a canal. */
export const NARROWS: Readonly<Record<string, LonLat>> = {
  "Suez Canal": at(30.58, 32.33),
  "Panama Canal": at(9.1, -79.7),
  "Strait of Malacca": at(2.75, 101.05),
  "Strait of Gibraltar": at(35.95, -5.6),
  "Bab-el-Mandeb": at(12.65, 43.3),
  "Strait of Hormuz": at(26.55, 56.45),
  "Strait of Dover": at(51.0, 1.45),
  Bosporus: at(41.12, 29.08),
};
