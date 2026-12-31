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

import { useSyncExternalStore, type ReactElement } from "react";
import { TOP_BAND_HOUR_MARKER_SELECTABLE_FONT_IDS } from "../../config/productFontConstants";
import { defaultFontAssetRegistry } from "../../typography/fontAssetRegistry";
import type { FontAssetRecord } from "../../typography/fontAssetTypes";
import { userFonts } from "../../userFonts/userFonts";
import { USER_FONT_SLOTS } from "../../userFonts/userFontSlots";

/** The name to show for a font: that of the user's own where one is in its place. */
export function useFontLabel(): (font: FontAssetRecord) => string {
  const inUse = useSyncExternalStore(userFonts.subscribe, userFonts.inUse);
  return (font) =>
    (inUse.has(font.id) ? USER_FONT_SLOTS.find(({ id }) => id === font.id)?.original : undefined) ??
    font.displayName;
}

/** One option for each font that can be chosen for a text. */
export function FontOptions(): ReactElement {
  const label = useFontLabel();
  return (
    <>
      {TOP_BAND_HOUR_MARKER_SELECTABLE_FONT_IDS.map((id) => {
        const font = defaultFontAssetRegistry.getById(id);
        return font ? (
          <option key={id} value={id}>
            {label(font)}
          </option>
        ) : null;
      })}
    </>
  );
}
