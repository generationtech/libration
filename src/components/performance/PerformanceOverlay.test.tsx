// @vitest-environment happy-dom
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

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FrameProfiler } from "../../core/frameProfiler";
import { PerformanceOverlay } from "./PerformanceOverlay";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("PerformanceOverlay", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("profiles only while mounted and lists the steps by cost", () => {
    let nowMs = 0;
    const profiler = new FrameProfiler(() => nowMs);
    const host = document.createElement("div");
    const root = createRoot(host);
    act(() => root.render(<PerformanceOverlay profiler={profiler} />));
    expect(profiler.enabled).toBe(true);
    expect(host.textContent).toContain("measuring");

    for (let i = 0; i < 3; i += 1) {
      profiler.frame(() => {
        profiler.measure("cheap", () => void (nowMs += 1));
        profiler.measure("costly", () => void (nowMs += 4));
      });
      nowMs += 5;
    }
    act(() => void vi.advanceTimersByTime(500));
    expect(host.textContent).toContain("100 fps");
    const rows = [...host.querySelectorAll("tbody tr")].map((row) => row.getAttribute("data-step"));
    expect(rows).toEqual(["frame interval", "frame work", "costly", "cheap"]);

    act(() => root.unmount());
    expect(profiler.enabled).toBe(false);
  });
});
