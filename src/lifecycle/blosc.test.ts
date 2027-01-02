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
import { decodeBlosc } from "./blosc";
import PACKED from "./blosc.fixture.json";
import { crc32 } from "./crc32.testkit";

/*
 * The fixture was packed with c-blosc, the reference implementation, and the one of several blocks
 * put together from LZ4 streams and read back with it. The sum is the CRC-32 of the unpacked bytes.
 */

const bytesOf = (base64: string): Uint8Array =>
  Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

describe("decodeBlosc", () => {
  it.each(PACKED)("unpacks $name", ({ size, sum, packed }) => {
    const bytes = decodeBlosc(bytesOf(packed));
    expect(bytes).toHaveLength(size);
    expect(crc32(bytes)).toBe(sum);
  });

  it("refuses bytes that are cut short, damaged, or packed in another way", () => {
    const bytes = bytesOf(PACKED[0]!.packed);
    expect(() => decodeBlosc(bytes.subarray(0, 900))).toThrow("cut short");
    expect(() => decodeBlosc(new Uint8Array(40))).toThrow("not Blosc");
    const otherFormat = bytes.slice();
    otherFormat[2] = 129;
    expect(() => decodeBlosc(otherFormat)).toThrow("unsupported");
    const damaged = bytes.slice();
    damaged.fill(0, 60, 400);
    expect(() => decodeBlosc(damaged)).toThrow();
  });
});
