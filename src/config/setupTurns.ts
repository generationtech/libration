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

/**
 * Setups that take turns on a screen that nobody touches (ADR 0071): which, and when.
 * They belong to the browser and not to the settings, so that no preset can contain them.
 */

import { BUILT_IN_PRESETS } from "./builtInPresets";
import { applyParts } from "./v2/configParts";
import type { LibrationConfigV2 } from "./v2/librationConfig";
import type { UserPreset } from "./v2/userPresetsPersistence";

export const SETUP_TURNS_LOCAL_STORAGE_KEY = "libration.setupTurns.v1";

/** The setup that changes nothing. */
export const OWN_SETTINGS = "own";

export type SetupTurn = {
  /** {@link OWN_SETTINGS}, or a preset: `builtIn:` or `saved:` and its id. */
  readonly setup: string;
  /** When it starts by the time of day, in minutes after midnight. */
  readonly fromMinute: number;
};

export type SetupTurns = {
  readonly on: boolean;
  readonly by: "interval" | "timeOfDay";
  readonly everyMinutes: number;
  readonly turns: readonly SetupTurn[];
};

export const TURN_MINUTES = [1, 2, 5, 10, 15, 30, 60, 120, 360] as const;
const DAY_MINUTES = 24 * 60;
const MAX_TURNS = 24;

export const NO_TURNS: SetupTurns = { on: false, by: "interval", everyMinutes: 10, turns: [] };

export type Setup = {
  readonly id: string;
  readonly name: string;
  readonly apply: (draft: LibrationConfigV2) => void;
};

export function availableSetups(presets: readonly UserPreset[]): Setup[] {
  return [
    { id: OWN_SETTINGS, name: "My own settings", apply: () => undefined },
    ...BUILT_IN_PRESETS.map(({ id, name, apply }) => ({ id: `builtIn:${id}`, name, apply })),
    ...presets.map((preset) => ({
      id: `saved:${preset.id}`,
      name: preset.name,
      apply: (draft: LibrationConfigV2) => applyParts(draft, preset),
    })),
  ];
}

const START_HOURS = [7, 12, 18, 22];

/** Adds a setup at the end, with a time of day that is likely to suit. */
export function addTurn(turns: readonly SetupTurn[], setup: string): readonly SetupTurn[] {
  if (turns.length >= MAX_TURNS) return turns;
  return [...turns, { setup, fromMinute: (START_HOURS[turns.length] ?? 0) * 60 }];
}

function isTurn(raw: unknown): raw is SetupTurn {
  const { setup, fromMinute } = (raw ?? {}) as Partial<SetupTurn>;
  return (
    typeof setup === "string" &&
    Number.isInteger(fromMinute) &&
    fromMinute! >= 0 &&
    fromMinute! < DAY_MINUTES
  );
}

export function loadSetupTurns(storage: Storage | null): SetupTurns {
  try {
    const raw = JSON.parse(storage?.getItem(SETUP_TURNS_LOCAL_STORAGE_KEY) ?? "null") as {
      [key in keyof SetupTurns]?: unknown;
    } | null;
    if (raw === null || !Array.isArray(raw.turns)) return NO_TURNS;
    return {
      on: raw.on === true,
      by: raw.by === "timeOfDay" ? "timeOfDay" : "interval",
      everyMinutes:
        TURN_MINUTES.find((minutes) => minutes === raw.everyMinutes) ?? NO_TURNS.everyMinutes,
      turns: raw.turns
        .filter(isTurn)
        .slice(0, MAX_TURNS)
        .map(({ setup, fromMinute }) => ({ setup, fromMinute })),
    };
  } catch {
    return NO_TURNS;
  }
}

export function saveSetupTurns(storage: Storage | null, turns: SetupTurns): void {
  try {
    storage?.setItem(SETUP_TURNS_LOCAL_STORAGE_KEY, JSON.stringify(turns));
  } catch {
    // They last until the page is reloaded.
  }
}

/** The next turn after `index` whose setup exists, `index` itself coming last; -1 when none does. */
export function turnAfter(
  turns: readonly SetupTurn[],
  index: number,
  exists: (setup: string) => boolean,
): number {
  for (let step = 1; step <= turns.length; step += 1) {
    const next = (index + step) % turns.length;
    if (exists(turns[next]!.setup)) return next;
  }
  return -1;
}

/** The turn that started last before this minute of the day, perhaps the day before; -1 when none exists. */
export function turnAtMinute(
  turns: readonly SetupTurn[],
  minute: number,
  exists: (setup: string) => boolean,
): number {
  let found = -1;
  let shortest = DAY_MINUTES;
  turns.forEach(({ setup, fromMinute }, i) => {
    const ago = (minute - fromMinute + DAY_MINUTES) % DAY_MINUTES;
    if (exists(setup) && ago < shortest) {
      found = i;
      shortest = ago;
    }
  });
  return found;
}
