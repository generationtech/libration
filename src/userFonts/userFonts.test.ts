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

import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { fontNames } from "./fontNames";
import { createUserFonts } from "./userFonts";
import { userFontSlotOf } from "./userFontSlots";
import type { UserFontStore } from "./userFontStore";

/** A file with nothing of a font but its names, as Windows writes them. */
function fontNamed(name: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(28 + 18 + name.length * 2);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x00010000);
  view.setUint16(4, 1);
  view.setUint32(12, 0x6e616d65);
  view.setUint32(20, 28);
  view.setUint16(30, 1);
  view.setUint16(32, 18);
  view.setUint16(34, 3);
  view.setUint16(40, 1);
  view.setUint16(42, name.length * 2);
  [...name].forEach((letter, i) => view.setUint16(46 + i * 2, letter.charCodeAt(0)));
  return bytes;
}

function setup(kept = new Map<string, Uint8Array<ArrayBuffer>>(), overrides: Partial<UserFontStore> = {}, extras: string[] = []) {
  const store: UserFontStore = {
    readAll: async () => new Map(kept),
    write: async (id, font) => void kept.set(id, font),
    remove: async (id) => void kept.delete(id),
    ...overrides,
  };
  const swap = vi.fn(async () => undefined);
  const folder = { ids: () => extras, read: async () => fontNamed("From the folder") };
  return { kept, swap, fonts: createUserFonts(store, swap, folder) };
}

describe("the names in a font", () => {
  it("reads them from TrueType and OpenType files", () => {
    const read = (name: string) => fontNames(new Uint8Array(readFileSync(`src/assets/fonts/source/${name}`)));
    expect(read("Bungee-Regular.ttf")).toContain("Bungee");
    expect(read("ZeroesOne-Regular.otf")).toContain("Zeroes One");
  });

  it("finds none in what is no font, or is cut short", () => {
    expect(fontNames(new Uint8Array())).toEqual([]);
    expect(fontNames(strToU8("<!doctype html>"))).toEqual([]);
    expect(fontNames(fontNamed("Kremlin").slice(0, 30))).toEqual([]);
  });

  it("knows the originals, and takes no other font for one", () => {
    expect(userFontSlotOf(fontNamed("Kremlin"))?.id).toBe("kremlin");
    expect(userFontSlotOf(fontNamed("FLIPclockBlack"))?.id).toBe("flip-clock");
    expect(userFontSlotOf(fontNamed("Computer"))?.id).toBe("computer");
    expect(userFontSlotOf(fontNamed("Kremlin Advisor"))).toBeUndefined();
  });
});

describe("the user's own fonts", () => {
  it("puts an original to use, out of a zip file too, and keeps it", async () => {
    const { fonts, kept, swap } = setup();
    const heard = vi.fn();
    fonts.subscribe(heard);
    const zip = zipSync({ "readme.txt": strToU8("hello"), "fonts/KREMLIN.TTF": fontNamed("Kremlin") });
    const { added, unknown, isKept } = await fonts.add([
      new File([new Uint8Array(zip)], "kremlin.zip"),
      new File([fontNamed("Computer")], "COMPUTER.TTF"),
      new File([fontNamed("Arial")], "arial.ttf"),
      new File(["PK, but no zip"], "broken.zip"),
    ]);
    expect(added.map(({ id }) => id)).toEqual(["kremlin", "computer"]);
    expect(unknown).toEqual(["arial.ttf", "broken.zip"]);
    expect(isKept).toBe(true);
    expect([...kept.keys()]).toEqual(["kremlin", "computer"]);
    expect(swap).toHaveBeenCalledWith("kremlin", fontNamed("Kremlin"));
    expect([...fonts.inUse()]).toEqual(["kremlin", "computer"]);
    expect(heard).toHaveBeenCalled();
  });

  it("brings them back at the next start", async () => {
    const { fonts, swap } = setup(new Map([["kremlin", fontNamed("Kremlin")]]));
    await fonts.restore();
    expect(swap).toHaveBeenCalledWith("kremlin", fontNamed("Kremlin"));
    expect(fonts.inUse().has("kremlin")).toBe(true);
  });

  it("puts the open font back when one is removed", async () => {
    const { fonts, kept, swap } = setup(new Map([["kremlin", fontNamed("Kremlin")]]));
    await fonts.restore();
    await fonts.remove("kremlin");
    expect(swap).toHaveBeenLastCalledWith("kremlin", null);
    expect(kept.size).toBe(0);
    expect(fonts.inUse().size).toBe(0);
  });

  it("uses a font that the browser will not keep, and says so", async () => {
    const { fonts } = setup(undefined, { write: () => Promise.reject(new Error("full")) });
    const { added, isKept } = await fonts.add([new File([fontNamed("Kremlin")], "k.ttf")]);
    expect(added).toHaveLength(1);
    expect(isKept).toBe(false);
    expect(fonts.inUse().has("kremlin")).toBe(true);
  });

  it("uses the extras folder for what the browser does not have", async () => {
    const { fonts, swap } = setup(new Map([["kremlin", fontNamed("Kremlin")]]), {}, ["computer", "kremlin"]);
    await fonts.restore();
    expect(swap.mock.calls).toEqual([
      ["computer", fontNamed("From the folder")],
      ["kremlin", fontNamed("Kremlin")],
    ]);
    expect([...fonts.fromExtras()]).toEqual(["computer"]);
    await fonts.remove("kremlin");
    expect(swap).toHaveBeenLastCalledWith("kremlin", fontNamed("From the folder"));
    expect([...fonts.fromExtras()]).toEqual(["computer", "kremlin"]);
  });

  it("uses the extras folder where the browser keeps nothing", async () => {
    const { fonts } = setup(undefined, { readAll: () => Promise.reject(new Error("private")) }, ["computer"]);
    await fonts.restore();
    expect([...fonts.inUse()]).toEqual(["computer"]);
  });

  it("does not take a file that the browser cannot draw with", async () => {
    const { fonts, kept, swap } = setup();
    swap.mockRejectedValueOnce(new Error("not a font"));
    expect((await fonts.add([new File([fontNamed("Kremlin")], "k.ttf")])).unknown).toEqual(["k.ttf"]);
    expect(kept.size).toBe(0);
  });
});
