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
 * UI-only topic areas for the Data configuration tab. Not persisted — editor navigation only.
 * Distinct from enabled event types, which are durable playback source config.
 */
export type DataTopicId = "time" | "eventPlayback" | "providers";

export const DATA_TOPIC_IDS: readonly DataTopicId[] = ["time", "eventPlayback", "providers"];

export const DEFAULT_DATA_TOPIC: DataTopicId = "time";

export function labelForDataTopic(id: DataTopicId): string {
  switch (id) {
    case "time":
      return "Time";
    case "eventPlayback":
      return "Event playback";
    case "providers":
      return "Data providers";
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

export function descriptionForDataTopic(id: DataTopicId): string {
  switch (id) {
    case "time":
      return "Show the scene at another date and time, and play it at any speed.";
    case "eventPlayback":
      return "Step through eclipses, seasons, supermoons, conjunctions, and Milky Way viewing windows.";
    case "providers":
      return "Who the flights come from. Each provider answers you directly, on your own terms with them.";
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}
