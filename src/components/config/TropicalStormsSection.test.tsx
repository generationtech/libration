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
import { tropicalStormsPresentationFromScene } from "../../config/v2/sceneConfig";
import { TropicalStormsSection } from "./TropicalStormsSection";

afterEach(cleanup);

describe("tropical storms in the Weather topic", () => {
  it("turns each part on and off, and sets how far ahead to look", () => {
    let config: LibrationConfigV2 = defaultLibrationConfigV2();
    render(
      <TropicalStormsSection
        config={config}
        updateConfig={(edit) => {
          const draft = structuredClone(config);
          edit(draft);
          config = draft;
        }}
      />,
    );
    fireEvent.click(screen.getByLabelText("Possible paths"));
    fireEvent.change(screen.getByLabelText("Look ahead"), { target: { value: "10" } });
    expect(tropicalStormsPresentationFromScene(config.scene)).toMatchObject({
      showRuns: false,
      showPlume: true,
      forecastDays: 10,
    });
  });

  it("says what is known of the storms, or how to see them", () => {
    const config = defaultLibrationConfigV2();
    const status = () => screen.getByTestId("tropical-storm-topic-status").textContent;
    const { rerender } = render(<TropicalStormsSection config={config} />);
    expect(status()).toMatch(/^Turn on Tropical storms/);
    const shown = { hint: "shown" as const, storms: "Milton, category 4", formingCount: 0, runsFromMs: null, isRecord: false };
    rerender(<TropicalStormsSection config={config} tropicalStormStatus={shown} />);
    expect(status()).toMatch(/^At the time shown: Milton, category 4\./);
  });
});
