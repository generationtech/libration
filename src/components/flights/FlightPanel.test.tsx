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
import type { FlightWatchState } from "../../app/flightWatch";
import { DEFAULT_DISPLAY_TIME_CONFIG } from "../../config/appConfig";
import { flightPoint as at, watchedFlight } from "../../core/watchedFlight.testSupport";
import { FlightPanel, type FlightPanelProps } from "./FlightPanel";

const NOTHING: FlightWatchState = {
  asked: null,
  isLooking: false,
  problem: null,
  flight: null,
  quota: null,
};
const ASKED = { label: "LH 401", airlineName: "Lufthansa", callSigns: ["DLH401"] };
const FLIGHT = watchedFlight([at(0, 0, 50), at(5, 1, 50)]);

function show(state: Partial<FlightWatchState> = {}, props: Partial<FlightPanelProps> = {}) {
  const calls = {
    onFind: vi.fn(),
    onFollow: vi.fn(),
    onStop: vi.fn(),
    onShowOnMap: vi.fn(),
    onLive: vi.fn(),
    onShowAll: vi.fn(),
    onClose: vi.fn(),
  };
  render(
    <FlightPanel
      displayTime={DEFAULT_DISPLAY_TIME_CONFIG}
      state={{ ...NOTHING, ...state }}
      places={[]}
      productInstantMs={5 * 60_000}
      isLive
      isLayerOn
      isOnMap
      isFollowing={false}
      areAllShown={false}
      allStatus={null}
      {...calls}
      {...props}
    />,
  );
  return calls;
}

const press = (name: string): boolean => fireEvent.click(screen.getByRole("button", { name }));
const enter = (value: string): void => {
  fireEvent.change(screen.getByLabelText("Flight number"), { target: { value } });
  press("Find");
};

describe("FlightPanel", () => {
  afterEach(cleanup);

  it("asks for a flight number, and only for one that can be read", () => {
    const { onFind } = show();
    enter("???");
    expect(onFind).not.toHaveBeenCalled();
    expect(screen.getByText(/not a flight number/)).toBeInTheDocument();
    enter("lh 401");
    expect(onFind).toHaveBeenCalledWith(expect.objectContaining({ callSigns: expect.arrayContaining(["DLH401"]) }));
    expect(screen.queryByText(/not a flight number/)).toBeNull();
  });

  it("shows the flight, what is left for today, and the ways to follow and remove it", () => {
    const { onFollow, onStop } = show({
      asked: ASKED,
      flight: FLIGHT,
      quota: { left: 488, limit: 500, resetsAtMs: null },
    });
    expect(screen.getByRole("heading", { name: /LH 401/ })).toHaveTextContent("Lufthansa");
    expect(screen.getByText("35,000 ft (10,670 m)")).toBeInTheDocument();
    expect(screen.getByText(/adsb\.lol \(ODbL\)\. 488 of 500/)).toBeInTheDocument();
    press("Follow");
    expect(onFollow).toHaveBeenCalledWith(true);
    press("Remove");
    expect(onStop).toHaveBeenCalled();
  });

  it("says in plain words why there is no flight", () => {
    show({ asked: ASKED, problem: { code: "notFound" } });
    expect(screen.getByText(/^LH 401: Nobody hears this flight now/)).toBeInTheDocument();
  });

  it("keeps the flight when it cannot be brought up to date", () => {
    show({ asked: ASKED, flight: FLIGHT, problem: { code: "unreachable", provider: "adsbLol" } });
    expect(
      screen.getByText("Not brought up to date. adsb.lol cannot be reached at the moment."),
    ).toBeInTheDocument();
    expect(screen.getByText("Call sign")).toBeInTheDocument();
  });

  it("offers the layer when it is off, and the present when the map shows another time", () => {
    const { onShowOnMap, onLive } = show(
      { asked: ASKED, flight: FLIGHT },
      { isLayerOn: false, isLive: false },
    );
    press("Show on the map");
    expect(onShowOnMap).toHaveBeenCalled();
    press("Back to now");
    expect(onLive).toHaveBeenCalled();
  });

  it("switches all aircraft on, and says what there is to say about them", () => {
    const { onShowAll } = show({}, { allStatus: "Asking for all aircraft…" });
    fireEvent.click(screen.getByLabelText("Show all aircraft in the world"));
    expect(onShowAll).toHaveBeenCalledWith(true);
    expect(screen.getByText("Asking for all aircraft…")).toBeTruthy();
  });
});
