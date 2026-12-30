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

import { describe, expect, it } from "vitest";
import { FRAME_PROFILE_WINDOW, FrameProfiler } from "./frameProfiler";

function profilerWithClock() {
  let nowMs = 0;
  const profiler = new FrameProfiler(() => nowMs);
  return { profiler, advance: (ms: number) => void (nowMs += ms) };
}

describe("FrameProfiler", () => {
  it("runs the frame and its steps but records nothing while disabled", () => {
    const { profiler } = profilerWithClock();
    let result = 0;
    for (let i = 0; i < 3; i += 1) {
      profiler.frame(() => {
        result = profiler.measure("step", () => 7);
      });
    }
    expect(result).toBe(7);
    expect(profiler.summary()).toBeNull();
  });

  it("separates the interval between frames from the work inside them", () => {
    const { profiler, advance } = profilerWithClock();
    profiler.setEnabled(true);
    for (let i = 0; i < 4; i += 1) {
      profiler.frame(() => {
        profiler.measure("small", () => advance(1));
        profiler.measure("large", () => advance(3));
        profiler.measure("small", () => advance(1));
      });
      advance(11);
    }
    const summary = profiler.summary()!;
    expect(summary.interval).toEqual({ medianMs: 16, p95Ms: 16 });
    expect(summary.work.medianMs).toBe(5);
    expect(summary.steps.map((s) => [s.step, s.medianMs])).toEqual([
      ["large", 3],
      ["small", 2],
    ]);
  });

  it("reports only the steps the latest frame ran", () => {
    const { profiler, advance } = profilerWithClock();
    profiler.setEnabled(true);
    profiler.frame(() => profiler.measure("gone", () => advance(1)));
    profiler.frame(() => profiler.measure("kept", () => advance(1)));
    expect(profiler.summary()!.steps.map((s) => s.step)).toEqual(["kept"]);
  });

  it("keeps a bounded window, and starts over when switched on again", () => {
    const { profiler, advance } = profilerWithClock();
    profiler.setEnabled(true);
    for (let i = 0; i < FRAME_PROFILE_WINDOW + 30; i += 1) {
      profiler.frame(() => advance(1));
    }
    expect(profiler.summary()!.frames).toBe(FRAME_PROFILE_WINDOW);
    profiler.setEnabled(true);
    expect(profiler.summary()).toBeNull();
  });

  it("keeps working after a frame throws", () => {
    const { profiler, advance } = profilerWithClock();
    profiler.setEnabled(true);
    expect(() =>
      profiler.frame(() => {
        throw new Error("frame failed");
      }),
    ).toThrow("frame failed");
    for (let i = 0; i < 2; i += 1) {
      profiler.frame(() => profiler.measure("step", () => advance(2)));
    }
    expect(profiler.summary()!.steps[0]).toMatchObject({ step: "step", medianMs: 2 });
  });
});
