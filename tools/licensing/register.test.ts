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

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LICENCES, OWN_FILES, REGISTER } from "../../src/licensing/register";
import { LIVE_DATA_ORIGINS } from "../server/securityHeaders";

const FOLDERS = ["public", "src/assets", "assets-source", "src-tauri/icons"];
const MEDIA = /\.(?:bin|bmp|gif|glb|icns|ico|jpe?g|mp3|mp4|ogg|otf|png|svg|tiff?|ttf|wav|webp|woff2?)$/i;

const listed = [...REGISTER.flatMap((entry) => entry.files ?? []), ...OWN_FILES];
const covers = (name: string, file: string) => (name.endsWith("/") ? file.startsWith(name) : file === name);
const LICENCE_FILES = REGISTER.flatMap((entry) => entry.licenceFile ?? []);

function filesUnder(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .map((name) => join(folder, name))
    .filter((path) => statSync(path).isFile());
}

describe("the register of what others made", () => {
  it("covers every file in the folders for assets", () => {
    const uncovered = FOLDERS.flatMap(filesUnder).filter(
      (file) => !LICENCE_FILES.includes(file) && !listed.some((name) => covers(name, file)),
    );
    expect(uncovered).toEqual([]);
  });

  it("covers every media file in the code, wherever it is", () => {
    const stray = filesUnder("src").filter(
      (file) => MEDIA.test(file) && !listed.some((name) => covers(name, file)),
    );
    expect(stray).toEqual([]);
  });

  it("lists nothing that is gone", () => {
    const files = [...FOLDERS, "src/dev", "src/lifecycle"].flatMap(filesUnder);
    expect(listed.filter((name) => !files.some((file) => covers(name, file)))).toEqual([]);
  });

  it("covers every place that the app or the relay asks for data", () => {
    const relayOrigins = readdirSync("tools/relay")
      .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
      .flatMap((name) => readFileSync(`tools/relay/${name}`, "utf8").match(/(?<=")https:\/\/[a-z0-9.-]+/g) ?? []);
    const known = REGISTER.flatMap((entry) => entry.origins ?? []);
    expect([...LIVE_DATA_ORIGINS, ...relayOrigins].filter((origin) => !known.includes(origin))).toEqual([]);
    expect(relayOrigins.length).toBeGreaterThan(0);
  });

  it("holds only fonts under an open licence, each with its own text", () => {
    for (const entry of REGISTER.filter((e) => e.group === "fonts")) {
      expect(["OFL-1.1", "CC0-1.0"], entry.id).toContain(entry.licence);
      if (entry.licence === "OFL-1.1") {
        expect(readFileSync(entry.licenceFile ?? "", "utf8"), entry.id).toMatch(
          /Copyright[\s\S]*SIL OPEN FONT LICENSE Version 1\.1/i,
        );
      }
    }
  });

  it("says who, on what terms, and from where; and what was changed where the licence asks for it", () => {
    expect(new Set(REGISTER.map((entry) => entry.id)).size).toBe(REGISTER.length);
    for (const entry of REGISTER) {
      expect(entry.credit, entry.id).not.toBe("");
      expect(entry.source, entry.id).toMatch(/^https:\/\//);
      expect(LICENCES[entry.licence], entry.id).toBeDefined();
      if (entry.files !== undefined && ["CC-BY-4.0", "ODbL-1.0", "ODC-By-1.0"].includes(entry.licence)) {
        expect(entry.changes, entry.id).toBeDefined();
      }
      if (entry.licenceFile !== undefined) {
        expect(existsSync(entry.licenceFile), entry.id).toBe(true);
      }
    }
  });

  it("holds no font that says of itself that it is not free to pass on", () => {
    const forbidding = filesUnder("src/assets/fonts")
      .filter((file) => MEDIA.test(file))
      .filter((file) => /personal use|shareware|demo version/i.test(readFileSync(file, "latin1").replace(/\0/g, "")));
    expect(forbidding).toEqual([]);
  });
});
