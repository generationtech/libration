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
import type { FlightWatchProblem } from "../../app/flightWatch";
import { FLIGHT_PROVIDERS } from "../../relay/flightProviders";

/** Why a flight is not shown, or no longer brought up to date, and what can be done about it. */
export function flightProblemText(
  problem: FlightWatchProblem,
  clock: (utcMs: number) => string,
): string {
  const provider = "provider" in problem ? problem.provider : undefined;
  const name = provider ? FLIGHT_PROVIDERS[provider].name : "The provider";
  switch (problem.code) {
    case "notFound":
      return "Nobody hears this flight now. It may not be in the air, be out of reach of the receivers on the ground, or fly under another call sign.";
    case "noPosition":
      return "This flight is in the air, but it does not say where.";
    case "quota": {
      const { retryAtMs } = problem;
      return `Today’s lookups are used up.${retryAtMs === undefined ? "" : ` There are more from ${clock(retryAtMs)}.`} A key of your own can give you more: Config → Data → Data providers.`;
    }
    case "keyRefused":
      return `${name} refused your key. Check it under Config → Data → Data providers.`;
    case "unreachable":
      return `${name} cannot be reached at the moment.`;
    case "noRelay":
      return "Flights need the helper program that runs with this app on your own computer, and this copy runs without it.";
    case "storage":
      return "The helper program could not read or save its keys.";
    case "badRequest":
    case "forbidden":
      return "The helper program did not accept the request.";
  }
}
