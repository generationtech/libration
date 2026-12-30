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

import { SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED } from "../config/sceneLayerOrder";
import { getOverlayReadabilityFrameOrCompute } from "../core/overlayReadabilityFrame";
import { formatWallClockInTimeZone } from "../core/timeFormat";
import {
  createAreaOffsetsReader,
  isAtSea,
  linesWhereClocksDiffer,
  type AreaOffsets,
} from "../core/timeZoneClocks";
import type { TimeZoneMap, TimeZoneMapLine } from "../core/timeZoneMap";
import { formatUtcOffset } from "../core/timeZoneOffset";
import {
  type TimeZonesPresentation,
  normalizeTimeZonesPresentation,
} from "../core/timeZonesPresentation";
import { TIME_ZONES_KIND, type MapAreaLabel, type TimeZonesPayload } from "./timeZonesPayload";
import type { Layer, LayerState, TimeContext } from "./types";

export const TIME_ZONES_LAYER_ID = "layer.timeZones";

/** The licence of the borders asks for it wherever they are shown. */
export const TIME_ZONE_MAP_CREDIT = "Time zones © OpenStreetMap contributors";

/** Lines where the clocks change, and what they are set to on each side. */
export function createTimeZonesLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    presentation?: TimeZonesPresentation;
    hour12?: boolean;
  } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeTimeZonesPresentation(options.presentation);
  const hour12 = options.hour12 ?? false;
  const readOffsets = createAreaOffsetsReader();
  let lines: { of: AreaOffsets; borders: TimeZoneMapLine[]; seaEdges: TimeZoneMapLine[] } | null =
    null;
  return {
    id: TIME_ZONES_LAYER_ID,
    name: "Time zones",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      const map = time.timeZoneMap;
      if (!map) {
        return { visible: false, opacity, data: null };
      }
      const offsets = readOffsets(map, time.now);
      if (lines?.of !== offsets) {
        const all = linesWhereClocksDiffer(map, offsets);
        const touchesSea = (line: TimeZoneMapLine) =>
          isAtSea(map, line.left) || isAtSea(map, line.right);
        lines = {
          of: offsets,
          borders: all.filter((line) => !touchesSea(line)),
          seaEdges: all.filter(touchesSea),
        };
      }
      const frame = getOverlayReadabilityFrameOrCompute(time);
      const data: TimeZonesPayload = {
        kind: TIME_ZONES_KIND,
        borders: lines.borders,
        seaEdges: lines.seaEdges,
        labels:
          presentation.labels === "none"
            ? []
            : labelAreas(map, offsets, (hours) =>
                presentation.labels === "offset"
                  ? shortOffset(hours)
                  : formatWallClockInTimeZone(time.now + hours * 3_600_000, "UTC", hour12, {
                      includeSeconds: false,
                    }),
              ),
        credit: TIME_ZONE_MAP_CREDIT,
        presentation,
        readability: {
          nightVeil01: frame.globalReadabilityVeil01,
          overlayReadabilityLiftScale01: frame.substrateOverlayReadabilityLiftScale01,
        },
      };
      return { visible: true, opacity, data };
    },
  };
}

function labelAreas(
  map: TimeZoneMap,
  offsets: AreaOffsets,
  textFor: (offsetHours: number) => string,
): MapAreaLabel[] {
  const texts = new Map<number, string>();
  const cachedText = (hours: number): string => {
    let text = texts.get(hours);
    if (text === undefined) {
      text = textFor(hours);
      texts.set(hours, text);
    }
    return text;
  };
  return map.labels.flatMap(({ area, lonDeg, latDeg, radiusDeg }) => {
    const text = offsets[area]!.map(cachedText).join(" / ");
    return text === "" ? [] : [{ lonDeg, latDeg, radiusDeg, text, atSea: isAtSea(map, area) }];
  });
}

/** "+5:30". Only no offset keeps the name, since a bare zero says little. */
function shortOffset(hours: number): string {
  return hours === 0 ? "UTC" : formatUtcOffset(hours).slice("UTC".length);
}
