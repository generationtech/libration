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
import { orphanedBaselines, parsePam } from "./baselineStore";

describe("orphanedBaselines", () => {
  it("names baselines without a scenario", () => {
    expect(orphanedBaselines(["a", "b"], ["b.webp", "old.webp"])).toEqual(["old"]);
  });

  it("ignores files that are not baselines", () => {
    expect(orphanedBaselines(["a"], ["a.webp", "README.md"])).toEqual([]);
  });
});

describe("parsePam", () => {
  const header = "P7\nWIDTH 2\nHEIGHT 1\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n";
  const samples = Buffer.from([1, 2, 3, 255, 4, 5, 6, 255]);

  it("reads the size and samples", () => {
    const image = parsePam(Buffer.concat([Buffer.from(header), samples]));
    expect([image.width, image.height]).toEqual([2, 1]);
    expect([...image.data]).toEqual([...samples]);
  });

  it("rejects truncated samples and other sample layouts", () => {
    expect(() => parsePam(Buffer.concat([Buffer.from(header), samples.subarray(1)]))).toThrow("not an 8-bit RGBA");
    expect(() => parsePam(Buffer.concat([Buffer.from(header.replace("DEPTH 4", "DEPTH 3")), samples]))).toThrow("not an 8-bit RGBA");
  });
});
