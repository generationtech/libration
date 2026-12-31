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

import { swapFontFace } from "../renderer/canvas/bundledFontFaceLoader";
import { USER_FONT_SLOTS, userFontSlotOf, type UserFontId, type UserFontSlot } from "./userFontSlots";
import { extrasFolder, type ExtrasFolder } from "./extrasFolder";
import { fontsInFile, MAX_FILE_BYTES } from "./fontFiles";
import { browserUserFontStore, type UserFontStore } from "./userFontStore";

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
  /** Which of them come from the `extras` folder of this copy, and not from this browser. */
  fromExtras(): ReadonlySet<string>;
  subscribe(listener: () => void): () => void;
  /** Puts to use what this browser keeps, and else what is in the `extras` folder. */
  restore(): Promise<void>;
  /** Font files, or the zip files they are downloaded in. */
  add(files: readonly File[]): Promise<AddedFonts>;
  /** Takes it out of this browser. One in the `extras` folder then takes its place, if there is one. */
  remove(id: UserFontId): Promise<void>;
};

export function createUserFonts(
  store: UserFontStore = browserUserFontStore,
  swap: (id: UserFontId, font: Uint8Array<ArrayBuffer> | null) => Promise<void> = swapFontFace,
  extras: ExtrasFolder = extrasFolder,
): UserFonts {
  let inUse: ReadonlySet<string> = new Set();
  const listeners = new Set<() => void>();
  let fromExtras: ReadonlySet<string> = new Set();
  const setUse = (id: UserFontId, from: "browser" | "extras" | null): void => {
    const without = (ids: ReadonlySet<string>): string[] => [...ids].filter((other) => other !== id);
    inUse = new Set([...without(inUse), ...(from === null ? [] : [id])]);
    fromExtras = new Set([...without(fromExtras), ...(from === "extras" ? [id] : [])]);
    listeners.forEach((listener) => listener());
  };
  const useExtra = async (id: UserFontId): Promise<boolean> => {
    if (!extras.ids().includes(id)) {
      return false;
    }
    try {
      await swap(id, await extras.read(id));
    } catch {
      return false; // The open font stands in.
    }
    setUse(id, "extras");
    return true;
  };

  return {
    inUse: () => inUse,
    fromExtras: () => fromExtras,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async restore() {
      // A browser that keeps nothing, as in a private window, can still use the folder.
      const kept = await store.readAll().catch(() => new Map<string, Uint8Array<ArrayBuffer>>());
      for (const { id } of USER_FONT_SLOTS) {
        const font = kept.get(id);
        if (font !== undefined && (await swap(id, font).then(() => true, () => false))) {
          setUse(id, "browser");
        } else {
          await useExtra(id);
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
          setUse(slot.id, "browser");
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
      if (!(await useExtra(id))) {
        await swap(id, null);
        setUse(id, null);
      }
    },
  };
}

async function fontsIn(file: File): Promise<readonly Uint8Array<ArrayBuffer>[]> {
  return file.size > MAX_FILE_BYTES ? [] : fontsInFile(new Uint8Array(await file.arrayBuffer()));
}

export const userFonts = createUserFonts();
