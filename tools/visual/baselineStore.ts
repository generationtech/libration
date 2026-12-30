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
 * Bookkeeping for the committed visual baselines: where they live, how captures
 * are encoded and decoded, and which of them no longer belong to a scenario.
 *
 * Baselines are lossless WebP, about 30% smaller than the PNGs they come from.
 * Encoding and decoding use the ImageMagick in the development image.
 */

import { spawn } from "node:child_process";
import type { Rgba } from "./pngDiff";

export const BASELINE_DIR = "tools/visual/baselines";
export const BASELINE_EXTENSION = ".webp";

/** Ids of baseline files whose scenario is no longer registered. */
export function orphanedBaselines(scenarioIds: readonly string[], fileNames: readonly string[]): string[] {
  return fileNames
    .filter((name) => name.endsWith(BASELINE_EXTENSION))
    .map((name) => name.slice(0, -BASELINE_EXTENSION.length))
    .filter((id) => !scenarioIds.includes(id));
}

/** Runs outside this process, which also hosts the dev server the pages load from. */
function convert(args: string[], input: Uint8Array): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn("convert", args);
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => err.push(chunk));
    child.once("error", reject);
    child.stdin.once("error", reject);
    child.once("close", (status) => {
      if (status === 0) resolve(Buffer.concat(out));
      else reject(new Error(`convert ${args.join(" ")}: ${Buffer.concat(err).toString().trim()}`));
    });
    child.stdin.end(input);
  });
}

export async function encodeBaseline(png: Uint8Array): Promise<Buffer> {
  return convert(["png:-", "-define", "webp:lossless=true", "webp:-"], png);
}

/**
 * Decode a PNG or lossless WebP capture. A full-size image takes the JavaScript
 * decoder most of a second on the main thread; this takes about a tenth of that
 * and blocks nothing.
 */
export async function decodeCapture(bytes: Uint8Array): Promise<Rgba> {
  return parsePam(await convert(["-", "-alpha", "on", "-depth", "8", "pam:-"], bytes));
}

/** Parse the 8-bit RGBA form of the PAM format: a text header, then raw samples. */
export function parsePam(pam: Buffer): Rgba {
  const marker = "ENDHDR\n";
  const end = pam.indexOf(marker);
  const header = end < 0 ? "" : pam.toString("latin1", 0, end);
  const field = (name: string): number => Number(new RegExp(`^${name} (\\d+)$`, "m").exec(header)?.[1]);
  const width = field("WIDTH");
  const height = field("HEIGHT");
  const data = pam.subarray(end + marker.length);
  if (!header.startsWith("P7") || field("DEPTH") !== 4 || field("MAXVAL") !== 255 || data.length !== width * height * 4) {
    throw new Error(`not an 8-bit RGBA PAM image: ${JSON.stringify(header)}`);
  }
  return { width, height, data };
}
