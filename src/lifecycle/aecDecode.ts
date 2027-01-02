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
 * Unpacks numbers packed by the lossless method of CCSDS 121.0-B, also called AEC and SZIP, in
 * the form weather services use: unsigned numbers of up to 24 bits, each told as the difference
 * from the one before.
 */

export type AecLayout = Readonly<{
  bitsPerSample: number;
  /** Numbers in a block: 8, 16, 32, or 64. */
  blockSize: number;
  /** Blocks from one number told in full to the next. */
  blocksPerInterval: number;
}>;

/** A run of empty blocks ends at the latest where a segment of this many does. */
const SEGMENT_BLOCKS = 64;
/** The count of empty blocks that stands for "all that are left". */
const REST_OF_SEGMENT = 5;

/** Throws when the bytes end too early or cannot be what they are said to be. */
export function decodeAec(bytes: Uint8Array, count: number, layout: AecLayout): Uint32Array {
  const { bitsPerSample, blockSize, blocksPerInterval } = layout;
  if (
    !(bitsPerSample >= 1 && bitsPerSample <= 24) ||
    ![8, 16, 32, 64].includes(blockSize) ||
    !(blocksPerInterval >= 1)
  ) {
    throw new Error("unsupported packing");
  }
  const idBits = bitsPerSample > 16 ? 5 : bitsPerSample > 8 ? 4 : 3;
  const inFullId = (1 << idBits) - 1;
  const max = 2 ** bitsPerSample - 1;
  const endBit = bytes.length * 8;
  const out = new Uint32Array(count);
  /** Differences of one block, folded so that none is negative. */
  const folded = new Uint32Array(blockSize);
  let bit = 0;

  /** The 32 bits from here on. Zeros follow the end. */
  const peek = (): number => {
    const at = bit >>> 3;
    const shift = bit & 7;
    const word =
      ((bytes[at]! << 24) | (bytes[at + 1]! << 16) | (bytes[at + 2]! << 8) | bytes[at + 3]!) >>> 0;
    return shift === 0 ? word : ((word << shift) | (bytes[at + 4]! >> (8 - shift))) >>> 0;
  };
  const take = (bits: number): number => {
    if (bits === 0) return 0;
    const value = peek() >>> (32 - bits);
    bit += bits;
    return value;
  };
  /** A number told as that many zeros before a one. */
  const takeZeros = (): number => {
    let zeros = 0;
    for (;;) {
      const lead = Math.clz32(peek());
      zeros += lead;
      if (lead < 32) {
        bit += lead + 1;
        return zeros;
      }
      bit += 32;
      if (bit > endBit) throw new Error("packed numbers end too early");
    }
  };

  let done = 0;
  let last = 0;
  let block = 0;
  let emptyBlocks = 0;
  while (done < count) {
    const startsInterval = block === 0;
    const first = startsInterval ? 1 : 0;
    if (emptyBlocks > 0) {
      emptyBlocks -= 1;
      folded.fill(0);
    } else {
      const id = take(idBits);
      if (id === inFullId) {
        for (let i = 0; i < blockSize; i++) folded[i] = take(bitsPerSample);
        if (startsInterval) last = folded[0]!;
      } else if (id === 0) {
        const isPairs = take(1) === 1;
        if (startsInterval) last = take(bitsPerSample);
        folded.fill(0);
        if (isPairs) {
          for (let i = first; i < blockSize; i++) {
            const code = takeZeros();
            const sum = Math.floor((Math.sqrt(8 * code + 1) - 1) / 2);
            const second = code - (sum * (sum + 1)) / 2;
            if ((i & 1) === 0) folded[i++] = sum - second;
            folded[i] = second;
          }
        } else {
          const told = takeZeros() + 1;
          emptyBlocks =
            told === REST_OF_SEGMENT
              ? Math.min(blocksPerInterval - block, SEGMENT_BLOCKS - (block % SEGMENT_BLOCKS))
              : told > REST_OF_SEGMENT
                ? told - 1
                : told;
          emptyBlocks -= 1;
        }
      } else {
        const low = id - 1;
        if (startsInterval) last = take(bitsPerSample);
        for (let i = first; i < blockSize; i++) folded[i] = takeZeros() * 2 ** low;
        if (low > 0) for (let i = first; i < blockSize; i++) folded[i] = folded[i]! + take(low);
      }
    }
    if (bit > endBit) throw new Error("packed numbers end too early");

    if (startsInterval) out[done++] = last;
    for (let i = first; i < blockSize && done < count; i++) {
      const code = folded[i]!;
      const room = last <= max - last ? last : max - last;
      const half = (code + 1) >>> 1;
      if (half <= room) last += (code & 1) === 1 ? -half : half;
      // So far from the near end, there is only one way it can have gone.
      else last = last <= max - last ? code : max - code;
      if (last < 0 || last > max) throw new Error("packed numbers make no sense");
      out[done++] = last;
    }
    block = (block + 1) % blocksPerInterval;
  }
  return out;
}
