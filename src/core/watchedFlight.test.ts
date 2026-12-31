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
import { distanceKm } from "./greatCircle";
import { createFlightTracker, flightAt } from "./watchedFlight";
import { flightPoint as at, watchedFlight as flightOf } from "./watchedFlight.testSupport";

const MINUTE = 60_000;

describe("flightAt", () => {
  const flight = flightOf([at(0, 170, 0), at(5, 176, 0), at(60, -170, 0)]);

  it("is between the places it was heard, the short way round", () => {
    const here = flightAt(flight, 32.5 * MINUTE)!;
    expect(here.lonDeg).toBeCloseTo(-177, 6);
    expect(here.latDeg).toBeCloseTo(0, 6);
    expect(here.headingDeg).toBeCloseTo(90, 6);
    expect(here).toMatchObject({ isLost: false, isGuess: true });
  });

  it("is nowhere before it was first heard, and a day after it was last heard", () => {
    expect(flightAt(flight, -1)).toBeNull();
    expect(flightAt(flight, (60 + 25 * 60) * MINUTE)).toBeNull();
  });

  it("moves on for five minutes, then waits there", () => {
    const from = { lonDeg: -170, latDeg: 0 };
    expect(distanceKm(from, flightAt(flight, 63 * MINUTE)!)).toBeCloseTo(480 * 1.852 * (3 / 60), 3);
    const held = flightAt(flight, 200 * MINUTE)!;
    expect(distanceKm(from, held)).toBeCloseTo(480 * 1.852 * (5 / 60), 3);
    expect(held).toMatchObject({ isLost: true, heardAtMs: 60 * MINUTE });
  });

  it("stays where it landed", () => {
    const landed = flightOf([at(0, 8, 50), at(5, 8.5, 50, true)], { speedKt: 12 });
    expect(flightAt(landed, 90 * MINUTE)).toMatchObject({
      lonDeg: 8.5,
      latDeg: 50,
      onGround: true,
      isLost: false,
    });
  });
});

describe("createFlightTracker", () => {
  it("tells what was heard from the way across a gap", () => {
    const flight = flightOf([at(0, 0, 0), at(5, 5, 0), at(60, 30, 0), at(65, 35, 0)]);
    const track = createFlightTracker();
    const ends = (minutes: number) => {
      const { heard, guessed } = track(flight, minutes * MINUTE);
      const of = ({ bounds }: { bounds: { west: number; east: number } }) => [
        Math.round(bounds.west),
        Math.round(bounds.east),
      ];
      return { heard: heard.map(of), guessed: guessed.map(of) };
    };
    expect(ends(2.5)).toEqual({ heard: [[0, 3]], guessed: [] });
    expect(ends(32.5)).toEqual({ heard: [[0, 5]], guessed: [[5, 18]] });
    expect(ends(65)).toEqual({ heard: [[0, 5], [30, 35], [35, 35]], guessed: [[5, 30]] });
    expect(ends(-5)).toEqual({ heard: [], guessed: [] });
  });
});
