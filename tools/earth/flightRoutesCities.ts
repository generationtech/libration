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

/** Airports that `airports.csv` has under another code than the source of the routes. */
export const AIRPORT_CODES: Readonly<Record<string, string>> = {
  EGCN: "GB-1212",
  HLLT: "LY-0019",
  OKBK: "OKKK",
  VDSR: "KH-0003",
};

/** The city or island that people fly to, where `airports.csv` has the town the airport is in. */
export const AIRPORT_CITIES: Readonly<Record<string, string>> = {
  EBBR: "Brussels",
  EDDF: "Frankfurt",
  EGPH: "Edinburgh",
  EPKK: "Kraków",
  FIMP: "Mauritius",
  FSIA: "Seychelles",
  GCLP: "Gran Canaria",
  GCRR: "Lanzarote",
  KDFW: "Dallas",
  KIAD: "Washington",
  KSTL: "St. Louis",
  LFML: "Marseille",
  LGAV: "Athens",
  LIMC: "Milan",
  LIPZ: "Venice",
  LIRN: "Naples",
  LMML: "Malta",
  LROP: "Bucharest",
  MMSD: "Los Cabos",
  MPTO: "Panama City",
  RCTP: "Taipei",
  RJAA: "Tokyo",
  ROAH: "Okinawa",
  SKBO: "Bogotá",
  UKBB: "Kyiv",
  VIDP: "Delhi",
  WADD: "Bali",
  WMKK: "Kuala Lumpur",
};
