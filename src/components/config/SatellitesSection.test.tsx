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
import { defaultLibrationConfigV2, type LibrationConfigV2 } from "../../config/v2/librationConfig";
import { satellitesPresentationFromScene } from "../../config/v2/sceneConfig";
import { shownSatelliteGroups } from "../../core/satellitesPresentation";
import { SatellitesSection } from "./SatellitesSection";

afterEach(cleanup);

describe("satellites in the topic they share with the ISS", () => {
  it("chooses groups, and gives a color only to those that are shown", () => {
    let config: LibrationConfigV2 = defaultLibrationConfigV2();
    const section = () => (
      <SatellitesSection
        config={config}
        updateConfig={(edit) => {
          const draft = structuredClone(config);
          edit(draft);
          config = draft;
        }}
      />
    );
    const { rerender } = render(section());
    expect(screen.queryByLabelText("Weather satellites color")).toBeNull();
    fireEvent.click(screen.getByLabelText("Weather satellites"));
    rerender(section());
    fireEvent.change(screen.getByLabelText("Weather satellites color"), {
      target: { value: "#ff0000" },
    });
    rerender(section());
    fireEvent.click(screen.getByLabelText("Hubble"));
    rerender(section());
    fireEvent.change(screen.getByLabelText("Visibility areas"), { target: { value: "all" } });
    const look = satellitesPresentationFromScene(config.scene);
    expect(shownSatelliteGroups(look)).toEqual(["tiangong", "weather"]);
    expect(look.groups.weather.color).toBe("#ff0000");
    expect(look.areas).toBe("all");
  });

  it("says what is known of the orbits, or how to see them", () => {
    const config = defaultLibrationConfigV2();
    const status = () => screen.getByTestId("satellite-topic-status").textContent;
    const { rerender } = render(<SatellitesSection config={config} />);
    expect(status()).toMatch(/^Turn on Satellites/);
    rerender(<SatellitesSection config={config} satelliteStatus={{ hint: "shown" }} />);
    expect(status()).toMatch(/CelesTrak/);
  });
});
