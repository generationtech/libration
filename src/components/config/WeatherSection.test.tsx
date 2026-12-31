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
import { WeatherSection } from "./WeatherSection";

afterEach(cleanup);

const statusText = () => screen.getByTestId("aurora-topic-status").textContent;

describe("the aurora in the Weather topic", () => {
  it("sets and resets its brightness, and leaves the clouds alone", () => {
    let config: LibrationConfigV2 = defaultLibrationConfigV2();
    const clouds = layerOpacityFromScene(config.scene, "globalCloudsIr");
    const usual = layerOpacityFromScene(config.scene, "aurora");
    render(
      <WeatherSection
        config={config}
        updateConfig={(edit) => {
          const draft = structuredClone(config);
          edit(draft);
          config = draft;
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText("Aurora brightness"), { target: { value: "0.4" } });
    expect(layerOpacityFromScene(config.scene, "aurora")).toBe(0.4);
    expect(layerOpacityFromScene(config.scene, "globalCloudsIr")).toBe(clouds);
    fireEvent.click(screen.getByText("Reset aurora brightness"));
    expect(layerOpacityFromScene(config.scene, "aurora")).toBe(usual);
  });

  it("says what is shown, or why nothing is", () => {
    const off = defaultLibrationConfigV2();
    const on = { ...off, scene: applyLayerEnablementToScene(off.scene, { aurora: true }) };
    const { rerender } = render(<WeatherSection config={off} />);
    expect(statusText()).toMatch(/Turn on Aurora/);
    rerender(<WeatherSection config={on} productTimeLiveEnough={false} auroraStatus={null} />);
    expect(statusText()).toMatch(/none is shown at another time/);
    const auroraStatus = { hint: "shown" as const, forecastTimeMs: Date.UTC(2026, 11, 31, 0, 58) };
    rerender(<WeatherSection config={on} productTimeLiveEnough auroraStatus={auroraStatus} />);
    expect(statusText()).toBe("Aurora forecast for 00:58 UTC.");
  });
});
