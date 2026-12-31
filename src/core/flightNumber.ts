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
import { AIRLINES } from "./airlines";

/** What someone typed to name a flight, and what its aircraft may be calling itself. */
export type FlightQuery = {
  /** As one would write it: `LH 401`, or the call sign itself. */
  readonly label: string;
  readonly airlineName: string | null;
  /** Never empty; the likeliest first. */
  readonly callSigns: readonly string[];
};

const NUMBER = /^(?=.*[A-Z])([A-Z0-9]{2})0*([1-9]\d{0,3})$/;
const CALL_SIGN = /^([A-Z]{3})0*([1-9]\d{0,3}[A-Z]{0,2})$/;

/**
 * Reads a flight number (`LH 401`) or a call sign (`DLH401`, `BAW4KT`, `N123AB`). Null when it can
 * be neither.
 */
export function parseFlightQuery(text: string): FlightQuery | null {
  const typed = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const number = NUMBER.exec(typed);
  const airline = number && AIRLINES.find(({ iata }) => iata === number[1]);
  if (number && airline) {
    return {
      label: `${airline.iata} ${number[2]!}`,
      airlineName: airline.name,
      callSigns: airline.icao.map((code) => code + number[2]!),
    };
  }
  const callSign = CALL_SIGN.exec(typed);
  if (callSign) {
    const [, code, rest] = callSign;
    const operator = AIRLINES.find(({ icao }) => icao.includes(code!));
    return {
      label: operator && /^\d+$/.test(rest!) ? `${operator.iata} ${rest!}` : code! + rest!,
      airlineName: operator?.name ?? null,
      callSigns: [code! + rest!],
    };
  }
  return typed.length >= 3 && typed.length <= 8
    ? { label: typed, airlineName: null, callSigns: [typed] }
    : null;
}
