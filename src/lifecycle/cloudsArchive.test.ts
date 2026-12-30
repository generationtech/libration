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

import { describe, expect, it } from "vitest";

import { cloudsShouldPaint } from "./cloudProvenance";
import { cloudsArchiveSource } from "./cloudsArchive";
import type { CloudsArchiveRequest, LoadCloudsArchiveImage } from "./cloudsArchiveImages";
import type { ArchiveSlot } from "./productTimeArchive";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW = Date.UTC(2026, 5, 15, 12);
const THEN = Date.UTC(2024, 5, 1, 16, 5);

const slots = (utcMs: number, speed: number): ArchiveSlot[] => {
  const plan = cloudsArchiveSource().plan({ utcMs, speed }, NOW);
  if ("none" in plan) throw new Error(plan.none);
  return [...plan.slots];
};
const minutes = (utcMs: number, speed: number) =>
  slots(utcMs, speed).map(({ fromMs, toMs }) => (toMs - fromMs) / MINUTE);

describe("the clouds at other times", () => {
  it("asks for a quick image and then a detailed one while time stands still", () => {
    expect(minutes(THEN, 0)).toEqual([30, 10]);
    expect(minutes(THEN, 1)).toEqual([30, 10]);
  });

  it("keeps each image longer the faster time runs, either way, and fetches the next", () => {
    expect(minutes(THEN, 60)).toEqual([30, 30]);
    expect(minutes(THEN, -600)).toEqual([180, 180]);
    expect(minutes(THEN, 3_600)).toEqual([360, 360]);
  });

  it("asks for no image that starts after now", () => {
    expect(minutes(NOW, 3_600)).toEqual([360]);
  });

  it("knows the times it cannot serve", () => {
    const none = (utcMs: number, speed = 1) =>
      cloudsArchiveSource().plan({ utcMs, speed }, NOW);
    expect(none(Date.UTC(2021, 5, 6, 14))).toEqual({ none: "before" });
    expect(none(NOW + MINUTE)).toEqual({ none: "future" });
    expect(none(THEN, 21_600)).toEqual({ none: "fast" });
  });

  it("asks for the middle of the slot, half the size when quick, and never past now", async () => {
    const requests: CloudsArchiveRequest[] = [];
    const loadImage: LoadCloudsArchiveImage = async (request) => {
      requests.push(request);
      return null;
    };
    const source = cloudsArchiveSource({ nowMs: () => NOW, loadImage });
    const { signal } = new AbortController();
    const [quick, detailed] = slots(THEN, 0);
    expect(await source.load(quick!, signal)).toBeNull();
    await source.load(detailed!, signal);
    await source.load({ key: "now", fromMs: NOW - HOUR, toMs: NOW + 5 * HOUR }, signal);
    expect(requests.map(({ atMs, size }) => [atMs, size.width])).toEqual([
      [Date.UTC(2024, 5, 1, 16, 15), 1024],
      [Date.UTC(2024, 5, 1, 16, 5), 2048],
      [NOW, 1024],
    ]);
  });

  it("gives an image the map may paint, and lets its address go when it is dropped", async () => {
    const revoked: string[] = [];
    const source = cloudsArchiveSource({
      nowMs: () => NOW,
      loadImage: async () => ({
        payloadBytes: new Uint8Array(3),
        record: {
          meta: { versionId: "v", validTimeMs: THEN, acquiredAtMs: NOW },
          body: { kind: "equirectRaster", contentType: "image/png" },
        } as never,
      }),
      createObjectURL: () => "blob:one",
      revokeObjectURL: (url) => revoked.push(url),
    });
    const view = await source.load(slots(THEN, 1)[0]!, new AbortController().signal);
    expect(view).toMatchObject({ src: "blob:one", validTimeMs: THEN, origin: "archive" });
    expect(cloudsShouldPaint(view as never)).toBe(true);
    source.discard?.(view!);
    expect(revoked).toEqual(["blob:one"]);
  });
});
