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

import { beforeEach, describe, expect, it } from "vitest";
import { NO_ALERTS, saveAlertSettings, type AlertSettings } from "../config/alertSettings";
import type { Alert } from "../core/alerts";
import { ALERTS_TOLD_LOCAL_STORAGE_KEY, AlertWatch } from "./alertWatch";

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const NOON = new Date(2027, 0, 2, 12).getTime();
const ON: AlertSettings = {
  ...NO_ALERTS,
  earthquakes: { on: true, fromMagnitude: 6 },
  iss: { on: true },
  sound: true,
};
const quake: Alert = {
  kind: "earthquakes",
  key: "earthquake:q",
  againAfterMs: null,
  title: "Earthquake",
  details: [],
  at: { lonDeg: 0, latDeg: 0 },
  endMs: null,
};
const pass: Alert = {
  ...quake,
  kind: "iss",
  key: "iss:a",
  againAfterMs: 45 * MINUTE,
  endMs: NOON + 5 * MINUTE,
};

function memoryStorage(): Storage {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  } as unknown as Storage;
}

describe("AlertWatch", () => {
  let storage: Storage;
  let sounds: number;
  const start = () => new AlertWatch(storage, () => void (sounds += 1));
  const keys = (watch: AlertWatch) => watch.getState().notices.map(({ key }) => key);

  beforeEach(() => {
    storage = memoryStorage();
    sounds = 0;
    saveAlertSettings(storage, ON);
  });

  it("tells each thing once, the latest first, with one sound for all that is new", () => {
    const watch = start();
    watch.check([quake], NOON);
    watch.check([quake, pass, { ...quake, key: "earthquake:r" }], NOON + MINUTE);
    watch.check([quake, pass], NOON + 2 * MINUTE);
    expect(keys(watch)).toEqual(["iss:a", "earthquake:r", "earthquake:q"]);
    expect(sounds).toBe(2);
  });

  it("takes a notice down after its time, or when the thing is over", () => {
    const watch = start();
    watch.check([quake, pass], NOON);
    watch.check([quake], NOON + 5 * MINUTE);
    expect(keys(watch)).toEqual(["earthquake:q"]);
    watch.check([quake], NOON + 30 * MINUTE);
    expect(keys(watch)).toEqual([]);
  });

  it("does not tell it again after a reload, nor after it was closed", () => {
    const watch = start();
    watch.check([quake], NOON);
    watch.close(quake.key);
    watch.check([quake], NOON + MINUTE);
    expect(keys(watch)).toEqual([]);
    const reloaded = start();
    reloaded.check([quake], NOON + 2 * MINUTE);
    expect(keys(reloaded)).toEqual([]);
  });

  it("tells what comes back after a while", () => {
    const watch = start();
    watch.check([pass], NOON);
    const next = { ...pass, endMs: NOON + 95 * MINUTE };
    watch.check([next], NOON + 44 * MINUTE);
    expect(keys(watch)).toEqual([]);
    watch.check([next], NOON + 90 * MINUTE);
    expect(keys(watch)).toEqual(["iss:a"]);
  });

  it("is silent in quiet hours, and without sound chosen", () => {
    const watch = start();
    watch.check([quake], new Date(2027, 0, 2, 23).getTime());
    expect(keys(watch)).toHaveLength(1);
    watch.change({ ...ON, sound: false });
    watch.check([pass], NOON + DAY);
    expect(sounds).toBe(0);
  });

  it("drops the notices of a kind that is switched off", () => {
    const watch = start();
    watch.check([quake, pass], NOON);
    watch.change({ ...ON, earthquakes: { on: false, fromMagnitude: 6 } });
    expect(keys(watch)).toEqual(["iss:a"]);
    expect(start().getState().settings.earthquakes.on).toBe(false);
  });

  it("forgets what it told long ago, and bears a list that cannot be read", () => {
    const watch = start();
    watch.check([quake], NOON);
    watch.check([pass], NOON + 61 * DAY);
    expect(Object.keys(JSON.parse(storage.getItem(ALERTS_TOLD_LOCAL_STORAGE_KEY)!))).toEqual([
      "iss:a",
    ]);
    for (const raw of ["{", "null", "7", '{"earthquake:q":"x"}']) {
      storage.setItem(ALERTS_TOLD_LOCAL_STORAGE_KEY, raw);
      const other = start();
      other.check([quake], NOON);
      expect(keys(other)).toEqual(["earthquake:q"]);
    }
  });
});
