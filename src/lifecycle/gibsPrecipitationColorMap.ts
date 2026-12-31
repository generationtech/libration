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
 * Reads rain and snow back out of the colours NASA GIBS paints them in. Each of the two ramps has
 * 110 colours, 40 to a factor of ten, from 0.1 mm an hour up.
 * Source: https://gibs.earthdata.nasa.gov/colormaps/v1.3/GPM_Precipitation_Rate.xml
 */

import type { PrecipitationKind } from "../core/precipitationColor";

const LEAST_MM_PER_HOUR = 0.1;
const COLORS_PER_DECADE = 40;

export type PrecipitationReading = Readonly<{ kind: PrecipitationKind; mmPerHour: number }>;

const RAIN_COLORS =
  "00764e00784b007b48007e4500814200833e00863a008936008c32008e2e00912900942400971f00991a009c14" +
    "009f0f00a20900a50303a70009aa0010ad0017b0001eb20026b5002db80035bb003dbd0045c0004ec30056c600" +
    "5fc80068cb0072ce007bd10085d4008fd60099d900a3dc00aedf00b8e100c3e400cfe700daea00e6ec00efed00" +
    "f2e600f5e000f7d900fad200fdca00ffc201ffb904ffb006ffa809ffa00cff980fff9011ff8814ff8117ff7a1a" +
    "ff731cff6c1fff6522ff5f25ff5927ff532aff4d2dff4730ff4233ff342cff2626ff2020ff1a1aff1313ff0d0d" +
    "ff0707ff0101fa0000f30000ed0000e70000e10000da0000d40000ce0000c80000c20000bb0000b50000af0000" +
    "a90000a200009c00009600009000008a00008300007d00007700007100006a00006400005e0000580000520000" +
    "4b00004500003f0000390000330000";

const SNOW_COLORS =
  "b1faeeaefaefaaf9efa7f8f0a4f8f1a1f7f29ef6f39bf5f498f4f495f1f392eef28febf18ce7f089e4ef86e0ee" +
    "84dded81d9ec7ed5ea7cd1e979cde876c9e674c5e571c1e46fbde26db8e16ab4df68b0dd66abdc63a7da61a2d8" +
    "5f9ed75d99d55b95d35990d1578ccf5587cd5383cb517ec94f7ac74d75c54f73c44d70c54c6dc64b6ac74a66c9" +
    "4963ca485fcb465ccc4558cd4454ce4350d0424cd14048d23f44d33e40d43f3dd5413cd7433bd84539d94838da" +
    "4a37db4d36dc5035de5334df5632e05931e15c30e25f2fe4632ee5662de66a2be76a25e86a1fe86b19e96d14e9" +
    "6f12e57010e1720fdd740dd9750cd5770bd1780acc790ac77a0ac17a09bc7b09b77b09b27b09ac7a08a77a08a2" +
    "79089d78089877079276078d74078872068370067d6e06786c067369056e6605696305635e045d59045654044f" +
    "4f044849034244033c3f03363a0330";

const READINGS: ReadonlyMap<number, PrecipitationReading> = new Map(
  [...readRamp("rain", RAIN_COLORS), ...readRamp("snow", SNOW_COLORS)],
);

function readRamp(kind: PrecipitationKind, colors: string): [number, PrecipitationReading][] {
  return (colors.match(/.{6}/g) ?? []).map((color, i) => [
    parseInt(color, 16),
    { kind, mmPerHour: LEAST_MM_PER_HOUR * 10 ** ((i + 0.5) / COLORS_PER_DECADE) },
  ]);
}

/** What an opaque pixel stands for; undefined for a colour that is in neither ramp. */
export function readGibsPrecipitation(
  red: number,
  green: number,
  blue: number,
): PrecipitationReading | undefined {
  return READINGS.get((red << 16) | (green << 8) | blue);
}
