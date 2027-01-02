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
 * Which alerts a screen gives (ADR 0072). They belong to the browser and not to the settings, so that no
 * preset or setup can switch them.
 */

export const ALERT_SETTINGS_LOCAL_STORAGE_KEY = "libration.alerts.v1";

export type AlertSettings = {
  readonly earthquakes: { readonly on: boolean; readonly fromMagnitude: number };
  readonly eruptions: { readonly on: boolean };
  readonly storms: { readonly on: boolean };
  readonly aurora: { readonly on: boolean; readonly fromChance: number };
  readonly iss: { readonly on: boolean };
  /** Whether earthquakes and eruptions count everywhere, or only near the places. */
  readonly where: "everywhere" | "near";
  readonly nearKm: number;
  readonly showMinutes: number;
  readonly sound: boolean;
  /** Times of day without sound, in minutes after midnight by the clock of the computer. */
  readonly quiet: { readonly on: boolean; readonly fromMinute: number; readonly toMinute: number };
};

export const ALERT_MAGNITUDES = [4, 5, 6, 7] as const;
export const ALERT_AURORA_CHANCES = [10, 30, 50] as const;
export const ALERT_NEAR_KM = [100, 250, 500, 1000, 2000] as const;
export const ALERT_SHOW_MINUTES = [5, 15, 30, 60, 180] as const;

const DAY_MINUTES = 24 * 60;

export const NO_ALERTS: AlertSettings = {
  earthquakes: { on: false, fromMagnitude: 6 },
  eruptions: { on: false },
  storms: { on: false },
  aurora: { on: false, fromChance: 30 },
  iss: { on: false },
  where: "everywhere",
  nearKm: 500,
  showMinutes: 30,
  sound: false,
  quiet: { on: true, fromMinute: 22 * 60, toMinute: 7 * 60 },
};

function oneOf(raw: unknown, choices: readonly number[], otherwise: number): number {
  return choices.find((choice) => choice === raw) ?? otherwise;
}

function minuteOr(raw: unknown, otherwise: number): number {
  return Number.isInteger(raw) && (raw as number) >= 0 && (raw as number) < DAY_MINUTES
    ? (raw as number)
    : otherwise;
}

export function normalizeAlertSettings(raw: unknown): AlertSettings {
  const top = part(raw);
  const earthquakes = part(top.earthquakes);
  const aurora = part(top.aurora);
  const quiet = part(top.quiet);
  const isOn = (kind: unknown): boolean => part(kind).on === true;
  return {
    earthquakes: {
      on: isOn(earthquakes),
      fromMagnitude: oneOf(
        earthquakes.fromMagnitude,
        ALERT_MAGNITUDES,
        NO_ALERTS.earthquakes.fromMagnitude,
      ),
    },
    eruptions: { on: isOn(top.eruptions) },
    storms: { on: isOn(top.storms) },
    aurora: {
      on: isOn(aurora),
      fromChance: oneOf(aurora.fromChance, ALERT_AURORA_CHANCES, NO_ALERTS.aurora.fromChance),
    },
    iss: { on: isOn(top.iss) },
    where: top.where === "near" ? "near" : "everywhere",
    nearKm: oneOf(top.nearKm, ALERT_NEAR_KM, NO_ALERTS.nearKm),
    showMinutes: oneOf(top.showMinutes, ALERT_SHOW_MINUTES, NO_ALERTS.showMinutes),
    sound: top.sound === true,
    quiet: {
      on: quiet.on !== false,
      fromMinute: minuteOr(quiet.fromMinute, NO_ALERTS.quiet.fromMinute),
      toMinute: minuteOr(quiet.toMinute, NO_ALERTS.quiet.toMinute),
    },
  };
}

function part(raw: unknown): Record<string, unknown> {
  return typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
}

export function loadAlertSettings(storage: Storage | null): AlertSettings {
  try {
    return normalizeAlertSettings(
      JSON.parse(storage?.getItem(ALERT_SETTINGS_LOCAL_STORAGE_KEY) ?? "null"),
    );
  } catch {
    return NO_ALERTS;
  }
}

export function saveAlertSettings(storage: Storage | null, settings: AlertSettings): void {
  try {
    storage?.setItem(ALERT_SETTINGS_LOCAL_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // They last until the page is reloaded.
  }
}

/** Whether a minute of the day is in the quiet hours, which may go past midnight. */
export function isQuietAt({ quiet }: AlertSettings, minute: number): boolean {
  const { on, fromMinute, toMinute } = quiet;
  if (!on) return false;
  const length = (toMinute - fromMinute + DAY_MINUTES) % DAY_MINUTES;
  return (minute - fromMinute + DAY_MINUTES) % DAY_MINUTES < length;
}
