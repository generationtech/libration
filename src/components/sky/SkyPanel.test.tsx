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
import { DEFAULT_DISPLAY_TIME_CONFIG, type DisplayTimeConfig } from "../../config/appConfig";
import { SkyPanel } from "./SkyPanel";

const NEW_YORK: DisplayTimeConfig = {
  ...DEFAULT_DISPLAY_TIME_CONFIG,
  topBandMode: "local12",
  topBandAnchor: { mode: "fixedCity", cityId: "city.nyc" },
};

function show(at: string, displayTime = NEW_YORK) {
  const onClose = vi.fn();
  const panel = (iso: string) => (
    <SkyPanel displayTime={displayTime} productInstantMs={Date.parse(iso)} onClose={onClose} />
  );
  const { rerender } = render(panel(at));
  return { onClose, goTo: (iso: string) => rerender(panel(iso)) };
}

/** The cells of a body's row, with the narrow no-break space of a clock time as a plain one. */
function row(name: "Sun" | "Moon"): string[] {
  const cells = screen.getByRole("rowheader", { name }).parentElement!.querySelectorAll("td");
  return [...cells].map((cell) => cell.textContent!.replace(/\s/g, " "));
}

describe("SkyPanel", () => {
  afterEach(cleanup);

  it("says where the Sun and Moon are, and when they rise and set on the city's clock", () => {
    show("2026-06-21T20:00:00Z");
    expect(screen.getByRole("heading").textContent).toBe("Sky over New York");
    expect(row("Sun")).toEqual(["48°", "W 260°", "5:25 AM", "8:31 PM"]);
    expect(row("Moon")).toEqual(["32°", "SE 127°", "12:50 PM", "12:29 AM"]);
  });

  it("follows the time shown into another day", () => {
    const { goTo } = show("2026-06-21T20:00:00Z");
    goTo("2026-06-05T20:00:00Z");
    expect(row("Moon").slice(2)).toEqual(["Not today", "9:51 AM"]);
  });

  it("uses a 24-hour clock with the 24-hour display", () => {
    show("2026-06-21T20:00:00Z", { ...NEW_YORK, topBandMode: "local24" });
    expect(row("Sun")[3]).toBe("20:31");
  });

  it("shows the time pointed at on the chart, then the time shown again", () => {
    show("2026-06-21T20:00:00Z");
    const chart = screen.getByTestId("sky-chart");
    chart.getBoundingClientRect = () => new DOMRect(0, 0, 240, 100);
    fireEvent.pointerMove(chart, { clientX: 120 });
    expect(chart.parentElement!.textContent).toMatch(/^12:00\sPM$/);
    expect(row("Sun")[0]).not.toBe("48°");
    fireEvent.pointerLeave(chart);
    expect(row("Sun")[0]).toBe("48°");
  });

  it("asks for a reference city when there is none", () => {
    show("2026-06-21T20:00:00Z", { ...NEW_YORK, topBandAnchor: { mode: "auto" } });
    expect(screen.getByText(/Choose a reference city/)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("can be hidden", () => {
    const { onClose } = show("2026-06-21T20:00:00Z");
    fireEvent.click(screen.getByRole("button", { name: "Hide the sky panel" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
