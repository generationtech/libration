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
import { arbitrateEventNotices, type EventNotice } from "../eventNotices";
import { astronomicalEventNotices } from "./astronomicalEventNotices";
import { astronomicalEventsInYear } from "./astronomicalEvents";

const HOUR_MS = 3_600_000;
const solsticeMs = astronomicalEventsInYear(2026).find((e) => e.title === "June solstice")!.utcMs;
const textsAt = (utcMs: number, timeZone = "UTC") =>
  astronomicalEventNotices(utcMs, timeZone).map((n) => n.text);

describe("astronomicalEventNotices", () => {
  it("announces an event from a day before until six hours after it", () => {
    expect(textsAt(solsticeMs - 24 * HOUR_MS - 1000)).toEqual([]);
    expect(textsAt(solsticeMs - 24 * HOUR_MS)).toEqual(["June solstice · tomorrow"]);
    expect(textsAt(solsticeMs - 3 * HOUR_MS)).toEqual(["June solstice · in 3h"]);
    expect(textsAt(solsticeMs)).toEqual(["June solstice · now"]);
    expect(textsAt(solsticeMs + 20 * 60_000)).toEqual(["June solstice · 20m ago"]);
    expect(textsAt(solsticeMs + 5.5 * HOUR_MS)).toEqual(["June solstice · 5h ago"]);
    expect(textsAt(solsticeMs + 6 * HOUR_MS)).toEqual([]);
  });

  it("says nothing outside the years with events", () => {
    expect(textsAt(Date.UTC(1850, 5, 21))).toEqual([]);
    expect(textsAt(Date.UTC(2150, 5, 21))).toEqual([]);
  });

  it("gives way to what is still to come once it has passed", () => {
    const eclipse: EventNotice = {
      id: "solar:x",
      family: "solarEclipse",
      lifecycle: "upcoming",
      startUtcMs: solsticeMs + 20 * HOUR_MS,
      endUtcMs: null,
      text: "Solar eclipse",
      sortTimeUtcMs: solsticeMs + 20 * HOUR_MS,
    };
    const texts = (nowMs: number) =>
      arbitrateEventNotices([...astronomicalEventNotices(nowMs, "UTC"), eclipse]).visible.map((n) => n.text);
    expect(texts(solsticeMs - HOUR_MS)).toEqual(["June solstice · in 1h", "Solar eclipse"]);
    expect(texts(solsticeMs + HOUR_MS)).toEqual(["Solar eclipse", "June solstice · 1h ago"]);
  });
});
