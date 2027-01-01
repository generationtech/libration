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
import type { AircraftWatchState } from "../../app/aircraftWatch";
import { isAircraftTime } from "../../core/liveAircraft";
import { FLIGHT_PROVIDERS } from "../../relay/flightProviders";
import { flightProblemText } from "./flightProblemText";

/** What there is to say about all aircraft while their layer is on. */
export function aircraftStatusText(
  { snapshot, problem }: AircraftWatchState,
  nowMs: number,
  isLive: boolean,
  clock: (utcMs: number) => string,
): string {
  const isShown = snapshot !== null && isAircraftTime(snapshot, nowMs);
  if (!isShown && !isLive) {
    return "Aircraft are shown at the present time only.";
  }
  const trouble = problem && problemText(problem, clock);
  if (!isShown) {
    return trouble ?? "Asking for all aircraft…";
  }
  const count = snapshot.aircraft.length;
  const { name } = FLIGHT_PROVIDERS[snapshot.provider];
  return [
    `${count.toLocaleString("en-US")} aircraft in the air, as ${name} heard ${count === 1 ? "it" : "them"} at ${clock(snapshot.atMs)}, and moved on since.`,
    "Amber below 10,000 ft, gold below 28,000 ft, white above.",
    trouble && `Not brought up to date: ${trouble}`,
  ]
    .filter(Boolean)
    .join(" ");
}

function problemText(
  problem: NonNullable<AircraftWatchState["problem"]>,
  clock: (utcMs: number) => string,
): string {
  switch (problem.code) {
    case "keyNeeded":
      return "To see all aircraft you need your own free OpenSky account. Config → Extras says how to get one.";
    case "notOffered":
      return "This site does not offer all aircraft. A copy of Libration on your own computer does.";
    case "quota":
      return `Your OpenSky account has used up what it may ask for today.${problem.retryAtMs === undefined ? "" : ` It goes on at ${clock(problem.retryAtMs)}.`}`;
    default:
      return flightProblemText(problem, clock);
  }
}
