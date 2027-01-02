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
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { NO_ALERTS, saveAlertSettings } from "./config/alertSettings";
import { applyLayerEnablementToScene, isSceneLayerEnabled } from "./config/v2/sceneConfig";
import { defaultLibrationConfigV2 } from "./config/v2/librationConfig";
import {
  loadPersistedWorkingV2,
  persistWorkingV2,
} from "./config/v2/workingV2Persistence";

const QUAKE_TITLE = "Earthquake of magnitude 6.4";

function quakes(): Response {
  const time = Date.now() - 600_000;
  return Response.json({
    type: "FeatureCollection",
    metadata: { generated: Date.now(), title: "USGS", status: 200, count: 1 },
    features: [
      {
        type: "Feature",
        id: "us1",
        properties: { mag: 6.4, place: "70 km E of Sendai, Japan", time, type: "earthquake" },
        geometry: { type: "Point", coordinates: [142.4, 38.3, 29] },
      },
    ],
  });
}

describe("alerts", () => {
  let asked: string[];
  const askedUsgs = () => asked.filter((url) => url.includes("earthquake.usgs.gov")).length;
  const isLayerOn = () =>
    isSceneLayerEnabled(loadPersistedWorkingV2(localStorage)!.scene, "earthquakes");

  beforeEach(() => {
    localStorage.clear();
    const config = defaultLibrationConfigV2();
    config.scene = applyLayerEnablementToScene(config.scene, { earthquakes: false });
    persistWorkingV2(localStorage, config);
    asked = [];
    vi.stubGlobal("fetch", (url: RequestInfo | URL) => {
      asked.push(String(url));
      return Promise.resolve(
        String(url).includes("earthquake.usgs.gov") ? quakes() : new Response(null, { status: 404 }),
      );
    });
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });
  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const notices = () => within(screen.getByRole("status", { name: "Alerts" }));

  it("ask for nothing while they are off", async () => {
    render(<App />);
    await pass(20_000);
    expect(askedUsgs()).toBe(0);
    expect(notices().queryByRole("article")).toBeNull();
  });

  it("tell of an earthquake once, and show its layer only when asked to", async () => {
    saveAlertSettings(localStorage, {
      ...NO_ALERTS,
      earthquakes: { on: true, fromMagnitude: 6 },
    });
    const { unmount } = render(<App />);
    await pass(20_000);
    expect(askedUsgs()).toBeGreaterThan(0);
    const notice = within(notices().getByRole("article", { name: QUAKE_TITLE }));
    notice.getByText("70 km E of Sendai, Japan");
    expect(isLayerOn()).toBe(false);
    act(() => notice.getByRole("button", { name: `Show on the map: ${QUAKE_TITLE}` }).click());
    expect(isLayerOn()).toBe(true);
    act(() => notice.getByRole("button", { name: `Close: ${QUAKE_TITLE}` }).click());
    expect(notices().queryByRole("article")).toBeNull();
    await pass(20_000);
    expect(notices().queryByRole("article")).toBeNull();
    unmount();
    render(<App />);
    await pass(20_000);
    expect(notices().queryByRole("article")).toBeNull();
  });

  it("ask and tell nothing while the map shows another time", async () => {
    saveAlertSettings(localStorage, {
      ...NO_ALERTS,
      earthquakes: { on: true, fromMagnitude: 6 },
    });
    const config = loadPersistedWorkingV2(localStorage)!;
    config.data.mode = "demo";
    config.data.demoTime = { enabled: true, startIsoUtc: "1994-01-17T12:00:00.000Z", speedMultiplier: 1 };
    persistWorkingV2(localStorage, config);
    render(<App />);
    await pass(40_000);
    expect(askedUsgs()).toBe(0);
    expect(notices().queryByRole("article")).toBeNull();
  });
});

describe("the settings of alerts", () => {
  beforeEach(() => {
    localStorage.clear();
    persistWorkingV2(localStorage, defaultLibrationConfigV2());
    vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("show what belongs to the alerts that are on, and keep what is chosen", async () => {
    const user = userEvent.setup();
    const open = async () => {
      await user.keyboard("c");
      await user.click(screen.getByRole("tab", { name: "General" }));
    };
    const { unmount } = render(<App />);
    await open();
    const box = (name: string) => screen.getByRole("checkbox", { name });
    const choice = (name: string) => screen.queryByRole("combobox", { name });
    expect(choice("Alert for earthquakes from magnitude")).toBeNull();
    expect(choice("How far is near")).toBeNull();
    await user.click(box("Alert for strong earthquakes"));
    await user.selectOptions(choice("Alert for earthquakes from magnitude")!, "5");
    await user.selectOptions(choice("Where earthquakes and eruptions count")!, "Near my places");
    await user.selectOptions(choice("How far is near")!, "1000");
    await user.click(box("Alerts with a sound"));
    await user.click(screen.getByRole("button", { name: "Try the sound" }));
    await user.click(box("No sound in quiet hours"));
    unmount();
    render(<App />);
    await open();
    await waitFor(() => expect(box("Alert for strong earthquakes")).toBeChecked());
    expect(choice("Alert for earthquakes from magnitude")).toHaveValue("5");
    expect(choice("How far is near")).toHaveValue("1000");
    expect(box("No sound in quiet hours")).not.toBeChecked();
    expect(box("Alert for new eruptions")).not.toBeChecked();
  });
});
