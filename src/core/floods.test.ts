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
import { describeFlood, floodLabel, floodsAt, type Flood } from "./floods";

const day = (text: string): number => Date.parse(text);
const flood = (id: string, patch: Partial<Flood> = {}): Flood => ({
  id,
  lonDeg: 100,
  latDeg: 15,
  countries: ["Thailand"],
  alert: "green",
  startMs: day("2021-07-20"),
  endMs: day("2021-07-30"),
  page: null,
  ...patch,
});

describe("floods at a time", () => {
  it("are those that have started and are not over", () => {
    const all = [flood("a"), flood("b", { startMs: day("2021-07-25"), endMs: null })];
    const idsAt = (text: string) => floodsAt(all, day(text)).map(({ id }) => id);
    expect(idsAt("2021-07-19T23:59:00Z")).toEqual([]);
    expect(idsAt("2021-07-20")).toEqual(["a"]);
    expect(idsAt("2021-07-29T23:59:00Z")).toEqual(["b", "a"]);
    expect(idsAt("2021-07-30")).toEqual(["b"]);
  });

  it("begin with those that hit the most people", () => {
    const all = [flood("small"), flood("worst", { alert: "red" }), flood("bad", { alert: "orange" })];
    expect(floodsAt(all, day("2021-07-25")).map(({ id }) => id)).toEqual(["worst", "bad", "small"]);
  });
});

describe("a clicked flood", () => {
  const at = day("2021-07-25T12:00:00Z");

  it("is told by where, how long, and how badly", () => {
    const page = "https://www.gdacs.org/report.aspx?eventid=1";
    expect(describeFlood(flood("a", { alert: "red", page }), at)).toEqual({
      name: "Flood in Thailand",
      details: [
        "Since 20 Jul 2021, day 6 of 10",
        "More than 1,000 dead, or 800,000 driven from home",
        "The mark is in the middle of the area",
      ],
      links: [{ label: "More from GDACS", href: page }],
    });
  });

  it("has no last day while it goes on, and no link without a page", () => {
    const { details, links } = describeFlood(flood("a", { endMs: null }), at);
    expect(details[0]).toBe("Since 20 Jul 2021, day 6");
    expect(links).toEqual([]);
  });

  it.each([
    [[], "Flood", ""],
    [["Laos", "Thailand"], "Flood in Laos and Thailand", "Laos and 1 more"],
    [["Cambodia", "Laos", "Thailand"], "Flood in Cambodia, Laos, and Thailand", "Cambodia and 2 more"],
  ])("names the countries %j", (countries, name, label) => {
    expect(describeFlood(flood("a", { countries }), at).name).toBe(name);
    expect(floodLabel(flood("a", { countries }))).toBe(label);
  });
});
