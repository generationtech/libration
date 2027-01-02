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
import {
  ALERT_SETTINGS_LOCAL_STORAGE_KEY,
  isQuietAt,
  loadAlertSettings,
  NO_ALERTS,
  normalizeAlertSettings,
  saveAlertSettings,
  type AlertSettings,
} from "./alertSettings";

function memoryStorage(): Storage {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  } as unknown as Storage;
}

describe("alert settings", () => {
  it("are all off at first", () => {
    const { earthquakes, eruptions, storms, aurora, iss, sound } = loadAlertSettings(memoryStorage());
    expect([earthquakes.on, eruptions.on, storms.on, aurora.on, iss.on, sound]).not.toContain(true);
    expect(loadAlertSettings(null)).toEqual(NO_ALERTS);
  });

  it("come back as they were saved", () => {
    const storage = memoryStorage();
    const chosen: AlertSettings = {
      earthquakes: { on: true, fromMagnitude: 5 },
      eruptions: { on: true },
      storms: { on: true },
      aurora: { on: true, fromChance: 50 },
      iss: { on: true },
      where: "near",
      nearKm: 1000,
      showMinutes: 60,
      sound: true,
      quiet: { on: false, fromMinute: 1, toMinute: 0 },
    };
    saveAlertSettings(storage, chosen);
    expect(loadAlertSettings(storage)).toEqual(chosen);
  });

  it("put right what cannot be used, and keep the rest", () => {
    for (const raw of [null, 7, "x", [], {}]) expect(normalizeAlertSettings(raw)).toEqual(NO_ALERTS);
    expect(
      normalizeAlertSettings({
        earthquakes: { on: true, fromMagnitude: -3 },
        aurora: null,
        nearKm: "500",
        quiet: { fromMinute: 1440, toMinute: 30 },
      }),
    ).toEqual({
      ...NO_ALERTS,
      earthquakes: { on: true, fromMagnitude: 6 },
      quiet: { on: true, fromMinute: 22 * 60, toMinute: 30 },
    });
    const storage = memoryStorage();
    storage.setItem(ALERT_SETTINGS_LOCAL_STORAGE_KEY, "{");
    expect(loadAlertSettings(storage)).toEqual(NO_ALERTS);
  });

  it("know quiet hours within a day and past midnight", () => {
    const quiet = (fromHour: number, toHour: number, hour: number, on = true) =>
      isQuietAt(
        { ...NO_ALERTS, quiet: { on, fromMinute: fromHour * 60, toMinute: toHour * 60 } },
        hour * 60,
      );
    expect([21, 22, 23, 0, 6, 7, 12].map((hour) => quiet(22, 7, hour))).toEqual(
      [false, true, true, true, true, false, false],
    );
    expect([12, 13, 14, 15].map((hour) => quiet(13, 15, hour))).toEqual([false, true, true, false]);
    expect(quiet(22, 7, 23, false)).toBe(false);
    expect(quiet(9, 9, 9)).toBe(false);
  });
});
