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

import { useMemo, type ReactElement } from "react";
import { factoryLook, lookOf, sameLook } from "../../config/factoryLook";
import type { LibrationConfigV2 } from "../../config/v2/librationConfig";
import { ConfigControlRow } from "./ConfigControlRow";

export type FactoryLookUiProps = {
  /** Whether a look replaced by the factory one can still be put back. */
  canUndo: boolean;
  onRestore: () => void;
  onUndo: () => void;
};

export function FactoryLookSection({
  config,
  canUndo,
  onRestore,
  onUndo,
}: FactoryLookUiProps & { config: LibrationConfigV2 }): ReactElement {
  const factory = useMemo(factoryLook, []);
  const isFactory = sameLook(lookOf(config), factory);
  return (
    <section className="config-section" aria-labelledby="config-factory-look-heading">
      <h2 id="config-factory-look-heading" className="config-section__title">
        Factory look
      </h2>
      <p className="config-section__hint">
        Puts the map, layers, colors, sizes, and fonts back to how they first came. Your city, time
        zone, hour format, pins, and saved configurations stay.
      </p>
      <ConfigControlRow label={isFactory ? "In use now" : "Changed from factory"}>
        {/* Undo is offered only until the look is edited again, so it never discards newer edits. */}
        {isFactory && canUndo ? (
          <button type="button" className="config-button" onClick={onUndo}>
            Undo restore
          </button>
        ) : (
          <button type="button" className="config-button" disabled={isFactory} onClick={onRestore}>
            Restore factory look
          </button>
        )}
      </ConfigControlRow>
    </section>
  );
}
