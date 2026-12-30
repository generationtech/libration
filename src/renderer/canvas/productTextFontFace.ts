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
 * The typeface the product is set in when no other font is chosen (ADR 0041): Jost, bundled with the application so the
 * instrument looks the same on every machine. It is not in the selectable font manifest; it is what “default” means.
 */

import jostUrl from "../../assets/fonts/product/Jost-Variable.ttf?url";

export const PRODUCT_TEXT_FONT_FAMILY = "Libration Jost";

/** Falls back to the host's sans-serif when the bundled face has not loaded. */
export const PRODUCT_TEXT_FONT_FAMILY_STACK = `"${PRODUCT_TEXT_FONT_FAMILY}", sans-serif`;

/**
 * Descriptors for the variable face. Tabular figures are set on the face because a Canvas font string cannot ask for
 * them, and without them a running clock changes width every second.
 */
export const PRODUCT_TEXT_FONT_FACE_DESCRIPTORS: FontFaceDescriptors = {
  weight: "100 900",
  featureSettings: '"tnum"',
};

export function createProductTextFontFace(): FontFace {
  return new FontFace(
    PRODUCT_TEXT_FONT_FAMILY,
    `url(${JSON.stringify(jostUrl)})`,
    PRODUCT_TEXT_FONT_FACE_DESCRIPTORS,
  );
}
