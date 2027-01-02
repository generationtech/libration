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
import {
  applyCityLabelsPresentationToScene,
  applyFlightRoutesPresentationToScene,
  applyLocatorGridPresentationToScene,
  applyOppositesPresentationToScene,
  applyRoutesPresentationToScene,
  applyShippingLanesPresentationToScene,
  cityLabelsPresentationFromScene,
  flightRoutesPresentationFromScene,
  locatorGridPresentationFromScene,
  oppositesPresentationFromScene,
  routesPresentationFromScene,
  shippingLanesPresentationFromScene,
  type SceneConfig,
} from "../../../config/v2/sceneConfig";
import { ASTRONOMY_PATH_THICKNESS_IDS } from "../../../core/astronomyOverlayStrokeAppearance";
import {
  CITY_LABELS_DENSITY_IDS,
  CITY_LABELS_SIZE_IDS,
} from "../../../core/cityLabelsPresentation";
import { FLIGHT_ROUTES_DENSITY_IDS } from "../../../core/flightRoutes";
import {
  ConfigCheckboxRow,
  ConfigColorRow,
  ConfigSelectRow,
  capitalizedOptions,
} from "../ConfigFieldRows";
import type { EditScene } from "../sceneEdit";

export function PlacesTopic(props: { scene: SceneConfig; edit?: EditScene }): ReactElement {
  const { scene, edit } = props;
  const routes = routesPresentationFromScene(scene);
  const opposites = oppositesPresentationFromScene(scene);
  const lanes = shippingLanesPresentationFromScene(scene);
  const flights = flightRoutesPresentationFromScene(scene);
  const cities = cityLabelsPresentationFromScene(scene);
  const locators = locatorGridPresentationFromScene(scene);
  return (
    <>
      <ConfigColorRow
        label="City label color"
        value={cities.color}
        onChange={edit && ((color) => edit((s) => applyCityLabelsPresentationToScene(s, { color })))}
      />
      <ConfigSelectRow
        label="City label size"
        value={cities.size}
        options={capitalizedOptions(CITY_LABELS_SIZE_IDS)}
        onChange={edit && ((size) => edit((s) => applyCityLabelsPresentationToScene(s, { size })))}
      />
      <ConfigSelectRow
        label="How many cities"
        value={cities.density}
        options={capitalizedOptions(CITY_LABELS_DENSITY_IDS)}
        onChange={
          edit && ((density) => edit((s) => applyCityLabelsPresentationToScene(s, { density })))
        }
      />
      <ConfigCheckboxRow
        label="Capitals only"
        checked={cities.capitalsOnly}
        onChange={
          edit &&
          ((capitalsOnly) => edit((s) => applyCityLabelsPresentationToScene(s, { capitalsOnly })))
        }
      />
      <ConfigColorRow
        label="Route color"
        value={routes.strokeColor}
        onChange={
          edit && ((strokeColor) => edit((s) => applyRoutesPresentationToScene(s, { strokeColor })))
        }
      />
      <ConfigSelectRow
        label="Route thickness"
        value={routes.strokeThickness}
        options={capitalizedOptions(ASTRONOMY_PATH_THICKNESS_IDS)}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applyRoutesPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Route names and lengths"
        checked={routes.showLabels}
        onChange={
          edit && ((showLabels) => edit((s) => applyRoutesPresentationToScene(s, { showLabels })))
        }
      />
      <ConfigColorRow
        label="Opposite point color"
        value={opposites.color}
        onChange={edit && ((color) => edit((s) => applyOppositesPresentationToScene(s, { color })))}
      />
      <ConfigCheckboxRow
        label="Opposite point names"
        checked={opposites.showLabels}
        onChange={
          edit &&
          ((showLabels) => edit((s) => applyOppositesPresentationToScene(s, { showLabels })))
        }
      />
      <ConfigColorRow
        label="Shipping lane color"
        value={lanes.strokeColor}
        onChange={
          edit &&
          ((strokeColor) => edit((s) => applyShippingLanesPresentationToScene(s, { strokeColor })))
        }
      />
      <ConfigSelectRow
        label="Shipping lane thickness"
        value={lanes.strokeThickness}
        options={capitalizedOptions(ASTRONOMY_PATH_THICKNESS_IDS)}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applyShippingLanesPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Strait and port names"
        checked={lanes.showNames}
        onChange={
          edit &&
          ((showNames) => edit((s) => applyShippingLanesPresentationToScene(s, { showNames })))
        }
      />
      <ConfigColorRow
        label="Flight route color"
        value={flights.strokeColor}
        onChange={
          edit &&
          ((strokeColor) => edit((s) => applyFlightRoutesPresentationToScene(s, { strokeColor })))
        }
      />
      <ConfigSelectRow
        label="Flight route thickness"
        value={flights.strokeThickness}
        options={capitalizedOptions(ASTRONOMY_PATH_THICKNESS_IDS)}
        onChange={
          edit &&
          ((strokeThickness) =>
            edit((s) => applyFlightRoutesPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigSelectRow
        label="How many flight routes"
        value={flights.density}
        options={capitalizedOptions(FLIGHT_ROUTES_DENSITY_IDS)}
        onChange={
          edit && ((density) => edit((s) => applyFlightRoutesPresentationToScene(s, { density })))
        }
      />
      <ConfigCheckboxRow
        label="Airport city names"
        title="Left to the city labels while those are on."
        checked={flights.showNames}
        onChange={
          edit &&
          ((showNames) => edit((s) => applyFlightRoutesPresentationToScene(s, { showNames })))
        }
      />
      <ConfigColorRow
        label="Locator grid color"
        value={locators.strokeColor}
        onChange={edit && ((strokeColor) => edit((s) => applyLocatorGridPresentationToScene(s, { strokeColor })))}
      />
      <ConfigSelectRow
        label="Locator grid thickness"
        value={locators.strokeThickness}
        options={capitalizedOptions(ASTRONOMY_PATH_THICKNESS_IDS)}
        onChange={
          edit && ((strokeThickness) => edit((s) => applyLocatorGridPresentationToScene(s, { strokeThickness })))
        }
      />
      <ConfigCheckboxRow
        label="Locator names"
        checked={locators.showNames}
        onChange={edit && ((showNames) => edit((s) => applyLocatorGridPresentationToScene(s, { showNames })))}
      />
    </>
  );
}
