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

/** `./dev extras`: which original fonts are in the `extras` folder, and where to get the others. */

import { USER_FONT_SLOTS } from "../../src/userFonts/userFontSlots";
import { EXTRAS_FOLDER, extrasFonts } from "./extrasFonts";

const { fonts, unknown } = extrasFonts(EXTRAS_FOLDER);
console.log(`Original fonts in ${EXTRAS_FOLDER}/: ${fonts.size} of ${USER_FONT_SLOTS.length}\n`);
for (const { id, original, author, terms, source } of USER_FONT_SLOTS) {
  console.log(`${fonts.has(id) ? "in place" : "missing "}  ${original}, by ${author}\n          ${terms}`);
  if (!fonts.has(id) && source) {
    console.log(`          Get it: ${source.url}`);
  }
}
if (unknown.length > 0) {
  console.log(`\nNone of these fonts found in: ${unknown.join(", ")}`);
}
console.log(
  fonts.size < USER_FONT_SLOTS.length
    ? `\nPut the files, or the zip files they come in, into ${EXTRAS_FOLDER}/ and reload the page.`
    : "\nNothing is missing.",
);
console.log("A key for flights is entered in the app: Config → Extras.");
