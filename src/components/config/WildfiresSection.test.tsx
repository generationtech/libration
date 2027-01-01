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
import { wildfiresPresentationFromScene } from "../../config/v2/sceneConfig";
import { WildfiresSection } from "./WildfiresSection";

afterEach(cleanup);

describe("wildfires in the topic they share with earthquakes", () => {
  it("leaves out small fires and sets the color", () => {
    let config: LibrationConfigV2 = defaultLibrationConfigV2();
    render(
      <WildfiresSection
        config={config}
        updateConfig={(edit) => {
          const draft = structuredClone(config);
          edit(draft);
          config = draft;
        }}
      />,
    );
    fireEvent.click(screen.getByLabelText("Strong fires only"));
    fireEvent.change(screen.getByLabelText("Fire color"), { target: { value: "#ff0000" } });
    expect(wildfiresPresentationFromScene(config.scene)).toEqual({
      strongOnly: true,
      color: "#ff0000",
    });
  });

  it("says what is known of the fires, or how to see them", () => {
    const config = defaultLibrationConfigV2();
    const status = () => screen.getByTestId("wildfire-topic-status").textContent;
    const { rerender } = render(<WildfiresSection config={config} />);
    expect(status()).toMatch(/^Turn on Wildfires/);
    rerender(<WildfiresSection config={config} wildfireStatus={{ hint: "shown" }} />);
    expect(status()).toMatch(/Not for safety decisions/);
  });
});
