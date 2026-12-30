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

// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useState } from "react";
import { defaultLibrationConfigV2, normalizeLibrationConfig } from "../../config/v2/librationConfig";
import { PinRoutesSection } from "./PinRoutesSection";

afterEach(cleanup);

function Editor() {
  const [config, setConfig] = useState(defaultLibrationConfigV2);
  return (
    <PinRoutesSection
      config={config}
      updateConfig={(update) =>
        setConfig((now) => {
          const draft = normalizeLibrationConfig(now);
          update(draft);
          return normalizeLibrationConfig(draft);
        })
      }
    />
  );
}
const stops = () =>
  screen.getAllByRole<HTMLSelectElement>("combobox").map(({ value }) => value);

describe("PinRoutesSection", () => {
  it("adds a route, and adds, changes and removes its stops", () => {
    render(<Editor />);
    fireEvent.click(screen.getByRole("button", { name: "Add route" }));
    expect(stops()).toEqual(["city.london", "city.nyc", ""]);
    fireEvent.change(screen.getByLabelText("Route 1 stop 3"), { target: { value: "city.cairo" } });
    fireEvent.change(screen.getByLabelText("Route 1 stop 2"), { target: { value: "city.tokyo" } });
    expect(stops()).toEqual(["city.london", "city.tokyo", "city.cairo", ""]);
    fireEvent.change(screen.getByLabelText("Route 1 stop 1"), { target: { value: "" } });
    expect(stops()).toEqual(["city.tokyo", "city.cairo", ""]);
    fireEvent.click(screen.getByRole("button", { name: "Delete route 1" }));
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});
