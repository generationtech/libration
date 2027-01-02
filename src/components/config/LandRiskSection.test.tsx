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

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { defaultLibrationConfigV2, type LibrationConfigV2 } from "../../config/v2/librationConfig";
import { applyLayerEnablementToScene, layerOpacityFromScene } from "../../config/v2/sceneConfig";
import { NO_COLOR_MAP_STATUSES } from "../../lifecycle/colorMapStatus";
import { LandRiskSection } from "./LandRiskSection";

afterEach(cleanup);

describe("the Fire danger and drought topic", () => {
  it("names every class of both, and sets how solid each looks", () => {
    let config: LibrationConfigV2 = defaultLibrationConfigV2();
    render(
      <LandRiskSection
        config={config}
        updateConfig={(edit) => {
          const draft = structuredClone(config);
          edit(draft);
          config = draft;
        }}
      />,
    );
    const [fire, drought] = screen.getAllByRole("list", { name: "Color key" });
    expect(within(fire!).getAllByRole("listitem")).toHaveLength(6);
    expect(within(fire!).getByText("Low: clear")).toBeTruthy();
    expect(within(drought!).getAllByRole("listitem")).toHaveLength(3);
    fireEvent.change(screen.getByLabelText("Drought opacity"), { target: { value: "0.4" } });
    expect(layerOpacityFromScene(config.scene, "drought")).toBe(0.4);
    expect(layerOpacityFromScene(config.scene, "fireDanger")).not.toBe(0.4);
  });

  it("says that one covers the other only while both are shown", () => {
    const base = defaultLibrationConfigV2();
    const config = {
      ...base,
      scene: applyLayerEnablementToScene(base.scene, { fireDanger: true, drought: true }),
    };
    const shown = { hint: "shown" as const, dayMs: Date.UTC(2026, 11, 1), daysBehind: 0 };
    const { rerender } = render(
      <LandRiskSection config={config} colorMapStatuses={{ ...NO_COLOR_MAP_STATUSES, drought: shown }} />,
    );
    expect(screen.queryByTestId("land-risk-mixed-hint")).toBeNull();
    rerender(
      <LandRiskSection
        config={config}
        colorMapStatuses={{ ...NO_COLOR_MAP_STATUSES, drought: shown, fireDanger: shown }}
      />,
    );
    expect(screen.getByTestId("land-risk-mixed-hint")).toBeTruthy();
  });
});
