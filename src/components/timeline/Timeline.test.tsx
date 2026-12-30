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
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { advanceProductClock, createProductClock } from "../../app/productClock";
import { clockSpeed, isClockPaused, seekClock } from "../../app/timeNavigation";
import { defaultLibrationConfigV2 } from "../../config/v2/librationConfig";
import { Timeline } from "./Timeline";

const PAST = Date.parse("2017-08-21T18:25:00.000Z");

function show() {
  const v2 = defaultLibrationConfigV2();
  const clock = createProductClock(Date.now());
  const frame = () =>
    advanceProductClock(clock, Date.now(), {
      v2: () => v2,
      data: () => v2.data,
      startDemoAt: vi.fn(),
      onEventPlayback: vi.fn(),
    });
  const onLive = vi.fn();
  render(
    <Timeline
      clock={clock}
      configuredData={() => v2.data}
      topBandMode="local12"
      resolvedReferenceTimeZone="America/New_York"
      onLive={onLive}
    />,
  );
  const goTo = (utcMs: number) => {
    seekClock(clock, v2.data, utcMs, Date.now(), { paused: true });
    frame();
  };
  return { clock, data: v2.data, frame, goTo, onLive };
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });

describe("Timeline", () => {
  afterEach(cleanup);

  it("says what is shown, in the display zone, and whether it is live", async () => {
    const { goTo } = show();
    expect(button("Live").getAttribute("aria-pressed")).toBe("true");
    goTo(PAST);
    await screen.findByText(/^Mon, Aug 21, 2017 · 2:25:00\sPM$/);
    expect(button("Live").getAttribute("aria-pressed")).toBe("false");
    expect(button("Play")).toBeTruthy();
  });

  it("steps by the ticks it shows, and by more or less when the period changes", () => {
    const { clock, frame, goTo } = show();
    goTo(PAST);
    fireEvent.click(button("Forward 1 hour"));
    expect(frame().nowMs).toBe(PAST + 3_600_000);
    fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowLeft" });
    expect(frame().nowMs).toBe(PAST);
    fireEvent.click(button("Show a longer period"));
    fireEvent.click(button("Show a longer period"));
    fireEvent.click(button("Show a longer period"));
    fireEvent.click(button("Back 6 hours"));
    expect(frame().nowMs).toBe(PAST - 21_600_000);
    expect(isClockPaused(clock)).toBe(true);
  });

  it("goes to a typed date and time, and refuses one it cannot read", async () => {
    const { frame, goTo } = show();
    goTo(PAST);
    fireEvent.click(await screen.findByText(/^Mon, Aug 21, 2017/));
    fireEvent.change(screen.getByLabelText("Date to show"), { target: { value: "2024-04-08" } });
    fireEvent.change(screen.getByLabelText("Time to show"), { target: { value: "soon" } });
    expect(button("Go").hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByLabelText("Time to show"), { target: { value: "2:20pm" } });
    fireEvent.click(button("Go"));
    expect(frame().nowMs).toBe(Date.parse("2024-04-08T18:20:00.000Z"));
    expect(screen.queryByLabelText("Date to show")).toBeNull();
  });

  it("changes the speed, and returns to live", async () => {
    const { clock, data, frame, goTo, onLive } = show();
    goTo(PAST);
    fireEvent.change(screen.getByLabelText("Speed"), { target: { value: "3600" } });
    expect(clockSpeed(clock, data)).toBe(3600);
    fireEvent.click(button("Live"));
    expect(onLive).toHaveBeenCalledTimes(1);
    expect(frame()).toMatchObject({ simulated: false, liveEnough: true });
    await waitFor(() => expect(button("Live").getAttribute("aria-pressed")).toBe("true"));
  });
});
