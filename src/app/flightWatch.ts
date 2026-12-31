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
/** The flight the user is watching: looks it up when asked to, and then keeps it up to date (ADR 0056). */

import type { FlightQuery } from "../core/flightNumber";
import { FLIGHT_GAP_MS, type WatchedFlight } from "../core/watchedFlight";
import type { FlightPoint, RelayFlight, RelayFlightAnswer, RelayQuota } from "../relay/relayApi";
import { RelayFailure, type RelayClient, type RelayClientProblem } from "../relay/relayClient";

export type FlightWatchProblem =
  | RelayClientProblem
  /** The aircraft is heard, but not where it is. */
  | { readonly code: "noPosition" };

export type FlightWatchState = {
  readonly asked: FlightQuery | null;
  readonly isLooking: boolean;
  /** Why there is no flight, or why the one there is could not be brought up to date. */
  readonly problem: FlightWatchProblem | null;
  readonly flight: WatchedFlight | null;
  readonly quota: RelayQuota | null;
};

const REFRESH_MS = 2 * 60_000;
/** Over an ocean nobody hears it for hours. */
const REFRESH_UNHEARD_MS = 5 * 60_000;
const REFRESH_SPARING_MS = 10 * 60_000;
const SPARE_BELOW = 50;

const NOTHING: FlightWatchState = {
  asked: null,
  isLooking: false,
  problem: null,
  flight: null,
  quota: null,
};

export class FlightWatch {
  private state: FlightWatchState;
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private isActive = false;
  private isDue = false;
  /** Tells the answers to the latest question from those that come after it was dropped. */
  private question = 0;

  constructor(
    private readonly client: Pick<RelayClient, "flight" | "track">,
    flight: WatchedFlight | null = null,
  ) {
    this.state = { ...NOTHING, flight };
  }

  readonly getState = (): FlightWatchState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Drops the flight there was, and looks for this one once. */
  async find(asked: FlightQuery): Promise<void> {
    const question = this.begin();
    this.set({ ...NOTHING, asked, isLooking: true, quota: this.state.quota });
    let next: Partial<FlightWatchState>;
    try {
      const heard = await this.firstHeard(asked);
      const flight = heard && (await this.watched(asked, heard));
      next = flight ? { flight } : { problem: { code: heard ? "noPosition" : "notFound" } };
    } catch (error) {
      next = { problem: problemOf(error) };
    }
    if (question === this.question) {
      this.set({ ...next, isLooking: false });
      if (next.flight) {
        this.refreshAfter(REFRESH_MS);
      }
    }
  }

  stop(): void {
    this.begin();
    this.set({ ...NOTHING, quota: this.state.quota });
  }

  /** Whether anyone is looking, and at the present. Otherwise nothing is asked unless the user does. */
  setActive(isActive: boolean): void {
    this.isActive = isActive;
    if (isActive && this.isDue) {
      void this.refresh();
    }
  }

  private begin(): number {
    this.isDue = false;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    return ++this.question;
  }

  private refreshAfter(ms: number): void {
    const { quota } = this.state;
    const isScarce = quota !== null && quota.left < SPARE_BELOW;
    this.timer = setTimeout(
      () => {
        this.timer = null;
        this.isDue = true;
        if (this.isActive) {
          void this.refresh();
        }
      },
      isScarce ? Math.max(ms, REFRESH_SPARING_MS) : ms,
    );
  }

  private async refresh(): Promise<void> {
    const { asked, flight } = this.state;
    if (!asked || !flight) {
      return;
    }
    const question = this.begin();
    let next: Partial<FlightWatchState>;
    let waitMs = REFRESH_MS;
    try {
      const { flight: heard, quota } = await this.client.flight(flight.callSign);
      this.keepQuota(quota);
      // Not heard now is no problem: it is shown where it was heard last.
      next = { problem: null, flight: heard ? await this.broughtUpToDate(asked, flight, heard) : flight };
      if (!heard) {
        waitMs = REFRESH_UNHEARD_MS;
      }
    } catch (error) {
      const problem = problemOf(error);
      next = { problem };
      const retryAtMs = "retryAtMs" in problem ? problem.retryAtMs : undefined;
      waitMs = Math.max(REFRESH_UNHEARD_MS, (retryAtMs ?? 0) - Date.now());
    }
    if (question === this.question) {
      this.set(next);
      this.refreshAfter(waitMs);
    }
  }

  private async firstHeard({ callSigns }: FlightQuery): Promise<RelayFlightAnswer["flight"]> {
    for (const callSign of callSigns) {
      const { flight, quota } = await this.client.flight(callSign);
      this.keepQuota(quota);
      if (flight) {
        return flight;
      }
    }
    return null;
  }

  /** With its track from the start. Null when nobody knows where it is or was. */
  private async watched(asked: FlightQuery, heard: RelayFlight): Promise<WatchedFlight | null> {
    const { provider, typeName, points, quota } = await this.client.track(heard.aircraft);
    this.keepQuota(quota);
    const { aircraft, callSign, registration, typeCode, fix } = heard;
    const all = withPoint(points, fix);
    return all.length === 0
      ? null
      : {
          provider,
          label: asked.label,
          airlineName: asked.airlineName,
          aircraft,
          callSign,
          registration,
          typeCode,
          typeName,
          points: all,
          fix,
        };
  }

  private async broughtUpToDate(
    asked: FlightQuery,
    flight: WatchedFlight,
    heard: RelayFlight,
  ): Promise<WatchedFlight> {
    const { fix } = heard;
    const last = flight.points[flight.points.length - 1]!;
    // After a while without news its track has more of the way than the two ends.
    if (heard.aircraft !== flight.aircraft || (fix && fix.atMs - last.atMs > FLIGHT_GAP_MS)) {
      return (await this.watched(asked, heard)) ?? flight;
    }
    return fix && fix.atMs > last.atMs
      ? { ...flight, fix, points: withPoint(flight.points, fix) }
      : flight;
  }

  private keepQuota(quota: RelayQuota | null): void {
    if (quota) {
      this.set({ quota });
    }
  }

  private set(next: Partial<FlightWatchState>): void {
    this.state = { ...this.state, ...next };
    this.listeners.forEach((listener) => listener());
  }
}

function withPoint(points: readonly FlightPoint[], fix: FlightPoint | null): readonly FlightPoint[] {
  const last = points[points.length - 1];
  return fix && fix.atMs > (last?.atMs ?? -Infinity) ? [...points, fix] : points;
}

function problemOf(error: unknown): FlightWatchProblem {
  if (error instanceof RelayFailure) {
    return error.problem;
  }
  throw error;
}
