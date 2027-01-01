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
import type { DisplayTimeConfig } from "../../config/appConfig";
import { resolveReferenceFrameCivilTimeZone } from "../../core/displayTimeReference";
import { formatWallClockInTimeZone } from "../../core/timeFormat";
import { effectiveDemoWallClockZone } from "../config/demoTimeStartIso";

/** Hours and minutes the way the rest of the display gives them. */
export function flightClock(displayTime: DisplayTimeConfig): (utcMs: number) => string {
  const { topBandMode } = displayTime;
  const timeZone = effectiveDemoWallClockZone(
    topBandMode,
    resolveReferenceFrameCivilTimeZone(displayTime),
  );
  return (utcMs) =>
    formatWallClockInTimeZone(utcMs, timeZone, topBandMode === "local12", {
      includeSeconds: false,
    });
}
