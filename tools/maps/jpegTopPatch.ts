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
 * Fills a damaged strip along the left and right edges of the first rows of a baseline JPEG
 * without recompressing the rest of it. Only the blocks that contain filled pixels get new
 * coefficients; every other block keeps the ones it had, and the compressed data after the
 * patched rows is copied byte for byte.
 *
 * Supports what the bundled maps use: baseline, 8-bit, three components without subsampling,
 * one scan, no restart markers.
 */

const BLOCK = 8;

/** Pixels averaged on each side of a gap to find the colors it is filled between. */
const ANCHOR_PX = 16;

/** How many pixels to replace at each end of a row. */
export type EdgeGap = { left: number; right: number };

export type TopPatch = {
  jpeg: Buffer;
  /** Largest change made to any pixel component, 0–255. Near zero when there was no damage. */
  largestChange: number;
};

type HuffmanTable = {
  /** Symbol by `length << 16 | code`. */
  symbols: Map<number, number>;
  codes: Map<number, { code: number; length: number }>;
};

type Component = { quant: Uint16Array; dc: HuffmanTable; ac: HuffmanTable };

type ParsedJpeg = {
  width: number;
  height: number;
  components: Component[];
  scanStart: number;
  scanEnd: number;
};

/** Natural (row-major) position of each zigzag index. */
const ZIGZAG = (() => {
  const order: number[] = [];
  for (let sum = 0; sum < 2 * BLOCK - 1; sum += 1) {
    const diagonal: number[] = [];
    for (let row = 0; row < BLOCK; row += 1) {
      const col = sum - row;
      if (col >= 0 && col < BLOCK) diagonal.push(row * BLOCK + col);
    }
    order.push(...(sum % 2 === 0 ? diagonal.reverse() : diagonal));
  }
  return order;
})();

/** `COSINE[u * 8 + x]`, the orthonormal DCT-II basis. */
const COSINE = Float64Array.from({ length: BLOCK * BLOCK }, (_, i) => {
  const u = Math.floor(i / BLOCK);
  const x = i % BLOCK;
  return (u === 0 ? Math.SQRT1_2 : 1) * 0.5 * Math.cos(((2 * x + 1) * u * Math.PI) / 16);
});

function buildHuffmanTable(counts: Buffer, values: Buffer): HuffmanTable {
  const table: HuffmanTable = { symbols: new Map(), codes: new Map() };
  let code = 0;
  let next = 0;
  for (let length = 1; length <= 16; length += 1) {
    for (let i = 0; i < counts[length - 1]!; i += 1) {
      const symbol = values[next++]!;
      table.symbols.set((length << 16) | code, symbol);
      table.codes.set(symbol, { code, length });
      code += 1;
    }
    code <<= 1;
  }
  return table;
}

function parseJpeg(jpeg: Buffer): ParsedJpeg {
  const quants = new Map<number, Uint16Array>();
  const huffman = new Map<number, HuffmanTable>();
  let frame: { width: number; height: number; quantIds: Map<number, number> } | null = null;
  let at = 2;
  for (;;) {
    const marker = jpeg[at + 1]!;
    const body = jpeg.subarray(at + 4, at + 2 + jpeg.readUInt16BE(at + 2));
    at += 4 + body.length;
    if (marker === 0xdb) {
      for (let p = 0; p < body.length; p += 65) {
        if (body[p]! >> 4 !== 0) throw new Error("16-bit quantization tables are not supported");
        quants.set(body[p]! & 15, Uint16Array.from(body.subarray(p + 1, p + 65)));
      }
    } else if (marker === 0xc4) {
      for (let p = 0; p < body.length; ) {
        const counts = body.subarray(p + 1, p + 17);
        const total = counts.reduce((sum, n) => sum + n, 0);
        huffman.set(body[p]!, buildHuffmanTable(counts, body.subarray(p + 17, p + 17 + total)));
        p += 17 + total;
      }
    } else if (marker === 0xc0) {
      const quantIds = new Map<number, number>();
      for (let i = 0; i < body[5]!; i += 1) {
        if (body[7 + i * 3] !== 0x11) throw new Error("chroma subsampling is not supported");
        quantIds.set(body[6 + i * 3]!, body[8 + i * 3]!);
      }
      frame = { height: body.readUInt16BE(1), width: body.readUInt16BE(3), quantIds };
    } else if (marker > 0xc0 && marker < 0xd0 && marker !== 0xc8 && marker !== 0xcc) {
      throw new Error("only baseline JPEG is supported");
    } else if (marker === 0xdd && body.readUInt16BE(0) !== 0) {
      throw new Error("restart markers are not supported");
    } else if (marker === 0xda) {
      if (!frame || body[0] !== frame.quantIds.size) {
        throw new Error("only a single interleaved scan is supported");
      }
      const components: Component[] = [];
      for (let i = 0; i < body[0]!; i += 1) {
        const tables = body[2 + i * 2]!;
        components.push({
          quant: quants.get(frame.quantIds.get(body[1 + i * 2]!)!)!,
          dc: huffman.get(tables >> 4)!,
          ac: huffman.get(0x10 | (tables & 15))!,
        });
      }
      let scanEnd = at;
      while (jpeg[scanEnd] !== 0xff || jpeg[scanEnd + 1] === 0) scanEnd += 1;
      return { width: frame.width, height: frame.height, components, scanStart: at, scanEnd };
    }
  }
}

