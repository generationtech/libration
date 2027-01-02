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

/** Shows one setup after another, over the user's own settings (ADR 0071). */

import {
  availableSetups,
  loadSetupTurns,
  saveSetupTurns,
  turnAfter,
  turnAtMinute,
  type Setup,
  type SetupTurns,
} from "../config/setupTurns";
import type { UserPreset } from "../config/v2/userPresetsPersistence";

export type SetupTurnerState = {
  readonly settings: SetupTurns;
  /** The turn whose setup is shown, a new object each time one is; null while they take no turns. */
  readonly shown: { readonly index: number } | null;
};

const MINUTE_MS = 60_000;

export class SetupTurner {
  private state: SetupTurnerState;
  private setups: readonly Setup[];
  private sinceMs = 0;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly storage: Storage | null,
    presets: readonly UserPreset[],
    /** Called with null to show only the user's own settings. */
    private readonly show: (apply: Setup["apply"] | null) => void,
    nowMs: number,
  ) {
    this.setups = availableSetups(presets);
    this.state = { settings: loadSetupTurns(storage), shown: null };
    if (this.state.settings.on) this.showTurn(this.firstTurn(nowMs), nowMs);
  }

  readonly getState = (): SetupTurnerState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** A changed preset is shown as it is now from its next turn on. */
  setPresets(presets: readonly UserPreset[]): void {
    this.setups = availableSetups(presets);
  }

  change(settings: SetupTurns, nowMs: number): void {
    const { settings: before, shown } = this.state;
    saveSetupTurns(this.storage, settings);
    this.state = { settings, shown };
    if (!settings.on) {
      if (shown) this.showTurn(-1, nowMs);
    } else if (shown === null) {
      this.showTurn(this.firstTurn(nowMs), nowMs);
    } else {
      const was = before.turns[shown.index]!;
      const moved = settings.turns.indexOf(was);
      const index =
        moved < 0 && settings.turns.length === before.turns.length ? shown.index : moved;
      if (settings.turns[index]?.setup !== was.setup) {
        this.showTurn(this.firstTurn(nowMs), nowMs);
      } else if (index !== shown.index) {
        this.state = { settings, shown: { index } };
      }
    }
    this.tell();
  }

  /** The one shown now keeps its place for the whole time again. */
  restart(nowMs: number): void {
    this.sinceMs = nowMs;
  }

  /** Changes the setup if it is time. */
  tick(nowMs: number): void {
    const { settings, shown } = this.state;
    if (!settings.on) return;
    if (settings.by === "timeOfDay" || shown === null) {
      const index = this.firstTurn(nowMs);
      if (index === (shown?.index ?? -1)) return;
      this.showTurn(index, nowMs);
    } else {
      // The clock of the computer may be set back.
      if (Math.abs(nowMs - this.sinceMs) < settings.everyMinutes * MINUTE_MS) return;
      const index = turnAfter(settings.turns, shown.index, this.exists);
      this.sinceMs = nowMs;
      if (index === shown.index) return;
      this.showTurn(index, nowMs);
    }
    this.tell();
  }

  showNext(nowMs: number): void {
    const { settings, shown } = this.state;
    if (shown === null) return;
    this.showTurn(turnAfter(settings.turns, shown.index, this.exists), nowMs);
    this.tell();
  }

  private readonly exists = (setup: string): boolean => this.setups.some(({ id }) => id === setup);

  private firstTurn(nowMs: number): number {
    const { by, turns } = this.state.settings;
    if (by === "interval") return turnAfter(turns, -1, this.exists);
    const now = new Date(nowMs);
    return turnAtMinute(turns, now.getHours() * 60 + now.getMinutes(), this.exists);
  }

  private showTurn(index: number, nowMs: number): void {
    const { settings } = this.state;
    const setup = this.setups.find(({ id }) => id === settings.turns[index]?.setup);
    this.sinceMs = nowMs;
    this.state = { settings, shown: setup ? { index } : null };
    this.show(setup?.apply ?? null);
  }

  private tell(): void {
    for (const listener of this.listeners) listener();
  }
}
