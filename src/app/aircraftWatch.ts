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
/** Every aircraft in the world, asked for again and again while someone looks at them (ADR 0060). */

import { aircraftSnapshot, type AircraftSnapshot } from "../core/liveAircraft";
import { RelayFailure, type RelayClient, type RelayClientProblem } from "../relay/relayClient";

export type AircraftWatchState = {
  readonly isAsking: boolean;
  /** Why there are none, or why those there are could not be brought up to date. */
  readonly problem: RelayClientProblem | null;
  readonly snapshot: AircraftSnapshot | null;
};

const REFRESH_MS = 2 * 60_000;
const REFRESH_SPARING_MS = 10 * 60_000;
const SPARE_BELOW = 100;
const RETRY_MS = 3 * 60_000;
/** Asking again changes nothing about these. The user can. */
const LASTING: readonly RelayClientProblem["code"][] = [
  "keyNeeded",
  "keyRefused",
  "notOffered",
  "noRelay",
];

export class AircraftWatch {
  private state: AircraftWatchState;
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private isActive = false;
  private isDue = true;

  constructor(
    private readonly client: Pick<RelayClient, "allAircraft">,
    snapshot: AircraftSnapshot | null = null,
  ) {
    this.state = { isAsking: false, problem: null, snapshot };
  }

  readonly getState = (): AircraftWatchState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Whether the layer is on, and anyone is looking, at the present. Otherwise nothing is asked. */
  setActive(isActive: boolean): void {
    this.isActive = isActive;
    this.askIfDue();
  }

  /** After the user did something about a lasting problem. Whatever else there is goes on as it was. */
  retry(): void {
    const { problem } = this.state;
    if (problem && LASTING.includes(problem.code)) {
      this.isDue = true;
      this.askIfDue();
    }
  }

  /** After the account changed: what one could see the other may not. */
  forget(): void {
    this.set({ snapshot: null, problem: null });
    this.isDue = true;
    this.askIfDue();
  }

  private askIfDue(): void {
    if (this.isActive && this.isDue && !this.state.isAsking) {
      void this.ask();
    }
  }

  private async ask(): Promise<void> {
    this.isDue = false;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.set({ isAsking: true });
    let next: Partial<AircraftWatchState>;
    let waitMs: number | null;
    try {
      const answer = await this.client.allAircraft();
      next = { snapshot: aircraftSnapshot(answer), problem: null };
      waitMs =
        answer.asksLeft !== null && answer.asksLeft < SPARE_BELOW ? REFRESH_SPARING_MS : REFRESH_MS;
    } catch (error) {
      if (!(error instanceof RelayFailure)) {
        throw error;
      }
      const { problem } = error;
      next = { problem };
      waitMs = LASTING.includes(problem.code)
        ? null
        : Math.max(RETRY_MS, (problem.retryAtMs ?? 0) - Date.now());
    }
    // Forgotten meanwhile: this answer was for the account before.
    if (this.isDue) {
      this.set({ isAsking: false });
      this.askIfDue();
      return;
    }
    this.set({ ...next, isAsking: false });
    if (waitMs !== null) {
      this.timer = setTimeout(() => {
        this.timer = null;
        this.isDue = true;
        this.askIfDue();
      }, waitMs);
    }
  }

  private set(next: Partial<AircraftWatchState>): void {
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) {
      listener();
    }
  }
}
