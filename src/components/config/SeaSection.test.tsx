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

/** @vitest-environment happy-dom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { defaultLibrationConfigV2, type LibrationConfigV2 } from "../../config/v2/librationConfig";
import { applyLayerEnablementToScene, layerOpacityFromScene } from "../../config/v2/sceneConfig";
import { NO_COLOR_MAP_STATUSES } from "../../lifecycle/colorMapStatus";
import { SeaSection } from "./SeaSection";

afterEach(cleanup);

describe("the Sea topic", () => {
  it("has a key and an opacity for each of the three", () => {
    let config: LibrationConfigV2 = defaultLibrationConfigV2();
    const usual = layerOpacityFromScene(config.scene, "seaIce");
    render(
      <SeaSection
        config={config}
        updateConfig={(edit) => {
          const draft = structuredClone(config);
          edit(draft);
          config = draft;
        }}
      />,
    );
    expect(screen.getAllByRole("img", { name: /Color key/ })).toHaveLength(3);
    fireEvent.change(screen.getByLabelText("Sea ice opacity"), { target: { value: "0.4" } });
    expect(layerOpacityFromScene(config.scene, "seaIce")).toBe(0.4);
    expect(layerOpacityFromScene(config.scene, "seaTemperature")).toBe(usual);
    fireEvent.click(screen.getByText("Reset sea ice opacity"));
    expect(layerOpacityFromScene(config.scene, "seaIce")).toBe(usual);
  });

  it("says which day is shown, or how to turn the layer on", () => {
    const colorMapStatuses = {
      ...NO_COLOR_MAP_STATUSES,
      seaTemperature: { hint: "shown" as const, dayMs: Date.UTC(2026, 11, 31), daysBehind: 0 },
    };
    render(<SeaSection config={defaultLibrationConfigV2()} colorMapStatuses={colorMapStatuses} />);
    expect(screen.getByTestId("seaTemperature-topic-status").textContent).toBe(
      "Sea temperature of December 31, 2026.",
    );
    expect(screen.getByTestId("seaIce-topic-status").textContent).toMatch(/Turn on Sea ice/);
  });

  it("warns that two sets of colors mix only while both are shown", () => {
    const config = defaultLibrationConfigV2();
    const withLayers = (seaTemperatureAnomaly: boolean) => ({
      ...config,
      scene: applyLayerEnablementToScene(config.scene, { seaTemperature: true, seaTemperatureAnomaly }),
    });
    const shown = { hint: "shown" as const, dayMs: Date.UTC(2026, 11, 31), daysBehind: 0 };
    const both = { ...NO_COLOR_MAP_STATUSES, seaTemperature: shown, seaTemperatureAnomaly: shown };
    const tooEarly = { ...both, seaTemperatureAnomaly: { ...shown, hint: "before" as const, dayMs: null } };
    const { rerender } = render(<SeaSection config={withLayers(false)} colorMapStatuses={both} />);
    expect(screen.queryByTestId("sea-mixed-hint")).toBeNull();
    rerender(<SeaSection config={withLayers(true)} colorMapStatuses={tooEarly} />);
    expect(screen.queryByTestId("sea-mixed-hint")).toBeNull();
    rerender(<SeaSection config={withLayers(true)} colorMapStatuses={both} />);
    expect(screen.getByTestId("sea-mixed-hint")).toBeTruthy();
  });
});
