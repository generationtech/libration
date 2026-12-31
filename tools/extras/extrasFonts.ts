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

/** Reads the `extras` folder: the original fonts of whoever runs this copy. */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fontsInFile, MAX_FILE_BYTES } from "../../src/userFonts/fontFiles";
import { userFontSlotOf, type UserFontId } from "../../src/userFonts/userFontSlots";

export const EXTRAS_FOLDER = "extras";

export type ExtrasFonts = {
  readonly fonts: ReadonlyMap<UserFontId, Uint8Array<ArrayBuffer>>;
  /** Files with none of the originals in them. */
  readonly unknown: readonly string[];
};

/** Read anew each time, so that a file counts as soon as it is there. */
export function extrasFonts(folder: string): ExtrasFonts {
  const fonts = new Map<UserFontId, Uint8Array<ArrayBuffer>>();
  const unknown: string[] = [];
  for (const name of filesIn(folder)) {
    const path = join(folder, name);
    const found = statSync(path).size <= MAX_FILE_BYTES ? fontsInFile(new Uint8Array(readFileSync(path))) : [];
    const known = found.flatMap((font) => {
      const id = userFontSlotOf(font)?.id;
      return id === undefined ? [] : [[id, font] as const];
    });
    known.forEach(([id, font]) => fonts.set(id, font));
    if (known.length === 0) {
      unknown.push(name);
    }
  }
  return { fonts, unknown };
}

function filesIn(folder: string): readonly string[] {
  try {
    return readdirSync(folder, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name !== "README.md" && !entry.name.startsWith("."))
      .map(({ name }) => name)
      .sort();
  } catch {
    return []; // No folder, no extras.
  }
}
