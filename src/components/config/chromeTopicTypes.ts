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

/**
 * UI-only topic areas for the Chrome configuration tab. Not persisted — editor navigation only.
 */
export type ChromeTopicId =
  | "referenceAndClock"
  | "bottomHud"
  | "topBand"
  | "hourIndicators"
  | "tickTape"
  | "natoTimezone";

export const CHROME_TOPIC_IDS: readonly ChromeTopicId[] = [
  "referenceAndClock",
  "bottomHud",
  "topBand",
  "hourIndicators",
  "tickTape",
  "natoTimezone",
];

export const DEFAULT_CHROME_TOPIC: ChromeTopicId = "referenceAndClock";

export function labelForChromeTopic(id: ChromeTopicId): string {
  switch (id) {
    case "referenceAndClock":
      return "Reference time";
    case "bottomHud":
      return "Clock readout";
    case "topBand":
      return "Top band";
    case "hourIndicators":
      return "Hour markers";
    case "tickTape":
      return "Tick marks";
    case "natoTimezone":
      return "Zone letters";
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

export function descriptionForChromeTopic(id: ChromeTopicId): string {
  switch (id) {
    case "referenceAndClock":
      return "The time zone the clocks follow, and the meridian the top band is read at.";
    case "bottomHud":
      return "The date and time at the lower left. It follows the reference time zone and hour format.";
    case "topBand":
      return "The hours across the top of the map, and how much of the screen they take.";
    case "hourIndicators":
      return "The numbers in the top band. The hour format changes only the labels, and UTC labels are always text.";
    case "tickTape":
      return "The tick marks under the hour numbers.";
    case "natoTimezone":
      return "The NATO time zone letters under the hours.";
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}
