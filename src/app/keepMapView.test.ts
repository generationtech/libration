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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepMapView } from "./keepMapView";
import { MapView } from "./mapView";
import { MAP_VIEW_LOCAL_STORAGE_KEY, parseMapViewState } from "./mapViewState";

const everything = { moon: true, sun: true, iss: true };
const saved = (): string | null => window.localStorage.getItem(MAP_VIEW_LOCAL_STORAGE_KEY);

function open(search: string) {
  window.history.replaceState(null, "", `/${search}`);
  const view = new MapView(
    { onSelection: vi.fn(), onCameraAtDefault: vi.fn() },
    parseMapViewState(search) ?? undefined,
  );
  return { view, stop: keepMapView(view, window.localStorage) };
}

describe("keepMapView", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
  });
  afterEach(() => vi.useRealTimers());

  it("writes the address and storage once, after the view settles", () => {
    const { view, stop } = open("?other=1");
    const replace = vi.spyOn(window.history, "replaceState");
    view.select({ target: "moon", rememberedMode: "position" });
    view.select({ target: "sun", rememberedMode: "position" });
    expect(replace).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe("?other=1&track=sun");
    expect(saved()).toBe("track=sun");
    stop();
    replace.mockRestore();
  });

  it("writes at once when the page is left", () => {
    const { view, stop } = open("");
    view.select({ target: "moon", rememberedMode: "position" });
    window.dispatchEvent(new Event("pagehide"));
    expect(saved()).toBe("track=moon");
    stop();
  });

  it("does not save a view that was only opened", () => {
    window.localStorage.setItem(MAP_VIEW_LOCAL_STORAGE_KEY, "track=moon");
    const { stop } = open("?track=sun");
    vi.runAllTimers();
    stop();
    expect(saved()).toBe("track=moon");
  });

  it("keeps the choice when the tracked object goes away by itself", () => {
    const { view, stop } = open("");
    view.setAvailability(everything);
    view.select({ target: "iss", rememberedMode: "position" });
    vi.runAllTimers();
    view.setAvailability({ ...everything, iss: false });
    vi.runAllTimers();
    expect(view.selection.target).toBeNull();
    expect(saved()).toBe("track=iss");
    view.resetCamera();
    vi.runAllTimers();
    expect(saved()).toBe("");
    expect(window.location.search).toBe("");
    stop();
  });

  it("carries on when the browser refuses", () => {
    const { view, stop } = open("");
    const refuse = vi.spyOn(window.history, "replaceState").mockImplementation(() => {
      throw new Error("too often");
    });
    view.select({ target: "moon", rememberedMode: "position" });
    expect(() => vi.runAllTimers()).not.toThrow();
    expect(saved()).toBe("track=moon");
    refuse.mockRestore();
    stop();
    view.select({ target: "sun", rememberedMode: "position" });
    vi.runAllTimers();
    expect(saved()).toBe("track=moon");
  });
});
