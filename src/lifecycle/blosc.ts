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
 * Unpacks a block of numbers packed by Blosc, in the one form ERA5 has at Google: LZ4, with the
 * bytes of the numbers sorted by their place in the number. Anything else is refused.
 */

const HEADER_BYTES = 16;
const SORTED_FLAG = 1;
const AS_IS_FLAG = 2;
/** Set when a block is one stream, and not one for each byte of a number. */
const ONE_STREAM_FLAG = 16;
const KNOWN_FLAGS = SORTED_FLAG | AS_IS_FLAG | ONE_STREAM_FLAG;
const LZ4_FORMAT = 1;
const LEAST_COPY = 4;

/** What the start of a file says of the rest: enough to read and unpack only some of it. */
export type BloscHead = Readonly<{
  flags: number;
  numberBytes: number;
  /** Of all that is packed, before and after packing. */
  size: number;
  packedSize: number;
  blockSize: number;
  /** Where in the file each block begins; none when it is not packed at all. */
  blockStarts: readonly number[];
}>;

/** Throws when the bytes are not so packed, or end before the last block start. */
export function readBloscHead(bytes: Uint8Array): BloscHead {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < HEADER_BYTES || view.getUint8(0) !== 2) throw new Error("not Blosc");
  const flags = view.getUint8(2);
  const numberBytes = view.getUint8(3);
  const size = view.getUint32(4, true);
  const blockSize = view.getUint32(8, true);
  const packedSize = view.getUint32(12, true);
  if ((flags & 31 & ~KNOWN_FLAGS) !== 0 || flags >> 5 !== LZ4_FORMAT || numberBytes === 0) {
    throw new Error("unsupported Blosc packing");
  }
  const blocks = (flags & AS_IS_FLAG) !== 0 || size === 0 ? 0 : Math.ceil(size / blockSize);
  if (!(HEADER_BYTES + blocks * 4 <= bytes.length)) throw new Error("Blosc data cut short");
  const blockStarts = Array.from({ length: blocks }, (_, i) =>
    view.getUint32(HEADER_BYTES + i * 4, true),
  );
  return { flags, numberBytes, size, packedSize, blockSize, blockStarts };
}

/** The part of the file that holds the unpacked bytes from one place up to another. */
export function packedPartOf(
  { packedSize, blockSize, blockStarts }: BloscHead,
  from: number,
  to: number,
): Readonly<{ offset: number; length: number }> {
  if (blockStarts.length === 0) return { offset: HEADER_BYTES + from, length: to - from };
  const starts = blockStarts.slice(Math.floor(from / blockSize), Math.ceil(to / blockSize));
  const offset = Math.min(...starts);
  const last = Math.max(...starts);
  // Blocks may be filed in any order.
  const end = Math.min(packedSize, ...blockStarts.filter((start) => start > last));
  return { offset, length: end - offset };
}

/** Throws when the bytes are not so packed, or end too early. */
export function decodeBlosc(bytes: Uint8Array): Uint8Array {
  const head = readBloscHead(bytes);
  if (head.packedSize !== bytes.length) throw new Error("Blosc data cut short");
  return decodeBloscPart(head, bytes, 0, 0, head.size);
}

/** Unpacks the bytes from one place up to another out of a piece of the file that begins at `offset`. */
export function decodeBloscPart(
  { flags, numberBytes, size, blockSize, blockStarts }: BloscHead,
  packed: Uint8Array,
  offset: number,
  from: number,
  to: number,
): Uint8Array {
  const view = new DataView(packed.buffer, packed.byteOffset, packed.byteLength);
  if (blockStarts.length === 0) {
    const start = HEADER_BYTES + from - offset;
    if (start + to - from > packed.length) throw new Error("Blosc data cut short");
    return packed.slice(start, start + to - from);
  }
  const firstBlock = Math.floor(from / blockSize);
  const lastBlock = Math.ceil(to / blockSize);
  const startsAt = firstBlock * blockSize;
  const out = new Uint8Array(Math.min(size, lastBlock * blockSize) - startsAt);
  const sorted = new Uint8Array(Math.min(blockSize, size));
  for (let block = firstBlock; block < lastBlock; block++) {
    const length = Math.min(blockSize, size - block * blockSize);
    // A last block that is not full is always one stream.
    const isOneStream = (flags & ONE_STREAM_FLAG) !== 0 || length < blockSize;
    const streams = isOneStream ? 1 : numberBytes;
    const streamLength = length / streams;
    let at = blockStarts[block]! - offset;
    for (let stream = 0; stream < streams; stream++) {
      if (at < 0 || at + 4 > packed.length) throw new Error("Blosc data cut short");
      const packedLength = view.getUint32(at, true);
      at += 4;
      if (at + packedLength > packed.length) throw new Error("Blosc data cut short");
      const streamBytes = packed.subarray(at, at + packedLength);
      const target = sorted.subarray(stream * streamLength, (stream + 1) * streamLength);
      // A stream that would not get smaller is kept as it was.
      if (packedLength === streamLength) target.set(streamBytes);
      else decodeLz4(streamBytes, target);
      at += packedLength;
    }
    const unpacked = sorted.subarray(0, length);
    const target = out.subarray(block * blockSize - startsAt).subarray(0, length);
    if ((flags & SORTED_FLAG) !== 0) unsort(unpacked, target, numberBytes);
    else target.set(unpacked);
  }
  return out.subarray(from - startsAt, to - startsAt);
}

/** Puts first bytes, second bytes, and so on back together into numbers. */
function unsort(sorted: Uint8Array, out: Uint8Array, numberBytes: number): void {
  const count = Math.floor(sorted.length / numberBytes);
  for (let byte = 0; byte < numberBytes; byte++) {
    const start = byte * count;
    for (let i = 0; i < count; i++) out[i * numberBytes + byte] = sorted[start + i]!;
  }
  out.set(sorted.subarray(count * numberBytes), count * numberBytes);
}

/** One LZ4 block: bytes to take as they are, then a stretch to repeat from what is there already. */
function decodeLz4(packed: Uint8Array, out: Uint8Array): void {
  let at = 0;
  let to = 0;
  const fail = (): never => {
    throw new Error("damaged LZ4 data");
  };
  /** A length of 15 goes on in the next bytes, as long as they are 255. */
  const lengthFrom = (start: number): number => {
    let length = start;
    if (start < 15) return length;
    for (;;) {
      if (at >= packed.length) return fail();
      const more = packed[at++]!;
      length += more;
      if (more < 255) return length;
    }
  };
  while (at < packed.length) {
    const token = packed[at++]!;
    const asIs = lengthFrom(token >> 4);
    if (at + asIs > packed.length || to + asIs > out.length) fail();
    for (let i = 0; i < asIs; i++) out[to++] = packed[at++]!;
    // The last bytes are followed by no repeat.
    if (at === packed.length) break;
    if (at + 2 > packed.length) fail();
    const back = packed[at]! | (packed[at + 1]! << 8);
    at += 2;
    const repeated = LEAST_COPY + lengthFrom(token & 15);
    if (back === 0 || back > to || to + repeated > out.length) fail();
    // Byte by byte, as a stretch may repeat itself.
    for (let i = 0; i < repeated; i++, to++) out[to] = out[to - back]!;
  }
  if (to !== out.length) fail();
}
