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
import { areaDates, dateBoundaries, shortDateName } from "../core/civilDates";
import {
  type CivilDatesPresentation,
  normalizeCivilDatesPresentation,
} from "../core/civilDatesPresentation";
import { getOverlayReadabilityFrameOrCompute } from "../core/overlayReadabilityFrame";
import { createAreaOffsetsReader, type AreaOffsets } from "../core/timeZoneClocks";
import type { TimeZoneMap } from "../core/timeZoneMap";
import { outlineAreas } from "../core/timeZoneMapOutline";
import { CIVIL_DATES_KIND, type CivilDatesPayload } from "./civilDatesPayload";
import { TIME_ZONE_MAP_CREDIT } from "./timeZonesLayer";
import type { Layer, LayerState, TimeContext } from "./types";

export const CIVIL_DATES_LAYER_ID = "layer.civilDates";

type Drawn = Pick<CivilDatesPayload, "dateLine" | "midnight" | "tinted" | "dateNames">;

/** What date it is around the Earth: the date line, midnight by the clock, and the date on each side. */
export function createCivilDatesLayer(
  options: {
    zIndex?: number;
    opacity?: number;
    presentation?: CivilDatesPresentation;
    /** Off when another layer already credits the same source. */
    showCredit?: boolean;
  } = {},
): Layer {
  const opacity = options.opacity ?? 1;
  const presentation = normalizeCivilDatesPresentation(options.presentation);
  const credit = options.showCredit === false ? null : TIME_ZONE_MAP_CREDIT;
  const readOffsets = createAreaOffsetsReader();
  let last: { offsets: AreaOffsets; key: string; drawn: Drawn } | null = null;

  const draw = (map: TimeZoneMap, utcMs: number): Drawn => {
    const offsets = readOffsets(map, utcMs);
    const dates = areaDates(offsets, utcMs);
    const key = dates.join(";");
    if (last?.offsets !== offsets || last.key !== key) {
      last = {
        offsets,
        key,
        drawn: {
          ...dateBoundaries(map, offsets, dates),
          // Taking turns, no area's color changes but at its own midnight.
          tinted: presentation.showTint
            ? outlineAreas(map, (area) => dates[area]!.length > 0 && dates[area]![0]! % 2 !== 0)
            : [],
          dateNames: presentation.showNames
            ? dates.map((days) => days.map(shortDateName).join(" / "))
            : [],
        },
      };
    }
    return last.drawn;
  };

  return {
    id: CIVIL_DATES_LAYER_ID,
    name: "Dates",
    enabled: true,
    zIndex: options.zIndex ?? SCENE_LAYER_Z_INDEX_WHEN_UNSCOPED,
    type: "vector",
    updatePolicy: { type: "perFrame" },
    getState(time: TimeContext): LayerState {
      if (!time.timeZoneMap) {
        return { visible: false, opacity, data: null };
      }
      const frame = getOverlayReadabilityFrameOrCompute(time);
      const data: CivilDatesPayload = {
        kind: CIVIL_DATES_KIND,
        ...draw(time.timeZoneMap, time.now),
        credit,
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
