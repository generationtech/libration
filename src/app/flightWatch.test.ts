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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseFlightQuery } from "../core/flightNumber";
import type { FlightFix, RelayFlight, RelayQuota } from "../relay/relayApi";
import { RelayFailure } from "../relay/relayClient";
import { FlightWatch } from "./flightWatch";

const T0 = Date.parse("2026-12-30T20:00:00Z");
const MINUTE = 60_000;
const QUOTA: RelayQuota = { left: 400, limit: 500, resetsAtMs: null };
const ASKED = parseFlightQuery("LH 401")!;

const fixAt = (atMs: number, lonDeg = -40): FlightFix => ({
  atMs,
  lonDeg,
  latDeg: 50,
  onGround: false,
  altitudeFt: 37_000,
  speedKt: 500,
  headingDeg: 80,
  climbFtMin: 0,
});
const heard = (fix: FlightFix | null, callSign = "DLH401"): RelayFlight => ({
  aircraft: "3c6704",
  callSign,
  registration: "D-AIXD",
  typeCode: "A359",
  fix,
});

const flight = vi.fn();
const track = vi.fn();
const answer = (found: RelayFlight | null, quota = QUOTA) => ({ provider: "adsbLol", flight: found, quota });
const trackAnswer = (points: readonly FlightFix[]) => ({
  provider: "adsbLol",
  typeName: "AIRBUS A-350-900",
  points,
  quota: QUOTA,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  flight.mockReset();
  track.mockReset().mockResolvedValue(trackAnswer([fixAt(T0 - 60 * MINUTE, -50)]));
});
afterEach(() => {
  vi.useRealTimers();
});

async function watching(): Promise<FlightWatch> {
  flight.mockResolvedValueOnce(answer(heard(fixAt(T0))));
  const watch = new FlightWatch({ flight, track });
  watch.setActive(true);
  await watch.find(ASKED);
  return watch;
}

describe("FlightWatch", () => {
  it("asks for nothing by itself", async () => {
    const watch = new FlightWatch({ flight, track });
    watch.setActive(true);
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(flight).not.toHaveBeenCalled();
    expect(watch.getState().flight).toBeNull();
  });

  it("finds a flight under any call sign it may have, with its track up to now", async () => {
    flight.mockResolvedValueOnce(answer(null)).mockResolvedValueOnce(answer(heard(fixAt(T0), "CLH401")));
    const watch = new FlightWatch({ flight, track });
    const found = watch.find(ASKED);
    expect(watch.getState().isLooking).toBe(true);
    await found;
    expect(flight.mock.calls).toEqual([["DLH401"], ["CLH401"]]);
    const state = watch.getState();
    expect(state).toMatchObject({ isLooking: false, problem: null, quota: { left: 400 } });
    expect(state.flight).toMatchObject({ label: "LH 401", callSign: "CLH401", typeName: "AIRBUS A-350-900" });
    expect(state.flight!.points.map((p) => p.atMs)).toEqual([T0 - 60 * MINUTE, T0]);
  });

  it("says why there is none, and does not go on asking", async () => {
    flight.mockResolvedValue(answer(null));
    const watch = new FlightWatch({ flight, track });
    watch.setActive(true);
    await watch.find(ASKED);
    expect(watch.getState().problem).toEqual({ code: "notFound" });
    flight.mockResolvedValue(answer(heard(null)));
    track.mockResolvedValue(trackAnswer([]));
    await watch.find(ASKED);
    expect(watch.getState().problem).toEqual({ code: "noPosition" });
    flight.mockRejectedValue(new RelayFailure({ code: "noRelay" }));
    await watch.find(ASKED);
    expect(watch.getState()).toMatchObject({ problem: { code: "noRelay" }, isLooking: false });
    const asked = flight.mock.calls.length;
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(flight).toHaveBeenCalledTimes(asked);
  });

  it("adds where it is every two minutes, without asking for the track again", async () => {
    const watch = await watching();
    flight.mockResolvedValue(answer(heard(fixAt(T0 + 2 * MINUTE, -39))));
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(flight).toHaveBeenCalledTimes(2);
    expect(watch.getState().flight!.points).toHaveLength(3);
    expect(watch.getState().flight!.fix!.lonDeg).toBe(-39);
    expect(track).toHaveBeenCalledTimes(1);
  });

  it("asks for the track again when it is heard after a gap", async () => {
    const watch = await watching();
    flight.mockResolvedValueOnce(answer(null));
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(watch.getState()).toMatchObject({ problem: null, flight: { callSign: "DLH401" } });
    flight.mockResolvedValue(answer(heard(fixAt(T0 + 20 * MINUTE, -30))));
    await vi.advanceTimersByTimeAsync(4 * MINUTE);
    expect(track).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(track).toHaveBeenCalledTimes(2);
  });

  it("asks nothing while nobody is looking, and at once when somebody is again", async () => {
    const watch = await watching();
    watch.setActive(false);
    await vi.advanceTimersByTimeAsync(30 * MINUTE);
    expect(flight).toHaveBeenCalledTimes(1);
    flight.mockResolvedValue(answer(null));
    watch.setActive(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(flight).toHaveBeenCalledTimes(2);
  });

  it("is sparing with the last of the day's lookups, and waits when they are used up", async () => {
    const watch = await watching();
    flight.mockResolvedValueOnce(answer(null, { ...QUOTA, left: 20 }));
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    flight.mockRejectedValue(new RelayFailure({ code: "quota", retryAtMs: T0 + 5 * 60 * MINUTE }));
    await vi.advanceTimersByTimeAsync(9 * MINUTE);
    expect(flight).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(flight).toHaveBeenCalledTimes(3);
    expect(watch.getState()).toMatchObject({ problem: { code: "quota" }, flight: { callSign: "DLH401" } });
    await vi.advanceTimersByTimeAsync(4 * 60 * MINUTE);
    expect(flight).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(50 * MINUTE);
    expect(flight).toHaveBeenCalledTimes(4);
  });

  it("drops an answer that comes after the flight was dropped", async () => {
    let give: (value: unknown) => void = () => {};
    flight.mockReturnValueOnce(new Promise((resolve) => (give = resolve)));
    const watch = new FlightWatch({ flight, track });
    const found = watch.find(ASKED);
    watch.stop();
    give(answer(heard(fixAt(T0))));
    await found;
    expect(watch.getState()).toMatchObject({ flight: null, isLooking: false, asked: null });
    await vi.advanceTimersByTimeAsync(10 * MINUTE);
    expect(flight).toHaveBeenCalledTimes(1);
  });
});
