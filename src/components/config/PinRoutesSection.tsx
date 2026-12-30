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

/** The part of the Pins tab where routes from pin to pin are made. */

import type { ReactElement } from "react";
import { pinPlaces, type PinRouteConfig } from "../../config/pinRoutes";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import { addPinRoute } from "../../config/v2/pins";
import { ConfigControlRow } from "./ConfigControlRow";
import { ConfigCheckboxRow, ConfigSelectRow } from "./ConfigFieldRows";

const NO_STOP = "";

export function PinRoutesSection(props: {
  config: LibrationConfigV2;
  updateConfig?: (updater: (draft: LibrationConfigV2) => void) => void;
}): ReactElement {
  const { config, updateConfig } = props;
  const places = pinPlaces(config.pins.custom).map(({ id, name }) => ({ value: id, label: name }));
  const patch =
    updateConfig &&
    ((id: string, change: Partial<PinRouteConfig>) =>
      updateConfig((draft) => {
        draft.pins.routes = draft.pins.routes.map((r) => (r.id === id ? { ...r, ...change } : r));
      }));
  return (
    <section className="config-section" aria-labelledby="config-pins-routes-heading">
      <h2 id="config-pins-routes-heading" className="config-section__title">
        Routes
      </h2>
      <p className="config-section__hint">
        The shortest way over the globe from pin to pin, with its length. Shown while the Your routes
        layer is on.
      </p>
      <div className="config-custom-pins">
        {config.pins.routes.map(({ id, label, stopIds, enabled }, i) => {
          const name = `Route ${i + 1}`;
          return (
            <div key={id} className="config-custom-pins__row" role="group" aria-label={name}>
              <ConfigControlRow label="Name">
                <input
                  type="text"
                  className="config-input"
                  value={label}
                  placeholder="Names of the stops"
                  disabled={!patch}
                  aria-label={`${name} name`}
                  onChange={patch && ((e) => patch(id, { label: e.currentTarget.value }))}
                />
              </ConfigControlRow>
              {[...stopIds, NO_STOP].map((stopId, at) => (
                <ConfigSelectRow
                  key={at}
                  label={stopId ? `Stop ${at + 1}` : "Add a stop"}
                  ariaLabel={`${name} stop ${at + 1}`}
                  value={stopId}
                  options={[{ value: NO_STOP, label: stopId ? "Remove" : "Choose a pin" }, ...places]}
                  onChange={
                    patch &&
                    ((next) =>
                      patch(id, {
                        stopIds: [...stopIds.slice(0, at), next, ...stopIds.slice(at + 1)].filter(
                          (stop) => stop !== NO_STOP,
                        ),
                      }))
                  }
                />
              ))}
              <ConfigCheckboxRow
                label="Enabled"
                ariaLabel={`Show ${name.toLowerCase()} on map`}
                checked={enabled}
                onChange={patch && ((checked) => patch(id, { enabled: checked }))}
              />
              <div className="config-custom-pins__actions">
                <button
                  type="button"
                  className="config-button"
                  disabled={!updateConfig}
                  aria-label={`Delete ${name.toLowerCase()}`}
                  onClick={
                    updateConfig &&
                    (() =>
                      updateConfig((draft) => {
                        draft.pins.routes = draft.pins.routes.filter((r) => r.id !== id);
                      }))
                  }
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="config-section__actions">
        <button
          type="button"
          className="config-button"
          disabled={!updateConfig}
          onClick={updateConfig && (() => updateConfig(addPinRoute))}
        >
          Add route
        </button>
      </p>
    </section>
  );
}
