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
import { decodeAec } from "./aecDecode";
import PACKED from "./aecDecode.fixture.json";

/*
 * The fixture was packed with libaec, the reference implementation. Each has runs of equal numbers,
 * small steps, noise, and numbers told in full, so that every kind of block occurs. The sum is the
 * CRC-32 of the numbers as 32-bit words, low byte first.
 */

function crc32(numbers: Uint32Array): number {
  let crc = 0xffffffff;
  for (const byte of new Uint8Array(numbers.buffer)) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

const bytesOf = (base64: string): Uint8Array =>
  Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

describe("decodeAec", () => {
  it.each(PACKED)("unpacks $name", ({ layout, count, sum, packed }) => {
    const numbers = decodeAec(bytesOf(packed), count, layout);
    expect(numbers).toHaveLength(count);
    expect(crc32(numbers)).toBe(sum);
  });

  it("refuses bytes that end too early", () => {
    const { layout, count, packed } = PACKED[0]!;
    const bytes = bytesOf(packed);
    expect(() => decodeAec(bytes.subarray(0, bytes.length >> 1), count, layout)).toThrow();
  });

  it("refuses a layout that it does not know", () => {
    const layout = { bitsPerSample: 32, blockSize: 32, blocksPerInterval: 128 };
    expect(() => decodeAec(new Uint8Array(8), 1, layout)).toThrow("unsupported packing");
  });
});
