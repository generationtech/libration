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

import type { ReactElement } from "react";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import { isSceneLayerEnabled } from "../../config/v2/sceneConfig";
import type { SeaKind } from "../../core/seaInColor";
import { NO_COLOR_MAP_STATUSES, type ColorMapStatuses } from "../../lifecycle/colorMapStatus";
import { NO_WEATHER_STATUSES, type WeatherStatuses } from "../../lifecycle/weatherStatus";
import { ColorMapPart } from "./ColorMapPart";
import { FlowPart } from "./FlowPart";
import { SeaKey } from "./SeaKey";
import type { UpdateConfig } from "./sceneEdit";

const PARTS: readonly Readonly<{ kind: SeaKind; title: string; about: string }>[] = [
  {
    kind: "seaTemperature",
    title: "Sea temperature",
    about: "How warm the surface of the sea is. The lighter, the warmer.",
  },
  {
    kind: "seaTemperatureAnomaly",
    title: "Warmer or colder sea",
    about:
      "How far the sea is from what is usual there on that day of the year. Where it is as usual, the map shows through. A long orange or red band along the equator in the eastern Pacific is El Niño, a blue one La Niña.",
  },
  {
    kind: "seaIce",
    title: "Sea ice",
    about:
      "How much of the sea is covered by ice, from 15% on, which is where its edge is usually drawn.",
  },
];

export function SeaSection({
  config,
  updateConfig,
  colorMapStatuses = NO_COLOR_MAP_STATUSES,
  weatherStatuses = NO_WEATHER_STATUSES,
}: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  colorMapStatuses?: ColorMapStatuses;
  weatherStatuses?: WeatherStatuses;
}): ReactElement {
  const isShown = (kind: SeaKind) =>
    isSceneLayerEnabled(config.scene, kind) && colorMapStatuses[kind]?.dayMs != null;
  const areMixed = isShown("seaTemperature") && isShown("seaTemperatureAnomaly");
  return (
    <>
      {PARTS.map((part) => (
        <ColorMapPart
          key={part.kind}
          {...part}
          colorKey={<SeaKey kind={part.kind} />}
          config={config}
          updateConfig={updateConfig}
          status={colorMapStatuses[part.kind]}
        />
      ))}
      {areMixed ? (
        <p className="config-section__hint" data-testid="sea-mixed-hint">
          Sea temperature and Warmer or colder sea are both on, so their colors mix. Turn one off to
          read the other by its key.
        </p>
      ) : null}
      <p className="config-section__hint">
        One map a day, out one or two days later. Click the sea to read it there. Past times reach
        back to September 2002, and sea temperature to September 1981. Data from NASA JPL (GHRSST
        MUR), and before September 2002 from NOAA (AVHRR-OI), through NASA GIBS.
      </p>
      {(["waves", "seaCurrents"] as const).map((kind) => (
        <FlowPart
          key={kind}
          kind={kind}
          config={config}
          updateConfig={updateConfig}
          statuses={weatherStatuses}
        />
      ))}
    </>
  );
}
