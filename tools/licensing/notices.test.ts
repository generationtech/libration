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

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { REGISTER } from "../../src/licensing/register";
import { noticesText, packageFolderOf, packageNotice } from "./notices";

let made: string | undefined;

function packageWith(json: object, files: Record<string, string> = {}): string {
  made = mkdtempSync(join(tmpdir(), "notices-"));
  writeFileSync(join(made, "package.json"), JSON.stringify({ name: "thing", version: "1.0.0", ...json }));
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(join(made, name), text);
  }
  return made;
}

afterEach(() => {
  if (made !== undefined) {
    rmSync(made, { recursive: true });
    made = undefined;
  }
});

describe("the notices of the build", () => {
  it("finds the package that a module is from", () => {
    expect(packageFolderOf("/app/src/main.tsx")).toBeUndefined();
    expect(packageFolderOf("/app/node_modules/react/index.js")).toBe("/app/node_modules/react");
    expect(packageFolderOf("/app/node_modules/a/node_modules/@x/b/c.js?v=1")).toBe(
      "/app/node_modules/a/node_modules/@x/b",
    );
    expect(packageFolderOf("\0/app/node_modules/react/index.js?commonjs-module")).toBe("/app/node_modules/react");
    expect(packageFolderOf("\0vite/preload-helper.js")).toBe("node_modules/vite");
  });

  it("refuses a package that we may not pass on, or whose licence has no text", () => {
    expect(() => packageNotice(packageWith({ license: "CC-BY-NC-4.0" }, { LICENSE: "x" }))).toThrow(/not one we may/);
    rmSync(made ?? "", { recursive: true });
    expect(() => packageNotice(packageWith({}, { LICENSE: "x" }))).toThrow(/none given/);
    rmSync(made ?? "", { recursive: true });
    expect(() => packageNotice(packageWith({ license: "MIT" }))).toThrow(/text of its licence/);
  });

  it("takes along the notice that comes with a licence", () => {
    const folder = packageWith({ license: "Apache-2.0" }, { "LICENSE.md": "the terms\n", NOTICE: "the notice\n" });
    expect(packageNotice(folder).text).toBe("the terms\n\nthe notice");
  });

  it("names everything in the register and holds every text in full", () => {
    const text = noticesText([packageNotice("node_modules/react"), packageNotice("node_modules/astronomy-engine")]);
    for (const entry of REGISTER) {
      expect(text, entry.id).toContain(entry.credit);
    }
    expect(text).toContain("Copyright (c) Meta Platforms");
    expect(text).toContain("Don Cross");
    expect(text).toContain("with Reserved Font Name Wallpoet");
    expect(text).toContain("LICENSE TEXT: ODbL 1.0");
    expect(text).toContain("LICENSE TEXT: CC BY 4.0");
  });
});
