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

import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { extrasFonts } from "./extrasFonts";
import { withExtras } from "./extrasPlugin";

/** A file with nothing of a font but its name. */
function fontNamed(name: string): Uint8Array {
  const text = Buffer.from(name, "utf16le").swap16();
  const head = Buffer.alloc(46);
  head.writeUInt32BE(0x00010000, 0);
  head.writeUInt16BE(1, 4);
  head.write("name", 12, "latin1");
  head.writeUInt32BE(28, 20);
  head.writeUInt16BE(1, 30);
  head.writeUInt16BE(18, 32);
  head.writeUInt16BE(3, 34);
  head.writeUInt16BE(1, 40);
  head.writeUInt16BE(text.length, 42);
  return Buffer.concat([head, text]);
}

describe("the extras folder", () => {
  let folder: string;
  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "extras-"));
  });
  afterEach(() => rm(folder, { recursive: true }));

  it("knows the originals by their names inside, and names them in the page", async () => {
    await writeFile(join(folder, "README.md"), "about");
    await writeFile(join(folder, "x.ttf"), fontNamed("Kremlin"));
    await writeFile(join(folder, "notes.txt"), "no font");
    const { fonts, unknown } = extrasFonts(folder);
    expect([...fonts.keys()]).toEqual(["kremlin"]);
    expect(unknown).toEqual(["notes.txt"]);
    expect(withExtras("<head></head>", folder)).toContain('<meta name="libration-extras" content="kremlin" />');
  });

  it("leaves the page as it is when there are none", () => {
    expect(withExtras("<head></head>", folder)).toBe("<head></head>");
    expect(withExtras("<head></head>", join(folder, "missing"))).toBe("<head></head>");
  });

  it("stays out of the image for the public, and out of the public server", async () => {
    expect(await readFile(".dockerignore", "utf8")).not.toMatch(/^!\/?extras/m);
    expect(await readFile("deploy/Containerfile", "utf8")).not.toMatch(/extras/);
    expect(await readFile("tools/server/main.ts", "utf8")).not.toMatch(/extras/);
  });

  it("stays out of the repository", async () => {
    expect((await readFile(".gitignore", "utf8")).split("\n")).toContain("/extras/*");
  });
});
