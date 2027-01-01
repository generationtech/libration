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
import { aircraftRow, HEARD_AT_MS } from "../core/liveAircraft.testSupport";
import type { RelayAllAircraftAnswer } from "../relay/relayApi";
import { RelayFailure, type RelayClientProblem } from "../relay/relayClient";
import { AircraftWatch } from "./aircraftWatch";

const MINUTE = 60_000;
const allAircraft = vi.fn<() => Promise<RelayAllAircraftAnswer>>();
const answer = (asksLeft: number | null = 900): RelayAllAircraftAnswer => ({
  provider: "openSky",
  atMs: Date.now(),
  aircraft: [aircraftRow()],
  asksLeft,
});
const fail = (problem: RelayClientProblem) => allAircraft.mockRejectedValueOnce(new RelayFailure(problem));
const wait = (minutes: number) => vi.advanceTimersByTimeAsync(minutes * MINUTE);

async function watching(): Promise<AircraftWatch> {
  const watch = new AircraftWatch({ allAircraft });
  watch.setActive(true);
  await wait(0);
  return watch;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(HEARD_AT_MS);
  allAircraft.mockReset().mockImplementation(async () => answer());
});
afterEach(() => {
  vi.useRealTimers();
});

describe("AircraftWatch", () => {
  it("asks for nothing until someone looks, and not while nobody does", async () => {
    const watch = new AircraftWatch({ allAircraft });
    await wait(60);
    expect(allAircraft).not.toHaveBeenCalled();
    watch.setActive(true);
    await wait(0);
    expect(watch.getState().snapshot?.aircraft).toHaveLength(1);
    watch.setActive(false);
    await wait(60);
    expect(allAircraft).toHaveBeenCalledTimes(1);
    watch.setActive(true);
    await wait(0);
    expect(allAircraft).toHaveBeenCalledTimes(2);
  });

  it("asks every two minutes however often it is told that someone looks", async () => {
    const watch = await watching();
    watch.setActive(true);
    watch.setActive(false);
    watch.setActive(true);
    await wait(4);
    expect(allAircraft).toHaveBeenCalledTimes(3);
  });

  it("asks less often when little is left for the day", async () => {
    allAircraft.mockImplementation(async () => answer(40));
    await watching();
    await wait(9);
    expect(allAircraft).toHaveBeenCalledTimes(1);
    await wait(1);
    expect(allAircraft).toHaveBeenCalledTimes(2);
  });

  it("keeps what it has when it cannot get more, and tries again when it may", async () => {
    const watch = await watching();
    fail({ code: "quota", provider: "openSky", retryAtMs: HEARD_AT_MS + 32 * MINUTE });
    await wait(2);
    expect(watch.getState()).toMatchObject({ problem: { code: "quota" }, isAsking: false });
    expect(watch.getState().snapshot).not.toBeNull();
    await wait(29);
    expect(allAircraft).toHaveBeenCalledTimes(2);
    await wait(1);
    expect(watch.getState().problem).toBeNull();
  });

  it("leaves a missing account to the user, and asks again when they did something", async () => {
    fail({ code: "keyNeeded", provider: "openSky" });
    const watch = await watching();
    await wait(60);
    expect(allAircraft).toHaveBeenCalledTimes(1);
    watch.retry();
    await wait(0);
    expect(watch.getState()).toMatchObject({ problem: null, snapshot: { provider: "openSky" } });
    watch.retry();
    await wait(0);
    expect(allAircraft).toHaveBeenCalledTimes(2);
  });

  it("drops what another account was given, also when that is still on its way", async () => {
    const watch = await watching();
    let arrive = (_: RelayAllAircraftAnswer): void => {};
    allAircraft.mockImplementationOnce(() => new Promise((resolve) => (arrive = resolve)));
    fail({ code: "keyNeeded", provider: "openSky" });
    await wait(2);
    watch.forget();
    expect(watch.getState().snapshot).toBeNull();
    // The refusal is for the second question, asked without the account.
    arrive(answer());
    await wait(0);
    expect(watch.getState()).toMatchObject({ snapshot: null, problem: { code: "keyNeeded" } });
  });
});
