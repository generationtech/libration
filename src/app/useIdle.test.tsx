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

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useIdle } from "./useIdle";

const advance = (ms: number): void => act(() => void vi.advanceTimersByTime(ms));

describe("useIdle", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("goes idle after the delay, and any input wakes it and restarts the delay", () => {
    const { result } = renderHook(() => useIdle(1000, false));
    advance(999);
    expect(result.current).toBe(false);
    advance(1);
    expect(result.current).toBe(true);

    for (const type of ["pointermove", "keydown", "wheel", "focusin"]) {
      act(() => void window.dispatchEvent(new Event(type)));
      expect(result.current).toBe(false);
      advance(999);
      expect(result.current).toBe(false);
      advance(1);
      expect(result.current).toBe(true);
    }
  });

  it("wakes when paused and stays awake until resumed", () => {
    const { result, rerender } = renderHook(({ paused }) => useIdle(1000, paused), {
      initialProps: { paused: false },
    });
    advance(1000);
    expect(result.current).toBe(true);
    rerender({ paused: true });
    expect(result.current).toBe(false);
    advance(5000);
    expect(result.current).toBe(false);
    rerender({ paused: false });
    advance(1000);
    expect(result.current).toBe(true);
  });
});
