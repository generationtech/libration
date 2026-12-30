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

/** Whole numbers in as few bytes as they need, seven bits in each, for the bundled map files. */

export type VarintReader = {
  readonly read: () => number;
  /** A number that may be below zero. */
  readonly readSigned: () => number;
};

export function createVarintReader(bytes: Uint8Array, start: number): VarintReader {
  let at = start;
  const read = (): number => {
    let value = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = bytes[at++];
      if (byte === undefined) {
        throw new Error("Map file ends early");
      }
      value |= (byte & 127) << shift;
      if (byte < 128) {
        return value;
      }
    }
  };
  return {
    read,
    readSigned: () => {
      const value = read();
      return value % 2 === 0 ? value / 2 : -(value + 1) / 2;
    },
  };
}

export type VarintWriter = {
  readonly bytes: number[];
  readonly write: (value: number) => void;
  readonly writeSigned: (value: number) => void;
};

/** Adds to what is in `bytes`. */
export function createVarintWriter(bytes: number[]): VarintWriter {
  const write = (value: number): void => {
    let rest = value;
    while (rest > 127) {
      bytes.push((rest & 127) | 128);
      rest >>>= 7;
    }
    bytes.push(rest);
  };
  return {
    bytes,
    write,
    writeSigned: (value) => write(value < 0 ? -2 * value - 1 : 2 * value),
  };
}
