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
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DISPLAY_TIME_CONFIG } from "../../config/appConfig";
import { buildDefaultSceneConfig } from "../../config/v2/sceneConfig";
import { EventPanel } from "./EventPanel";

function show(at: string, isLive = true) {
  const calls = {
    onGoTo: vi.fn(),
    onPlay: vi.fn(),
    onShowOnMap: vi.fn(),
    onLive: vi.fn(),
    onClose: vi.fn(),
  };
  const panel = (iso: string) => (
    <EventPanel
      displayTime={{
        ...DEFAULT_DISPLAY_TIME_CONFIG,
        topBandMode: "local12",
        topBandAnchor: { mode: "fixedCity", cityId: "city.nyc" },
      }}
      scene={buildDefaultSceneConfig()}
      productInstantMs={Date.parse(iso)}
      isLive={isLive}
      {...calls}
    />
  );
  const { rerender } = render(panel(at));
  return { ...calls, goTo: (iso: string) => rerender(panel(iso)) };
}

const press = (name: string | RegExp): boolean => fireEvent.click(screen.getByRole("button", { name }));
const rows = (): string[] => screen.getAllByRole("listitem").map((row) => row.textContent!);

describe("EventPanel", () => {
  afterEach(cleanup);

  it("lists the year shown and says how long until the next event", () => {
    show("2026-06-20T08:24:00Z");
    expect(screen.getByText("2026")).toBeInTheDocument();
    expect(rows().filter((row) => row.includes(" in ") || row.includes("tomorrow"))).toEqual([
      "Jun 21June solsticetomorrow",
    ]);
  });

  it("lists next year once this one has nothing more", () => {
    show("2026-12-30T12:00:00Z");
    expect(screen.getByText("2027")).toBeInTheDocument();
  });

  it("pages, and follows the time shown again when that moves to another year", () => {
    const { goTo } = show("2026-06-20T08:24:00Z");
    press("The year after");
    press("The year after");
    expect(screen.getByText("2028")).toBeInTheDocument();
    goTo("2026-07-20T08:24:00Z");
    expect(screen.getByText("2028")).toBeInTheDocument();
    goTo("2031-07-20T08:24:00Z");
    expect(screen.getByText("2031")).toBeInTheDocument();
  });

  it("leaves out the kinds turned off", () => {
    show("2026-06-20T08:24:00Z");
    for (const name of ["Eclipses", "Supermoons", "Conjunctions"]) press(name);
    expect(rows()).toHaveLength(4);
    press("Seasons");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(screen.getByText("None in 2026.")).toBeInTheDocument();
  });

  it("goes to an event, says when it is on the city's clock, and plays it", () => {
    const { onGoTo, onPlay, goTo } = show("2026-06-20T08:24:00Z");
    press(/Dec 21/);
    const event = onGoTo.mock.calls[0]![0];
    expect(new Date(event.utcMs).toISOString()).toMatch(/^2026-12-21T20:5/);
    goTo("2026-12-21T20:50:00Z");
    expect(screen.getByText(/Monday, Dec 21|Dec 21 Monday/).textContent).toMatch(/3:5\d\sPM\. The Sun/);
    expect(screen.queryByRole("button", { name: "Show on the map" })).toBeNull();
    press("Play December solstice");
    expect(onPlay).toHaveBeenCalledWith(event);
  });

  it("offers the planets for a conjunction while they are not on the map", () => {
    const { onShowOnMap } = show("2026-06-01T00:00:00Z");
    press(/Venus and Jupiter/);
    press("Show on the map");
    expect(onShowOnMap.mock.calls[0]![0].planets).toEqual(["venus", "jupiter"]);
  });

  it("leads back to the present only from another time", () => {
    const { onLive } = show("2031-06-01T00:00:00Z", false);
    press("Back to now");
    expect(onLive).toHaveBeenCalled();
    cleanup();
    show("2026-06-01T00:00:00Z");
    expect(screen.queryByRole("button", { name: "Back to now" })).toBeNull();
  });
});
