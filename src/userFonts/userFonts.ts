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

/** The user's own fonts that are in use now: adds, removes, and brings them back at the next start. */

import { unzipSync } from "fflate";
import { swapFontFace } from "../renderer/canvas/bundledFontFaceLoader";
import { USER_FONT_SLOTS, userFontSlotOf, type UserFontId, type UserFontSlot } from "./userFontSlots";
import { browserUserFontStore, type UserFontStore } from "./userFontStore";

/** Far more than any font here needs; keeps a wrong file from filling the memory. */
export const MAX_FILE_BYTES = 10_000_000;

const FONT_FILE = /\.(?:ttf|otf)$/i;

export type AddedFonts = {
  readonly added: readonly UserFontSlot[];
  /** Files with none of the originals in them. */
  readonly unknown: readonly string[];
  /** True when the browser would not keep them, so that they are gone after a reload. */
  readonly isKept: boolean;
};

export type UserFonts = {
  /** Which originals are in use. The same set until that changes. */
  inUse(): ReadonlySet<string>;
  subscribe(listener: () => void): () => void;
  /** Puts the kept fonts to use. */
  restore(): Promise<void>;
  /** Font files, or the zip files they are downloaded in. */
  add(files: readonly File[]): Promise<AddedFonts>;
  remove(id: UserFontId): Promise<void>;
};

export function createUserFonts(
  store: UserFontStore = browserUserFontStore,
  swap: (id: UserFontId, font: Uint8Array<ArrayBuffer> | null) => Promise<void> = swapFontFace,
): UserFonts {
  let inUse: ReadonlySet<string> = new Set();
  const listeners = new Set<() => void>();
  const setInUse = (ids: Iterable<string>): void => {
    inUse = new Set(ids);
    listeners.forEach((listener) => listener());
  };

  return {
    inUse: () => inUse,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async restore() {
      const kept = await store.readAll();
      for (const { id } of USER_FONT_SLOTS) {
        const font = kept.get(id);
        if (font !== undefined) {
          await swap(id, font);
          setInUse([...inUse, id]);
        }
      }
    },
    async add(files) {
      const added = new Set<UserFontSlot>();
      const unknown: string[] = [];
      let isKept = true;
      for (const file of files) {
        let isKnown = false;
        for (const font of await fontsIn(file)) {
          const slot = userFontSlotOf(font);
          if (slot === undefined || !(await swap(slot.id, font).then(() => true, () => false))) {
            continue;
          }
          isKnown = true;
          added.add(slot);
          setInUse([...inUse, slot.id]);
          isKept = (await store.write(slot.id, font).then(() => true, () => false)) && isKept;
        }
        if (!isKnown) {
          unknown.push(file.name);
        }
      }
      return { added: [...added], unknown, isKept };
    },
    async remove(id) {
      await store.remove(id);
      await swap(id, null);
      setInUse([...inUse].filter((other) => other !== id));
    },
  };
}

async function fontsIn(file: File): Promise<readonly Uint8Array<ArrayBuffer>[]> {
  if (file.size > MAX_FILE_BYTES) {
    return [];
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!isZip) {
    return [bytes];
  }
  try {
    const files = unzipSync(bytes, {
      filter: ({ name, originalSize }) => FONT_FILE.test(name) && originalSize <= MAX_FILE_BYTES,
    });
    return Object.values(files).map((font) => new Uint8Array(font));
  } catch {
    return []; // A damaged zip file has no fonts in it.
  }
}

export const userFonts = createUserFonts();
