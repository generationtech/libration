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

/** Keeps the user's own fonts in this browser. They are not part of the settings, and go nowhere else. */

import type { UserFontId } from "./userFontSlots";

export type UserFontStore = {
  readAll(): Promise<ReadonlyMap<string, Uint8Array<ArrayBuffer>>>;
  write(id: UserFontId, font: Uint8Array<ArrayBuffer>): Promise<void>;
  remove(id: UserFontId): Promise<void>;
};

const DATABASE = "libration.userFonts";
const FONTS = "fonts";

export const browserUserFontStore: UserFontStore = {
  async readAll() {
    const [ids, fonts] = await inStore("readonly", (store) =>
      Promise.all([
        answerTo(store.getAllKeys()),
        answerTo(store.getAll() as IDBRequest<Uint8Array<ArrayBuffer>[]>),
      ]),
    );
    return new Map(ids.map((id, i) => [String(id), fonts[i]!]));
  },
  async write(id, font) {
    await inStore("readwrite", (store) => answerTo(store.put(font, id)));
  },
  async remove(id) {
    await inStore("readwrite", (store) => answerTo(store.delete(id)));
  },
};

async function inStore<T>(mode: IDBTransactionMode, use: (store: IDBObjectStore) => Promise<T>): Promise<T> {
  const opening = indexedDB.open(DATABASE, 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore(FONTS);
  const database = await answerTo(opening);
  try {
    const transaction = database.transaction(FONTS, mode);
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      // Also when the disk is full, which only shows at the end.
      transaction.onabort = () => reject(transaction.error);
    });
    const [answer] = await Promise.all([use(transaction.objectStore(FONTS)), done]);
    return answer;
  } finally {
    database.close();
  }
}

function answerTo<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
