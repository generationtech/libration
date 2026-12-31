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
 * Fonts that Libration can use but may not pass on. Each has an open font that stands in for it; a user who has the
 * original adds it in Config → Extras, and it takes that font's place on their computer.
 */

import { fontNames } from "./fontNames";

export type UserFontId = "computer" | "flip-clock" | "kremlin";

export type UserFontSlot = {
  /** Of the bundled font that stands in. */
  readonly id: UserFontId;
  /** What the original is called. */
  readonly original: string;
  readonly author: string;
  /** What its author allows, as far as we know. */
  readonly terms: string;
  /** Where the author offers it. */
  readonly source?: { readonly label: string; readonly url: string };
  /** Names the original goes by in its own file, in small letters without spaces. */
  readonly names: readonly string[];
};

export const USER_FONT_SLOTS: readonly UserFontSlot[] = [
  {
    id: "computer",
    original: "Computer",
    author: "Miles Inc., 1994",
    terms: "We found no place that offers it with a license. Add it only if you have a copy that you may use.",
    names: ["computer"],
  },
  {
    id: "flip-clock",
    original: "Flip Clock Black",
    author: "Jeff Bensch",
    terms: "Free for personal use. For any other use, buy a license from the author.",
    source: { label: "Flip Clock at DaFont", url: "https://www.dafont.com/flip-clock.font" },
    names: ["flipclockblack"],
  },
  {
    id: "kremlin",
    original: "Kremlin",
    author: "Vic Fieger",
    terms: "Free to use. The author does not allow selling it or passing on changed versions.",
    source: { label: "Kremlin at DaFont", url: "https://www.dafont.com/kremlin.font" },
    names: ["kremlin"],
  },
];

/** Which original a font file is, by the names in it. */
export function userFontSlotOf(font: Uint8Array): UserFontSlot | undefined {
  const names = fontNames(font).map((name) => name.toLowerCase().replace(/[\s-]/g, ""));
  return USER_FONT_SLOTS.find((slot) => slot.names.some((name) => names.includes(name)));
}
