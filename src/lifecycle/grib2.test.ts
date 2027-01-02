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
import { fieldValueAt } from "../core/numberField";
import { decodeAec } from "./aecDecode";
import PACKED from "./aecDecode.fixture.json";
import { decodeGribField } from "./grib2";

const { layout, count, packed } = PACKED[0]!;
const PACKED_BYTES = Uint8Array.from(atob(packed), (char) => char.charCodeAt(0));
const WIDTH = 100;
const HEIGHT = 50;
const KELVIN = { step: 0.01, zeroInSource: 273.15, oneInSource: 1 };

type Change = Partial<
  Record<"edition" | "gridTemplate" | "west" | "scan" | "packing" | "flags" | "count" | "bitmap", number>
>;

function section(number: number, length: number, write: (view: DataView) => void): Uint8Array {
  const view = new DataView(new ArrayBuffer(length));
  view.setUint32(0, length);
  view.setUint8(4, number);
  write(view);
  return new Uint8Array(view.buffer);
}

/** A message as ECMWF writes it, of a field that is 250 K + number / 4. */
function message(change: Change = {}): Uint8Array {
  const grid = section(3, 72, (view) => {
    view.setUint16(12, change.gridTemplate ?? 0);
    view.setUint32(30, WIDTH);
    view.setUint32(34, HEIGHT);
    view.setUint32(46, 90e6);
    view.setUint32(50, change.west ?? 180e6);
    view.setUint32(55, 0x80000000 + 90e6);
    view.setUint32(63, Math.round(360e6 / WIDTH));
    view.setUint32(67, Math.round(180e6 / (HEIGHT - 1)));
    view.setUint8(71, change.scan ?? 0);
  });
  const packing = section(5, 25, (view) => {
    view.setUint32(5, change.count ?? count);
    view.setUint16(9, change.packing ?? 42);
    view.setFloat32(11, 250);
    view.setUint16(15, 0x8002);
    view.setUint16(17, 0);
    view.setUint8(19, layout.bitsPerSample);
    view.setUint8(21, change.flags ?? 12);
    view.setUint8(22, layout.blockSize);
    view.setUint16(23, layout.blocksPerInterval);
  });
  const head = Uint8Array.of(71, 82, 73, 66, 0, 0, 0, change.edition ?? 2, 0, 0, 0, 0, 0, 0, 0, 0);
  const parts = [
    head,
    grid,
    packing,
    section(6, 6, (view) => view.setUint8(5, change.bitmap ?? 255)),
    section(7, 5 + PACKED_BYTES.length, (view) =>
      new Uint8Array(view.buffer).set(PACKED_BYTES, 5),
    ),
    Uint8Array.of(55, 55, 55, 55),
  ];
  return Uint8Array.from(parts.flatMap((part) => [...part]));
}

const celsius = (index: number): number =>
  250 - 273.15 + decodeAec(PACKED_BYTES, count, layout)[index]! / 4;

describe("decodeGribField", () => {
  it("reads the numbers in the unit asked for", () => {
    const field = decodeGribField(message(), KELVIN);
    expect(field).toMatchObject({ width: WIDTH, height: HEIGHT, step: 0.01 });
    for (const index of [0, 57, 1234, count - 1]) {
      expect(field.values[index]! * field.step).toBeCloseTo(celsius(index), 2);
    }
  });

  it("starts at 180° west wherever the message starts", () => {
    const field = decodeGribField(message({ west: 0 }), KELVIN);
    expect(fieldValueAt(field, 0, 90)).toBeCloseTo(celsius(0), 1);
    expect(field.values[0]! * field.step).toBeCloseTo(celsius(WIDTH / 2), 2);
  });

  it.each<[string, Change, string]>([
    ["another edition", { edition: 1 }, "not a GRIB2 message"],
    ["another kind of grid", { gridTemplate: 40 }, "unsupported GRIB grid"],
    ["another order of rows", { scan: 64 }, "unsupported GRIB grid"],
    ["another packing", { packing: 0 }, "unsupported GRIB packing"],
    ["other flags", { flags: 8 }, "unsupported GRIB packing"],
    ["gaps", { bitmap: 0 }, "fields with gaps are not supported"],
    ["too few numbers", { count: 4999 }, "GRIB grid and numbers do not match"],
  ])("refuses %s", (_name, change, error) => {
    expect(() => decodeGribField(message(change), KELVIN)).toThrow(error);
  });

  it("refuses what is cut off or is no message", () => {
    expect(() => decodeGribField(message().subarray(0, 300), KELVIN)).toThrow("without numbers");
    expect(() => decodeGribField(new TextEncoder().encode("<html>not found</html>"), KELVIN)).toThrow(
      "not a GRIB2 message",
    );
  });
});
