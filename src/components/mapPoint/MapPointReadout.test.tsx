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
      text={{ position: "46.0° N, 2.5° E", solarTime: "12:09 PM", clocks, city, satellite: null, storm: null, volcano: null, earthquake: null, flood: null, fire: null, sea: null, weather: [], landRisks: [], aircraft: null, pin }}
      onAddPin={onAddPin}
      onWatchFlight={() => {}}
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

  it("names a satellite with what is known of it", () => {
    const satellite = { name: "Hubble", details: ["Space telescope", "480 km up"] };
    const text = { position: "0", solarTime: "3:00 PM", clocks: [], city: null, satellite, storm: null, volcano: null, earthquake: null, flood: null, fire: null, sea: null, weather: [], landRisks: [], aircraft: null, pin };
    render(
      <MapPointReadout
        text={text}
        onAddPin={() => {}}
        onWatchFlight={() => {}}
        onClose={() => {}}
        elementRef={{ current: null }}
      />,
    );
    expect(screen.getByText("Hubble")).toBeTruthy();
    expect(screen.getByText("480 km up")).toBeTruthy();
  });

  it("says which city is near, and gives its pin to add", () => {
    const onAddPin = vi.fn();
    show([], "60 km east of Limoges", onAddPin);
    expect(screen.getByText("60 km east of Limoges")).toBeTruthy();
    fireEvent.click(screen.getByText("Add pin"));
    expect(onAddPin).toHaveBeenCalledWith(pin);
  });

  it("names an aircraft, and offers to watch its flight", () => {
    const onWatchFlight = vi.fn();
    const query = { label: "LH 401", airlineName: "Lufthansa", callSigns: ["DLH401"] };
    const aircraft = { name: "LH 401, Lufthansa", movement: "36,000 ft", query };
    const text = { position: "0", solarTime: "3:00 PM", clocks: [], city: null, satellite: null, storm: null, volcano: null, earthquake: null, flood: null, fire: null, sea: null, weather: [], landRisks: [], pin };
    const readout = (of: typeof aircraft | (Omit<typeof aircraft, "query"> & { query: null })) => (
      <MapPointReadout
        text={{ ...text, aircraft: of }}
        onAddPin={() => {}}
        onWatchFlight={onWatchFlight}
        onClose={() => {}}
        elementRef={{ current: null }}
      />
    );
    const { rerender } = render(readout(aircraft));
    expect(screen.getByText("LH 401, Lufthansa").nextElementSibling?.textContent).toBe("36,000 ft");
    fireEvent.click(screen.getByText("Watch this flight"));
    expect(onWatchFlight).toHaveBeenCalledWith(query);
    rerender(readout({ ...aircraft, query: null }));
    expect(screen.queryByText("Watch this flight")).toBeNull();
  });

  it("puts an erupting volcano before the city near it", () => {
    const volcano = {
      name: "Etna, listed as erupting since 25 Oct 2026",
      details: ["Stratovolcano, 3,350 m high"],
      links: [],
    };
    render(
      <MapPointReadout
        text={{ position: "37.7° N, 15.0° E", solarTime: "3:00 PM", clocks: [], city: "Catania", satellite: null, storm: null, volcano, earthquake: null, flood: null, fire: null, sea: null, weather: [], landRisks: [], aircraft: null, pin }}
        onAddPin={() => {}}
        onWatchFlight={() => {}}
        onClose={() => {}}
        elementRef={{ current: null }}
      />,
    );
    const detail = screen.getByText(volcano.name).nextElementSibling;
    expect(detail?.textContent).toBe("Stratovolcano, 3,350 m high");
    expect(detail?.nextElementSibling?.textContent).toBe("Catania");
  });

  it("tells of an earthquake and links to its page", () => {
    const earthquake = {
      name: "M7.1 · East of Hokkaido, Japan",
      details: ["Fairly deep, 80 km down"],
      links: [{ label: "More from USGS", href: "https://earthquake.usgs.gov/x" }],
    };
    render(
      <MapPointReadout
        text={{ position: "44.0° N, 147.6° E", solarTime: "3:00 PM", clocks: [], city: "Kushiro", satellite: null, storm: null, volcano: null, earthquake, flood: null, fire: null, sea: null, weather: [], landRisks: [], aircraft: null, pin }}
        onAddPin={() => {}}
        onWatchFlight={() => {}}
        onClose={() => {}}
        elementRef={{ current: null }}
      />,
    );
    expect(screen.getByText(earthquake.name).nextElementSibling?.textContent).toBe(
      "Fairly deep, 80 km down",
    );
    expect(screen.getByText("More from USGS").getAttribute("href")).toBe(
      "https://earthquake.usgs.gov/x",
    );
  });

  it("tells of the sea", () => {
    const sea = { name: "Sea 27.4 °C (81 °F)", details: ["2.1 °C (3.8 °F) warmer than usual"] };
    render(
      <MapPointReadout
        text={{ position: "0.0°, 120.0° W", solarTime: "3:00 PM", clocks: [], city: null, satellite: null, storm: null, volcano: null, earthquake: null, flood: null, fire: null, sea, weather: [], landRisks: [], aircraft: null, pin }}
        onAddPin={() => {}}
        onWatchFlight={() => {}}
        onClose={() => {}}
        elementRef={{ current: null }}
      />,
    );
    expect(screen.getByText(sea.name)).toBeTruthy();
    expect(screen.getByText(sea.details[0]!)).toBeTruthy();
  });

  it("tells of a fire before the city near it", () => {
    const fire = { name: "Fire or other heat, 640 MW", seen: "Seen 25 Oct, 09:05 UTC" };
    render(
      <MapPointReadout
        text={{ position: "37.7° N, 15.0° E", solarTime: "3:00 PM", clocks: [], city: "Catania", satellite: null, storm: null, volcano: null, earthquake: null, flood: null, fire, sea: null, weather: [], landRisks: [], aircraft: null, pin }}
        onAddPin={() => {}}
        onWatchFlight={() => {}}
        onClose={() => {}}
        elementRef={{ current: null }}
      />,
    );
    expect(screen.getByText(fire.name).nextElementSibling).toBe(screen.getByText(fire.seen));
    expect(screen.getByText(fire.seen).nextElementSibling?.textContent).toBe("Catania");
  });
});
