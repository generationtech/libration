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
import { afterEach, describe, expect, it } from "vitest";
import { defaultLibrationConfigV2, type LibrationConfigV2 } from "../../config/v2/librationConfig";
import {
  airPressurePresentationFromScene,
  applyLayerEnablementToScene,
  layerOpacityFromScene,
  flowPresentationFromScene,
  airQualityPresentationFromScene,
  lightningPresentationFromScene,
} from "../../config/v2/sceneConfig";
import { NO_WEATHER_STATUSES } from "../../lifecycle/weatherStatus";
import { WeatherSection } from "./WeatherSection";

afterEach(cleanup);

const statusText = () => screen.getByTestId("aurora-topic-status").textContent;

describe("the aurora in the Weather topic", () => {
  it("sets and resets its brightness, and leaves the clouds alone", () => {
    let config: LibrationConfigV2 = defaultLibrationConfigV2();
    const clouds = layerOpacityFromScene(config.scene, "globalCloudsIr");
    const usual = layerOpacityFromScene(config.scene, "aurora");
    render(
      <WeatherSection
        config={config}
        updateConfig={(edit) => {
          const draft = structuredClone(config);
          edit(draft);
          config = draft;
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText("Aurora brightness"), { target: { value: "0.4" } });
    expect(layerOpacityFromScene(config.scene, "aurora")).toBe(0.4);
    expect(layerOpacityFromScene(config.scene, "globalCloudsIr")).toBe(clouds);
    fireEvent.click(screen.getByText("Reset aurora brightness"));
    expect(layerOpacityFromScene(config.scene, "aurora")).toBe(usual);
  });

  it("says what is shown, or why nothing is", () => {
    const off = defaultLibrationConfigV2();
    const on = { ...off, scene: applyLayerEnablementToScene(off.scene, { aurora: true }) };
    const { rerender } = render(<WeatherSection config={off} />);
    expect(statusText()).toMatch(/Turn on Aurora/);
    rerender(<WeatherSection config={on} productTimeLiveEnough={false} auroraStatus={null} />);
    expect(statusText()).toMatch(/none is shown at another time/);
    const auroraStatus = { hint: "shown" as const, forecastTimeMs: Date.UTC(2026, 11, 31, 0, 58) };
    rerender(<WeatherSection config={on} productTimeLiveEnough auroraStatus={auroraStatus} />);
    expect(statusText()).toBe("Aurora forecast for 00:58 UTC.");
  });
});

describe("rain and snow in the Weather topic", () => {
  it("has a key, an opacity of its own, and the time of the image", () => {
    const config = defaultLibrationConfigV2();
    const { rerender } = render(<WeatherSection config={config} />);
    expect(screen.getByRole("img", { name: /Color key: from faint/ })).toBeTruthy();
    expect(screen.getByLabelText("Rain and snow opacity")).toBeTruthy();
    const text = () => screen.getByTestId("precipitation-topic-status").textContent;
    expect(text()).toMatch(/Turn on Rain and snow/);
    const precipitationStatus = {
      hint: "shown" as const,
      imageTimeMs: Date.UTC(2026, 11, 30, 19, 30),
      hoursBehind: 0,
      newest: true,
    };
    rerender(<WeatherSection config={config} precipitationStatus={precipitationStatus} />);
    expect(text()).toBe("Rain and snow at 19:30 UTC.");
  });
});

describe("lightning in the Weather topic", () => {
  it("has a color and an opacity of its own, and says how new it is", () => {
    let config = defaultLibrationConfigV2();
    const updateConfig = (edit: (draft: LibrationConfigV2) => void) => {
      const draft = structuredClone(config);
      edit(draft);
      config = draft;
    };
    const { rerender } = render(<WeatherSection config={config} updateConfig={updateConfig} />);
    fireEvent.change(screen.getByLabelText("Lightning color"), { target: { value: "#ff00ff" } });
    expect(lightningPresentationFromScene(config.scene).color).toBe("#ff00ff");
    fireEvent.change(screen.getByLabelText("Lightning opacity"), { target: { value: "0.4" } });
    expect(layerOpacityFromScene(config.scene, "lightning")).toBe(0.4);
    const text = () => screen.getByTestId("lightning-topic-status").textContent;
    expect(text()).toMatch(/Turn on Lightning/);
    const lightningStatus = { hint: "before" as const, satelliteMs: null, networkMs: null, partly: false };
    rerender(<WeatherSection config={config} lightningStatus={lightningStatus} />);
    expect(text()).toMatch(/May 30, 2025/);
  });
});

describe("air quality in the Weather topic", () => {
  it("has an index to choose, with its own color key, and names its source", () => {
    let config = defaultLibrationConfigV2();
    const updateConfig = (edit: (draft: LibrationConfigV2) => void) => {
      const draft = structuredClone(config);
      edit(draft);
      config = draft;
    };
    const { rerender } = render(<WeatherSection config={config} updateConfig={updateConfig} />);
    const key = () => screen.getByLabelText("Color key of air quality").textContent;
    expect(key()).toMatch(/Hazardous, over 300/);
    fireEvent.change(screen.getByLabelText("Air quality index"), { target: { value: "european" } });
    fireEvent.click(screen.getByLabelText("Bad air only"));
    expect(airQualityPresentationFromScene(config.scene)).toEqual({
      scale: "european",
      badOnly: true,
      showCause: false,
    });
    const text = () => screen.getByTestId("airQuality-topic-status").textContent;
    expect(text()).toMatch(/Turn on Air quality/);
    rerender(
      <WeatherSection config={config} airQualityStatus={{ hint: "future", count: 0, pins: null }} />,
    );
    expect(key()).toMatch(/Extremely poor, over 100/);
    expect(text()).toMatch(/four days/);
    expect(screen.getByRole("link", { name: "Open-Meteo" }).getAttribute("href")).toBe("https://open-meteo.com/");
  });
});

describe("the clouds in true colors in the Weather topic", () => {
  it("have an opacity of their own, and say from when they are", () => {
    const config = defaultLibrationConfigV2();
    const { rerender } = render(<WeatherSection config={config} />);
    expect(screen.getByLabelText("Clouds in true colors opacity")).toBeTruthy();
    const text = () => screen.getByTestId("trueColorClouds-topic-status").textContent;
    expect(text()).toMatch(/Turn on Clouds in true colors/);
    const trueColorCloudsStatus = {
      hint: "shown" as const,
      fromMs: null,
      toMs: null,
      dayMs: Date.UTC(2015, 8, 2),
      hoursBehind: 0,
      partly: false,
    };
    rerender(<WeatherSection config={config} trueColorCloudsStatus={trueColorCloudsStatus} />);
    expect(text()).toMatch(/September 2, 2015/);
  });
});

describe("the temperature in the Weather topic", () => {
  it("has a key in both scales, an opacity of its own, and the forecast it is from", () => {
    const config = defaultLibrationConfigV2();
    const { rerender } = render(<WeatherSection config={config} />);
    const key = screen.getByRole("img", { name: /Color key: violet at −50 °C/ });
    expect(key.textContent).toBe("°C−40−2002040°F−40−43268104");
    expect(screen.getByLabelText("Temperature opacity")).toBeTruthy();
    const text = () => screen.getByTestId("airTemperature-topic-status").textContent;
    expect(text()).toMatch(/Turn on Temperature/);
    const airTemperature = { hint: "future" as const, timeMs: null, runMs: null, hoursBehind: 0 };
    rerender(<WeatherSection config={config} weatherStatuses={{ ...NO_WEATHER_STATUSES, airTemperature }} />);
    expect(text()).toMatch(/forecast for the next nine days/);
  });
});

describe("the air pressure in the Weather topic", () => {
  it("sets the look of the lines and what is written on the map", () => {
    let config = defaultLibrationConfigV2();
    render(
      <WeatherSection
        config={config}
        updateConfig={(edit) => {
          const draft = structuredClone(config);
          edit(draft);
          config = draft;
        }}
      />,
    );
    fireEvent.click(screen.getByLabelText("Highs and lows"));
    fireEvent.click(screen.getByLabelText("Values on the lines"));
    fireEvent.change(screen.getByLabelText("Pressure line thickness"), { target: { value: "thick" } });
    expect(airPressurePresentationFromScene(config.scene)).toEqual({
      color: "#eaf1ff",
      strokeThickness: "thick",
      showCenters: false,
      showValues: false,
    });
  });

  it("names the forecast it is from", () => {
    const timeMs = Date.UTC(2027, 0, 1, 20, 30);
    const airPressure = { hint: "shown" as const, timeMs, runMs: Date.UTC(2027, 0, 1, 12), hoursBehind: 0 };
    const config = defaultLibrationConfigV2();
    render(<WeatherSection config={config} weatherStatuses={{ ...NO_WEATHER_STATUSES, airPressure }} />);
    expect(screen.getByTestId("airPressure-topic-status").textContent).toBe(
      "Air pressure at 20:30 UTC on January 1, 2027. From the forecast of 12:00 UTC on January 1, 2027.",
    );
  });
});

describe("the wind in the Weather topic", () => {
  it("sets the arrows near the ground and of the jet stream apart from each other", () => {
    let config = defaultLibrationConfigV2();
    render(
      <WeatherSection
        config={config}
        updateConfig={(edit) => {
          const draft = structuredClone(config);
          edit(draft);
          config = draft;
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText("Wind arrows"), { target: { value: "few" } });
    fireEvent.click(screen.getByLabelText("Moving jet stream arrows"));
    expect(flowPresentationFromScene(config.scene, "wind")).toEqual({ density: "few", isMoving: true });
    expect(flowPresentationFromScene(config.scene, "jetStream")).toEqual({
      density: "normal",
      isMoving: false,
    });
  });

  it("names the forecast of each", () => {
    const timeMs = Date.UTC(2027, 0, 1, 20, 30);
    const wind = { hint: "shown" as const, timeMs, runMs: Date.UTC(2027, 0, 1, 12), hoursBehind: 0 };
    const config = defaultLibrationConfigV2();
    render(<WeatherSection config={config} weatherStatuses={{ ...NO_WEATHER_STATUSES, wind }} />);
    expect(screen.getByTestId("wind-topic-status").textContent).toMatch(
      /^Wind at 20:30 UTC on January 1, 2027\. From the forecast of 12:00 UTC/,
    );
    expect(screen.getByTestId("jetStream-topic-status").textContent).toMatch(/Turn on Jet stream/);
  });
});