/** Removes the zero byte that follows each 0xFF in entropy-coded data. */
function unstuff(data: Buffer): Buffer {
  const out = Buffer.allocUnsafe(data.length);
  let length = 0;
  for (let i = 0; i < data.length; i += 1) {
    out[length++] = data[i]!;
    if (data[i] === 0xff) i += 1;
  }
  return out.subarray(0, length);
}

function stuff(data: Buffer): Buffer {
  const out = Buffer.allocUnsafe(data.length * 2);
  let length = 0;
  for (const byte of data) {
    out[length++] = byte;
    if (byte === 0xff) out[length++] = 0;
  }
  return out.subarray(0, length);
}

class BitReader {
  position = 0;
  constructor(private readonly data: Buffer) {}

  read(count: number): number {
    let value = 0;
    for (let i = 0; i < count; i += 1) {
      const bit = (this.data[this.position >> 3]! >> (7 - (this.position & 7))) & 1;
      value = (value << 1) | bit;
      this.position += 1;
    }
    return value;
  }

  symbol(table: HuffmanTable): number {
    let code = 0;
    for (let length = 1; length <= 16; length += 1) {
      code = (code << 1) | this.read(1);
      const symbol = table.symbols.get((length << 16) | code);
      if (symbol !== undefined) return symbol;
    }
    throw new Error(`no Huffman code at bit ${this.position}`);
  }

  signed(size: number): number {
    if (size === 0) return 0;
    const value = this.read(size);
    return value < 1 << (size - 1) ? value - (1 << size) + 1 : value;
  }
}

class BitWriter {
  private readonly bits: number[] = [];

  get length(): number {
    return this.bits.length;
  }

  write(value: number, count: number): void {
    for (let i = count - 1; i >= 0; i -= 1) this.bits.push((value >> i) & 1);
  }

  /** The written bits, completed to a whole byte with the low bits of `lastByte`. */
  finish(lastByte: number): Buffer {
    const out = Buffer.alloc(Math.ceil(this.bits.length / 8));
    this.bits.forEach((bit, i) => {
      out[i >> 3]! |= bit << (7 - (i & 7));
    });
    const used = this.bits.length & 7;
    if (used !== 0) out[out.length - 1]! |= lastByte & (0xff >> used);
    return out;
  }
}

/** Quantized coefficients in zigzag order; index 0 is the absolute DC value, not a difference. */
type Block = Int32Array;

function readBlock(reader: BitReader, component: Component, previousDc: number): Block {
  const block = new Int32Array(64);
  block[0] = previousDc + reader.signed(reader.symbol(component.dc));
  for (let k = 1; k < 64; k += 1) {
    const symbol = reader.symbol(component.ac);
    const size = symbol & 15;
    if (size === 0 && symbol !== 0xf0) break;
    k += symbol >> 4;
    if (size !== 0) block[k] = reader.signed(size);
  }
  return block;
}

function bitSize(value: number): number {
  return 32 - Math.clz32(Math.abs(value));
}

