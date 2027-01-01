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

/** Writes vector tiles for tests. */

import type { TileValue } from "./mapboxVectorTile";

const varint = (value: number): number[] =>
  value < 128 ? [value] : [(value % 128) + 128, ...varint(Math.floor(value / 128))];
const message = (field: number, bytes: readonly number[]): number[] => [
  ...varint(field * 8 + 2),
  ...varint(bytes.length),
  ...bytes,
];
const textBytes = (text: string): number[] => [...new TextEncoder().encode(text)];

function valueBytes(value: TileValue): number[] {
  if (typeof value === "string") return message(1, textBytes(value));
  if (typeof value === "boolean") return [7 * 8, value ? 1 : 0];
  if (Number.isInteger(value)) {
    return [6 * 8, ...varint(value < 0 ? -value * 2 - 1 : value * 2)];
  }
  return [3 * 8 + 1, ...new Uint8Array(new Float64Array([value]).buffer)];
}

export function vectorTile(features: readonly Readonly<Record<string, TileValue>>[]): Uint8Array {
  const keys = [...new Set(features.flatMap((feature) => Object.keys(feature)))];
  const values = [...new Set(features.flatMap((feature) => Object.values(feature)))];
  const layer = [
    ...message(1, textBytes("fires")),
    ...features.flatMap((feature) =>
      message(
        2,
        message(
          2,
          Object.entries(feature).flatMap(([key, value]) => [
            ...varint(keys.indexOf(key)),
            ...varint(values.indexOf(value)),
          ]),
        ),
      ),
    ),
    ...keys.flatMap((key) => message(3, textBytes(key))),
    ...values.flatMap((value) => message(4, valueBytes(value))),
    ...[5 * 8, ...varint(4096)],
  ];
  return Uint8Array.from(message(3, layer));
}
