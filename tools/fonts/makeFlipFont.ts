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
 * Makes `LibrationFlip-Regular.otf`: each character cut out of a split-flap card. The letters come from Oswald, under
 * the SIL Open Font License, so this font is under it too.
 *
 * Run: `./dev run npx tsx tools/fonts/makeFlipFont.ts <Oswald[wght].ttf>`, then `./dev npm run fonts:prep`. Oswald is at
 * https://github.com/google/fonts/tree/main/ofl/oswald.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import opentype from "opentype.js";

type Point = readonly [x: number, y: number];

const UNITS_PER_EM = 1000;
const CARD = { bottom: -130, top: 870, minWidth: 500, sideMargin: 55, gapBetween: 18, radius: 62, split: 34 };
const CAP_HEIGHT = 760;
const CURVE_STEPS = 10;
const TEXT =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ!\"#$%&'()*+,-./:;<=>?@[]°·–—’…";

function outlines(path: opentype.Path): Point[][] {
  const contours: Point[][] = [];
  let contour: Point[] = [];
  for (const command of path.commands) {
    const [fromX, fromY] = contour.at(-1) ?? [0, 0];
    switch (command.type) {
      case "M":
        contour = [[command.x, command.y]];
        contours.push(contour);
        break;
      case "L":
        contour.push([command.x, command.y]);
        break;
      case "Q":
        for (let i = 1; i <= CURVE_STEPS; i++) {
          const t = i / CURVE_STEPS;
          const at = (from: number, control: number, to: number): number =>
            (1 - t) ** 2 * from + 2 * t * (1 - t) * control + t ** 2 * to;
          contour.push([at(fromX, command.x1, command.x), at(fromY, command.y1, command.y)]);
        }
        break;
      case "C":
        throw new Error("Expected an outline of quadratic curves");
      case "Z":
        break;
    }
  }
  return contours;
}

/** The part of a contour on one side of a horizontal line. */
function clip(contour: readonly Point[], line: number, side: "above" | "below"): Point[] {
  const isIn = ([, y]: Point): boolean => (side === "above" ? y >= line : y <= line);
  return contour.flatMap((to, i) => {
    const from = contour.at(i - 1)!;
    const crossing: Point[] =
      isIn(from) === isIn(to)
        ? []
        : [[from[0] + ((line - from[1]) / (to[1] - from[1])) * (to[0] - from[0]), line]];
    return isIn(to) ? [...crossing, to] : crossing;
  });
}

/** Counterclockwise, with the two outer corners rounded. */
function halfCard(left: number, right: number, inner: number, outer: number): Point[] {
  const inward = Math.sign(inner - outer);
  const corner = (x: number, towards: 1 | -1): Point[] =>
    Array.from({ length: CURVE_STEPS + 1 }, (_, i) => {
      const angle = (i / CURVE_STEPS) * (Math.PI / 2);
      return [
        x + towards * CARD.radius * (1 - Math.sin(angle)),
        outer + inward * CARD.radius * (1 - Math.cos(angle)),
      ] as const;
    });
  const points: Point[] = [
    [left, inner],
    ...corner(left, 1).reverse(),
    ...corner(right, -1),
    [right, inner],
  ];
  return area(points) > 0 ? points : points.reverse();
}

function area(points: readonly Point[]): number {
  return points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length]!;
    return sum + (x * nextY - nextX * y) / 2;
  }, 0);
}

function flipGlyph(source: opentype.Font, character: string): opentype.Glyph {
  const scale = CAP_HEIGHT / (source.tables.os2 as unknown as { sCapHeight: number }).sCapHeight;
  const contours = outlines(source.charToGlyph(character).path);
  const xs = contours.flat().map(([x]) => x * scale);
  const inkLeft = Math.min(...xs);
  const inkWidth = Math.max(...xs) - inkLeft;
  const width = Math.max(CARD.minWidth, inkWidth + 2 * CARD.sideMargin);
  const left = CARD.gapBetween / 2;
  const right = left + width;
  const shift = left + (width - inkWidth) / 2 - inkLeft;
  const middle = (CARD.top + CARD.bottom) / 2;
  const lift = middle - CAP_HEIGHT / 2;

  const path = new opentype.Path();
  const draw = (points: readonly Point[]): void => {
    points.forEach(([x, y], i) => {
      if (i === 0) path.moveTo(Math.round(x), Math.round(y));
      else path.lineTo(Math.round(x), Math.round(y));
    });
    path.close();
  };
  // Letters of TrueType fonts run clockwise, against the card, so they are holes in it.
  const letters = contours.map((contour) =>
    contour.map(([x, y]): Point => [x * scale + shift, y * scale + lift]),
  );
  for (const side of ["above", "below"] as const) {
    const inner = middle + (side === "above" ? 1 : -1) * (CARD.split / 2);
    const outer = side === "above" ? CARD.top : CARD.bottom;
    draw(halfCard(left, right, inner, outer));
    for (const letter of letters) {
      const cut = clip(clip(letter, inner, side), outer, side === "above" ? "below" : "above");
      if (cut.length > 2) draw(cut);
    }
  }
  return new opentype.Glyph({
    name: source.charToGlyph(character).name ?? `uni${character.codePointAt(0)!.toString(16)}`,
    unicode: character.codePointAt(0)!,
    advanceWidth: Math.round(right + left),
    path,
  });
}

const [sourcePath] = process.argv.slice(2);
if (!sourcePath) {
  throw new Error("Name the file of Oswald");
}
const bytes = readFileSync(sourcePath);
const oswald = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const glyphs = [...TEXT].map((character) => flipGlyph(oswald, character));
for (const glyph of glyphs) {
  if (/^[A-Z]$/.test(glyph.name ?? "")) {
    glyph.unicodes = [glyph.unicode!, glyph.unicode! + 32];
  }
}
const font = new opentype.Font({
  familyName: "Libration Flip",
  styleName: "Regular",
  unitsPerEm: UNITS_PER_EM,
  ascender: 950,
  descender: -210,
  copyright:
    "Copyright 2016 The Oswald Project Authors (https://github.com/googlefonts/OswaldFont). Copyright 2026 Ken McDonald.",
  license:
    "This Font Software is licensed under the SIL Open Font License, Version 1.1. This license is available with a FAQ at: https://openfontlicense.org",
  licenseURL: "https://openfontlicense.org",
  createdTimestamp: 0,
  glyphs: [
    new opentype.Glyph({ name: ".notdef", advanceWidth: CARD.minWidth, path: new opentype.Path() }),
    new opentype.Glyph({ name: "space", unicode: 32, advanceWidth: 260, path: new opentype.Path() }),
    ...glyphs,
  ],
} as opentype.FontConstructorOptions);
writeFileSync(
  join(resolve(import.meta.dirname, "../.."), "src/assets/fonts/source/LibrationFlip-Regular.otf"),
  new Uint8Array(font.toArrayBuffer()),
);