function writeSymbol(writer: BitWriter, table: HuffmanTable, symbol: number): void {
  const entry = table.codes.get(symbol);
  if (!entry) throw new Error(`the file has no Huffman code for symbol ${symbol}`);
  writer.write(entry.code, entry.length);
}

function writeSigned(writer: BitWriter, value: number): void {
  const size = bitSize(value);
  writer.write(value < 0 ? value + (1 << size) - 1 : value, size);
}

function writeBlock(writer: BitWriter, component: Component, block: Block, previousDc: number): void {
  const difference = block[0]! - previousDc;
  writeSymbol(writer, component.dc, bitSize(difference));
  writeSigned(writer, difference);
  let run = 0;
  for (let k = 1; k < 64; k += 1) {
    const value = block[k]!;
    if (value === 0) {
      run += 1;
      continue;
    }
    for (; run > 15; run -= 16) writeSymbol(writer, component.ac, 0xf0);
    writeSymbol(writer, component.ac, (run << 4) | bitSize(value));
    writeSigned(writer, value);
    run = 0;
  }
  if (run > 0) writeSymbol(writer, component.ac, 0);
}

/** Bits the AC part of a block takes, or null when the file's own table cannot express it. */
function acBitLength(component: Component, block: Block): number | null {
  const writer = new BitWriter();
  const acOnly = { ...component, dc: { symbols: new Map(), codes: new Map([[0, { code: 0, length: 0 }]]) } };
  try {
    writeBlock(writer, acOnly, block, block[0]!);
  } catch {
    return null;
  }
  return writer.length;
}

/** Optimized Huffman tables can lack a symbol; drops the finest detail until the block fits them. */
function makeEncodable(component: Component, block: Block): void {
  for (let k = 63; k > 0 && acBitLength(component, block) === null; k -= 1) block[k] = 0;
}

function blockToPixels(block: Block, quant: Uint16Array): Float64Array {
  const coefficients = new Float64Array(64);
  for (let k = 0; k < 64; k += 1) coefficients[ZIGZAG[k]!] = block[k]! * quant[k]!;
  return transform(coefficients, (u, x) => COSINE[u * BLOCK + x]!);
}

function pixelsToBlock(pixels: Float64Array, quant: Uint16Array): Block {
  const coefficients = transform(pixels, (x, u) => COSINE[u * BLOCK + x]!);
  return Int32Array.from({ length: 64 }, (_, k) =>
    Math.round(coefficients[ZIGZAG[k]!]! / quant[k]!),
  );
}

function transform(input: Float64Array, weight: (from: number, to: number) => number): Float64Array {
  const rows = new Float64Array(64);
  const out = new Float64Array(64);
  for (let r = 0; r < BLOCK; r += 1) {
    for (let to = 0; to < BLOCK; to += 1) {
      for (let from = 0; from < BLOCK; from += 1) {
        rows[r * BLOCK + to]! += input[r * BLOCK + from]! * weight(from, to);
      }
    }
  }
  for (let c = 0; c < BLOCK; c += 1) {
    for (let to = 0; to < BLOCK; to += 1) {
      for (let from = 0; from < BLOCK; from += 1) {
        out[to * BLOCK + c]! += rows[from * BLOCK + c]! * weight(from, to);
      }
    }
  }
  return out;
}

/** The samples of one color component, row after row. */
type Plane = { [index: number]: number };

/**
 * Fills one gap that runs off the right edge and on from the left edge, since the two edges of a
 * full-world map are the same meridian. Returns the largest change.
 */
export function fillRow(plane: Plane, start: number, width: number, gap: EdgeGap): number {
  const length = gap.left + gap.right;
  const from = width - gap.right;
  const mean = (first: number): number => {
    let sum = 0;
    for (let i = 0; i < ANCHOR_PX; i += 1) sum += plane[start + first + i]!;
    return sum / ANCHOR_PX;
  };
  const before = mean(from - ANCHOR_PX);
  const after = mean(gap.left);
  let largest = 0;
  for (let i = 0; i < length; i += 1) {
    const x = start + ((from + i) % width);
    const value = before + ((after - before) * (i + 0.5)) / length;
    largest = Math.max(largest, Math.abs(plane[x]! - value));
    plane[x] = value;
  }
  return largest;
}

