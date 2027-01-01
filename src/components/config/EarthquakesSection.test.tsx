/** @vitest-environment happy-dom */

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

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NO_ARCHIVE_STATUSES } from "../../app/archiveStatus";
import { defaultLibrationConfigV2, type LibrationConfigV2 } from "../../config/v2/librationConfig";
import {
  applyLayerEnablementToScene,
  earthquakePresentationFromScene,
} from "../../config/v2/sceneConfig";
import { EarthquakesSection } from "./EarthquakesSection";

afterEach(cleanup);

describe("earthquake settings", () => {
  it("chooses a month, one color, and no fading", () => {
    let config: LibrationConfigV2 = defaultLibrationConfigV2();
    config.scene = applyLayerEnablementToScene(config.scene, { earthquakes: true });
    const section = () => (
      <EarthquakesSection
        config={config}
        updateConfig={(edit) => {
          const draft = structuredClone(config);
          edit(draft);
          config = draft;
        }}
        archiveStatuses={{ ...NO_ARCHIVE_STATUSES, earlierEarthquakes: "loading" }}
      />
    );
    const { rerender } = render(section());
    expect(screen.queryByTestId("earlier-earthquakes-status")).toBeNull();
    expect(screen.getByLabelText("Colors by depth").textContent).toMatch(/70 to 300 km/);

    fireEvent.change(screen.getByLabelText("Maximum age"), { target: { value: "30d" } });
    rerender(section());
    expect(screen.getByTestId("earlier-earthquakes-status").textContent).toMatch(/^Loading/);
    expect(screen.queryByText(/older than a week/)).toBeNull();

    fireEvent.change(screen.getByLabelText("Minimum magnitude"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Color by"), { target: { value: "plain" } });
    fireEvent.click(screen.getByLabelText("Fade with age"));
    rerender(section());
    expect(screen.getByText(/older than a week are shown from magnitude 2.5/)).toBeTruthy();
    expect(screen.queryByLabelText("Colors by depth")).toBeNull();
    expect(earthquakePresentationFromScene(config.scene)).toMatchObject({
      maxAge: "30d",
      minMagnitude: "1",
      colorBy: "plain",
      fadeWithAge: false,
    });
  });
});
