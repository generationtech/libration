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
import {
  LAND_RISK_KINDS,
  LAND_RISK_STEPS,
  type LandRiskKind,
} from "../../core/landRisk";
import { NO_COLOR_MAP_STATUSES, type ColorMapStatuses } from "../../lifecycle/colorMapStatus";
import { ColorMapPart } from "./ColorMapPart";
import type { UpdateConfig } from "./sceneEdit";

const PARTS: readonly Readonly<{ kind: LandRiskKind; title: string; about: string }>[] = [
  {
    kind: "fireDanger",
    title: "Fire danger",
    about:
      "How easily a fire would spread, from how hot, dry, and windy the weather is and has been. It does not say that anything burns: Wildfires does. Where the danger is low, and in bare desert, the map shows through. One map a day since January 2024, and a forecast for the next eight days.",
  },
  {
    kind: "drought",
    title: "Drought",
    about:
      "Where too little rain, dry soil, and weak plants are likely to harm crops, and how badly. One map for every ten days since January 2010, out about a month later.",
  },
];

/** A swatch and a name for each class. */
function RiskKey({ kind }: { kind: LandRiskKind }): ReactElement {
  return (
    <ul className="config-class-key" aria-label="Color key">
      {LAND_RISK_STEPS[kind].map(({ name, color }) => (
        <li key={name}>
          <span
            className="config-class-key__swatch"
            style={{ backgroundColor: `rgba(${color.join(", ")})` }}
          />
          {color[3] === 0 ? `${name}: clear` : name}
        </li>
      ))}
    </ul>
  );
}

export function LandRiskSection({
  config,
  updateConfig,
  colorMapStatuses = NO_COLOR_MAP_STATUSES,
}: {
  config: LibrationConfigV2;
  updateConfig?: UpdateConfig;
  colorMapStatuses?: ColorMapStatuses;
}): ReactElement {
  const areMixed = LAND_RISK_KINDS.every(
    (kind) => isSceneLayerEnabled(config.scene, kind) && colorMapStatuses[kind]?.dayMs != null,
  );
  return (
    <>
      {PARTS.map((part) => (
        <ColorMapPart
          key={part.kind}
          {...part}
          colorKey={<RiskKey kind={part.kind} />}
          config={config}
          updateConfig={updateConfig}
          status={colorMapStatuses[part.kind]}
        />
      ))}
      {areMixed ? (
        <p className="config-section__hint" data-testid="land-risk-mixed-hint">
          Fire danger covers Drought where both are high. Turn it off to see all of the drought.
        </p>
      ) : null}
      <p className="config-section__hint">
        Click the land to read it there. Data from the Copernicus Emergency Management Service: the
        Global Wildfire Information System, and the Global Drought Observatory.
      </p>
    </>
  );
}