/**
 * The rest of the data can only be copied byte for byte when the new bits end at the same place
 * within a byte as the old ones. One faint coefficient in a filled block makes up the difference.
 */
function alignBits(
  filled: readonly { component: Component; block: Block }[],
  bitsToAdd: number,
): void {
  if (bitsToAdd === 0) return;
  for (const { component, block } of filled) {
    const length = acBitLength(component, block)!;
    for (let k = 1; k < 64; k += 1) {
      if (block[k] !== 0) continue;
      block[k] = 1;
      const changed = acBitLength(component, block);
      if (changed !== null && (changed - length - bitsToAdd) % 8 === 0) return;
      block[k] = 0;
    }
  }
  throw new Error("could not align the patched rows with the rest of the file");
}

export function patchJpegTop(
  jpeg: Buffer,
  gapRows: number,
  gapAt: (y: number) => EdgeGap,
): TopPatch {
  const { width, height, components, scanStart, scanEnd } = parseJpeg(jpeg);
  const columns = Math.ceil(width / BLOCK);
  const blockRows = Math.ceil(gapRows / BLOCK);
  if (width % BLOCK !== 0 || (blockRows + 1) * BLOCK > height) {
    throw new Error("the width must be a multiple of 8 and the gap must end above the last rows");
  }

  // One unit more than the patched rows: its DC values are stored relative to the row above.
  const units = blockRows * columns + 1;
  const scan = unstuff(jpeg.subarray(scanStart, scanEnd));
  const reader = new BitReader(scan);
  const blocks: Block[][] = components.map(() => []);
  for (let unit = 0; unit < units; unit += 1) {
    components.forEach((component, c) => {
      blocks[c]!.push(readBlock(reader, component, blocks[c]![unit - 1]?.[0] ?? 0));
    });
  }
  const oldBits = reader.position;

  let largestChange = 0;
  const filled: { component: Component; block: Block }[] = [];
  components.forEach((component, c) => {
    const plane = new Float64Array(blockRows * BLOCK * width);
    const eachPixel = (unit: number, visit: (inPlane: number, inBlock: number) => void): void => {
      const origin = Math.floor(unit / columns) * BLOCK * width + (unit % columns) * BLOCK;
      for (let i = 0; i < 64; i += 1) visit(origin + (i >> 3) * width + (i & 7), i);
    };
    for (let unit = 0; unit < units - 1; unit += 1) {
      const pixels = blockToPixels(blocks[c]![unit]!, component.quant);
      eachPixel(unit, (inPlane, inBlock) => (plane[inPlane] = pixels[inBlock]!));
    }
    const touched = new Set<number>();
    for (let y = 0; y < gapRows; y += 1) {
      const gap = gapAt(y);
      largestChange = Math.max(largestChange, fillRow(plane, y * width, width, gap));
      const firstUnit = (y >> 3) * columns;
      for (let x = 0; x < gap.left; x += 1) touched.add(firstUnit + (x >> 3));
      for (let x = width - gap.right; x < width; x += 1) touched.add(firstUnit + (x >> 3));
    }
    for (const unit of touched) {
      const pixels = new Float64Array(64);
      eachPixel(unit, (inPlane, inBlock) => (pixels[inBlock] = plane[inPlane]!));
      const block = pixelsToBlock(pixels, component.quant);
      makeEncodable(component, block);
      blocks[c]![unit] = block;
      filled.push({ component, block });
    }
  });

  const encode = (): BitWriter => {
    const writer = new BitWriter();
    for (let unit = 0; unit < units; unit += 1) {
      components.forEach((component, c) => {
        writeBlock(writer, component, blocks[c]![unit]!, blocks[c]![unit - 1]?.[0] ?? 0);
      });
    }
    return writer;
  };
  alignBits(filled, (((oldBits - encode().length) % 8) + 8) % 8);
  const patched = encode().finish(scan[oldBits >> 3]!);
  const rest = scan.subarray(Math.ceil(oldBits / 8));
  return {
    jpeg: Buffer.concat([
      jpeg.subarray(0, scanStart),
      stuff(Buffer.concat([patched, rest])),
      jpeg.subarray(scanEnd),
    ]),
    largestChange,
  };
}
