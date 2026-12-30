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
import { afterEach, describe, expect, it, vi } from "vitest";
import { MapPointReadout, placeMapPointReadout } from "./MapPointReadout";

afterEach(cleanup);

const pin = { label: "Limoges", lonDeg: 1.25, latDeg: 45.83 };
const show = (clocks: { time: string; zone: string }[], city: string | null = null, onAddPin = vi.fn()) =>
  render(
    <MapPointReadout
      text={{ position: "46.0° N, 2.5° E", solarTime: "12:09 PM", clocks, city, pin }}
      onAddPin={onAddPin}
      onClose={() => {}}
      elementRef={{ current: null }}
    />,
  );

describe("MapPointReadout", () => {
  it("credits OpenStreetMap wherever it shows a clock from its boundaries", () => {
    show([{ time: "Sat 2:00 PM", zone: "Paris time, UTC+2" }]);
    expect(screen.getByText("Sat 2:00 PM")).toBeTruthy();
    expect(screen.getByText(/OpenStreetMap/).getAttribute("href")).toBe(
      "https://www.openstreetmap.org/copyright",
    );
  });

  it("shows solar time alone while there is no clock", () => {
    show([]);
    expect(screen.getByText("12:09 PM")).toBeTruthy();
    expect(screen.queryByText(/OpenStreetMap/)).toBeNull();
  });

  it("is hidden while the place is out of view", () => {
    const element = document.createElement("div");
    placeMapPointReadout(element, null);
    expect(element.style.visibility).toBe("hidden");
    placeMapPointReadout(element, { x: 0.75, y: 0.1 });
    expect(element.style.visibility).toBe("visible");
    expect(element.classList.contains("map-point--card-left")).toBe(true);
  });

  it("says which city is near, and gives its pin to add", () => {
    const onAddPin = vi.fn();
    show([], "60 km east of Limoges", onAddPin);
    expect(screen.getByText("60 km east of Limoges")).toBeTruthy();
    fireEvent.click(screen.getByText("Add pin"));
    expect(onAddPin).toHaveBeenCalledWith(pin);
  });
});
