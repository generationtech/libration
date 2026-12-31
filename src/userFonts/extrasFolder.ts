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

/**
 * The original fonts that whoever runs this copy has put in its `extras` folder. The server of a copy at home names
 * them in the page (`tools/extras/`); a public website has none, and then nothing is asked for.
 */

import type { UserFontId } from "./userFontSlots";

export const EXTRAS_META = "libration-extras";
export const EXTRAS_FONT_PATH = "/extras/fonts/";

export type ExtrasFolder = {
  /** Ids of the fonts in it. */
  ids(): readonly string[];
  read(id: UserFontId): Promise<Uint8Array<ArrayBuffer>>;
};

export const extrasFolder: ExtrasFolder = {
  ids: () =>
    document.querySelector<HTMLMetaElement>(`meta[name="${EXTRAS_META}"]`)?.content.split(" ").filter(Boolean) ?? [],
  async read(id) {
    const response = await fetch(EXTRAS_FONT_PATH + id);
    if (!response.ok) {
      throw new Error(`The extras folder answered ${response.status} for ${id}`);
    }
    return new Uint8Array(await response.arrayBuffer());
  },
};
