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
      return `Today’s lookups are used up.${retryAtMs === undefined ? "" : ` There are more from ${clock(retryAtMs)}.`} A key of your own can give you more: Config → Extras.`;
    }
    case "keyNeeded":
      return "On this site you need a key of your own to look up flights. It is free: Config → Extras.";
    case "keyRefused":
      return provider === "openSky"
        ? "OpenSky refused your account. Check the client ID and its secret under Config → Extras."
        : `${name} refused your key. Check it under Config → Extras.`;
    case "unreachable":
      return `${name} cannot be reached at the moment.`;
    case "noRelay":
      return "Flights need the server that belongs to this app, and this copy is served without it.";
    case "tooMany":
      return "Too many requests at once. Try again in a minute.";
    case "notOffered":
      return "This site does not offer this.";
    case "badRequest":
    case "forbidden":
      return "The server did not accept the request.";
  }
}
