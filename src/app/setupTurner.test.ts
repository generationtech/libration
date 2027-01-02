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
import { loadSetupTurns, saveSetupTurns, type SetupTurns } from "../config/setupTurns";
import { takeParts } from "../config/v2/configParts";
import { defaultLibrationConfigV2, type LibrationConfigV2 } from "../config/v2/librationConfig";
import { addUserPreset, type UserPreset } from "../config/v2/userPresetsPersistence";
import { SetupTurner } from "./setupTurner";

const MINUTE_MS = 60_000;
const at = (hour: number, minute = 0): number => new Date(2027, 0, 2, hour, minute).getTime();

function memoryStorage(): Storage {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  } as unknown as Storage;
}

const LIST: SetupTurns = {
  on: true,
  by: "interval",
  everyMinutes: 5,
  turns: [
    { setup: "builtIn:quiet", fromMinute: 7 * 60 },
    { setup: "builtIn:nightSky", fromMinute: 22 * 60 },
    { setup: "own", fromMinute: 12 * 60 },
  ],
};

describe("SetupTurner", () => {
  let storage: Storage;
  let shows: (string | null)[];
  const probe = (apply: ((draft: LibrationConfigV2) => void) | null): void => {
    if (apply === null) {
      shows.push(null);
      return;
    }
    const draft = defaultLibrationConfigV2();
    apply(draft);
    const on = draft.scene.layers.filter(({ enabled }) => enabled).map(({ id }) => id);
    const scale = draft.pins.presentation.scale === "large" ? "large " : "";
    shows.push(`${scale}${on.includes("milkyWay") ? "nightSky" : on.length === 2 ? "quiet" : "own"}`);
  };
  const start = (settings: SetupTurns, nowMs: number, presets: readonly UserPreset[] = []) => {
    saveSetupTurns(storage, settings);
    return new SetupTurner(storage, presets, probe, nowMs);
  };

  beforeEach(() => {
    storage = memoryStorage();
    shows = [];
  });

  it("does nothing until it is turned on", () => {
    const turner = start({ ...LIST, on: false }, at(8));
    turner.tick(at(20));
    expect(shows).toEqual([]);
    turner.change(LIST, at(20));
    expect(shows).toEqual(["quiet"]);
  });

  it("goes round the list after the time set", () => {
    const turner = start(LIST, at(8));
    for (let minute = 1; minute <= 15; minute += 1) turner.tick(at(8, minute));
    expect(shows).toEqual(["quiet", "nightSky", "own", "quiet"]);
  });

  it("waits the whole time again after it was held", () => {
    const turner = start(LIST, at(8));
    turner.restart(at(9));
    turner.tick(at(9, 4));
    expect(shows).toEqual(["quiet"]);
    turner.tick(at(9, 5));
    expect(shows).toEqual(["quiet", "nightSky"]);
  });

  it("shows what is set for the time of day, before the first start that of the evening before", () => {
    const turner = start({ ...LIST, by: "timeOfDay" }, at(3));
    for (const nowMs of [at(6, 59), at(7), at(11, 59), at(12), at(21), at(22), at(23, 59)]) {
      turner.tick(nowMs);
    }
    expect(shows).toEqual(["nightSky", "quiet", "own", "nightSky"]);
  });

  it("passes over a preset that was deleted, and takes it up again when it is back", () => {
    const presets = addUserPreset([], "Big pins", takeParts(
      (() => {
        const config = defaultLibrationConfigV2();
        config.pins.presentation.scale = "large";
        return config;
      })(),
      ["pinLabels"],
    ));
    const turns = [
      LIST.turns[0]!,
      { setup: `saved:${presets[0]!.id}`, fromMinute: 0 },
      LIST.turns[1]!,
    ];
    const turner = start({ ...LIST, turns }, at(8), presets);
    turner.showNext(at(8));
    turner.setPresets([]);
    turner.showNext(at(8));
    turner.showNext(at(8));
    turner.showNext(at(8));
    turner.setPresets(presets);
    turner.showNext(at(8));
    turner.showNext(at(8));
    expect(shows).toEqual(["quiet", "large own", "nightSky", "quiet", "nightSky", "quiet", "large own"]);
  });

  it("stays with the setup shown while the list around it changes", () => {
    const turner = start(LIST, at(8));
    turner.showNext(at(8));
    const [quiet, nightSky, own] = turner.getState().settings.turns;
    turner.change({ ...LIST, turns: [nightSky!, quiet!, own!] }, at(8));
    expect(turner.getState().shown).toEqual({ index: 0 });
    expect(shows).toEqual(["quiet", "nightSky"]);
    turner.change({ ...LIST, turns: [quiet!, own!] }, at(8));
    expect(shows).toEqual(["quiet", "nightSky", "quiet"]);
    turner.change({ ...LIST, turns: [] }, at(8));
    expect(shows[3]).toBeNull();
    expect(turner.getState().shown).toBeNull();
  });

  it("brings back the own settings when turned off", () => {
    const turner = start(LIST, at(8));
    turner.change({ ...LIST, on: false }, at(8));
    turner.tick(at(8) + 60 * MINUTE_MS);
    expect(shows).toEqual(["quiet", null]);
  });

  it("does not show a single setup again and again", () => {
    const turner = start({ ...LIST, turns: [LIST.turns[0]!] }, at(8));
    turner.tick(at(9));
    expect(shows).toEqual(["quiet"]);
  });
});

describe("the stored list", () => {
  it("is read back, without what cannot be read", () => {
    const storage = memoryStorage();
    expect(loadSetupTurns(storage).on).toBe(false);
    saveSetupTurns(storage, LIST);
    expect(loadSetupTurns(storage)).toEqual(LIST);
    saveSetupTurns(storage, {
      ...LIST,
      everyMinutes: 0,
      turns: [LIST.turns[0]!, { setup: "own", fromMinute: 5000 }, null as never],
    });
    expect(loadSetupTurns(storage)).toEqual({ ...LIST, everyMinutes: 10, turns: [LIST.turns[0]] });
    storage.setItem("libration.setupTurns.v1", "{");
    expect(loadSetupTurns(storage).turns).toEqual([]);
  });
});
