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
 * Reads what the features of a Mapbox vector tile say. Where they are on the tile is left out: whole degrees
 * of the world come down to a few thousand steps there, and the sources read here state the place as well.
 */

export type TileValue = string | number | boolean;
export type TileProperties = Readonly<Record<string, TileValue | undefined>>;

const VARINT = 0;
const FIXED_64 = 1;
const BYTES = 2;
const FIXED_32 = 5;

const TILE_LAYER = 3;
const LAYER_FEATURE = 2;
const LAYER_KEY = 3;
const LAYER_VALUE = 4;
const FEATURE_TAGS = 2;

const text = new TextDecoder();

/** Calls back for every feature of every layer. Of `wanted` properties only, since a tile can hold 100,000 features. */
export function readTileFeatures(
  tile: Uint8Array,
  wanted: readonly string[],
  onFeature: (properties: TileProperties) => void,
): void {
  readMessage(tile, (field, layer) => {
    if (field === TILE_LAYER) readLayer(asBytes(layer), wanted, onFeature);
  });
}

function readLayer(
  layer: Uint8Array,
  wanted: readonly string[],
  onFeature: (properties: TileProperties) => void,
): void {
  const keys: (string | null)[] = [];
  const values: (TileValue | undefined)[] = [];
  const features: Uint8Array[] = [];
  readMessage(layer, (field, value) => {
    if (field === LAYER_FEATURE) {
      features.push(asBytes(value));
    } else if (field === LAYER_KEY) {
      const key = text.decode(asBytes(value));
      keys.push(wanted.includes(key) ? key : null);
    } else if (field === LAYER_VALUE) {
      values.push(readValue(asBytes(value)));
    }
  });
  for (const feature of features) {
    const properties: Record<string, TileValue | undefined> = {};
    readMessage(feature, (field, value) => {
      if (field !== FEATURE_TAGS) return;
      const tags = new Reader(asBytes(value));
      while (!tags.isAtEnd()) {
        const key = keys[tags.varint()];
        const index = tags.varint();
        if (key != null) properties[key] = values[index];
      }
    });
    onFeature(properties);
  }
}

function readValue(bytes: Uint8Array): TileValue | undefined {
  let read: TileValue | undefined;
  readMessage(bytes, (field, value) => {
    if (field === 1) read = text.decode(asBytes(value));
    else if (typeof value !== "number") return;
    else if (field === 6) read = value % 2 === 0 ? value / 2 : -(value + 1) / 2;
    else if (field === 7) read = value !== 0;
    else read = value;
  });
  return read;
}

/** Calls back with each field's number and its value: a number, or bytes. */
function readMessage(
  bytes: Uint8Array,
  onField: (field: number, value: number | Uint8Array) => void,
): void {
  const reader = new Reader(bytes);
  while (!reader.isAtEnd()) {
    const tag = reader.varint();
    onField(tag >>> 3, reader.value(tag & 7));
  }
}

function asBytes(value: number | Uint8Array): Uint8Array {
  if (typeof value === "number") throw new Error("not a vector tile");
  return value;
}

class Reader {
  private at = 0;
  private readonly view: DataView;

  constructor(private readonly bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  isAtEnd(): boolean {
    return this.at >= this.bytes.length;
  }

  varint(): number {
    let value = 0;
    let scale = 1;
    for (;;) {
      const byte = this.bytes[this.at++];
      if (byte === undefined) throw new Error("the vector tile ends too soon");
      value += (byte & 127) * scale;
      if (byte < 128) return value;
      scale *= 128;
    }
  }

  value(wireType: number): number | Uint8Array {
    switch (wireType) {
      case VARINT:
        return this.varint();
      case FIXED_64:
        return this.view.getFloat64(this.skip(8), true);
      case FIXED_32:
        return this.view.getFloat32(this.skip(4), true);
      case BYTES: {
        const length = this.varint();
        const from = this.skip(length);
        return this.bytes.subarray(from, from + length);
      }
      default:
        throw new Error("not a vector tile");
    }
  }

  private skip(length: number): number {
    const from = this.at;
    this.at += length;
    if (this.at > this.bytes.length) throw new Error("the vector tile ends too soon");
    return from;
  }
}
