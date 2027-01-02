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
 * Reads the sea back out of the colors NASA GIBS paints it in: one color to a step, from the
 * lowest up.
 * Sources: https://gibs.earthdata.nasa.gov/colormaps/v1.3/GHRSST_Sea_Surface_Temperature.xml,
 * GHRSST_Sea_Surface_Temperature_Anomalies.xml, and GHRSST_Sea_Ice_Concentration.xml
 */

import { SEA_KINDS, type SeaKind } from "../core/seaInColor";

const COLORS: Readonly<Record<SeaKind, string>> = {
  seaTemperature:
    "2b001a2d001c30001f3300223500243800273b002b3f012e4201324501354801394b023d4e0241510245550249" +
    "58024d5b03515f035562035965035d6904616c046670056a73056e7606717806737906757a0677790677780777" +
    "7507757207746f07726b087067086e62086c5e08695a09675609655109634d0961490a5e450a5c410a5a3d0a58" +
    "390a56350b54300b512c0b4f280b4d250c4c220d4b200e4b1e104d1e124e1e14511e16541e18571e1a5a1f1c5d" +
    "1e1e601e21631f23661f25691f276c1f2a701f2c731f2e761f30791f327c1f357f1f3782203985203b88203d8b" +
    "20408e20429120449420469721499b214b9e214ea12151a42254a72257aa235aad235db02460b32464b62567b9" +
    "256abb266ebe2671c22775c52878c8287bcb297fce2982d12a85d42a88d72a8bda2b8edd2b92e02c95e32c98e6" +
    "2d9ce92e9fec2ea3ef2fa6f230aaf530acf42fadf02eaee82daede2badd029abbf27a8ab25a69823a48520a371" +
    "1ea35d1ba54819a7351aaa251caf1720b30d26b7062dbb0137be0042c2004cc50057c90062cc006dcf0078d300" +
    "83d7008eda0099de00a5e100b0e500bbe800c5ec00d0ef00dbf300e5f600edf700f3f700f8f500fcf300feef00" +
    "ffea00ffe400ffdf00ffd900ffd400ffce00ffc900ffc400ffbf00ffb900ffb400ffaf00ffaa00ffa400ff9f00" +
    "ff9900ff9400ff8e00ff8900ff8300fe7e00fd7a00fc7500fb7100fa6d00f86a00f66600f46200f25f00f05b00" +
    "ee5700ec5300ea5000e84c00e64900e44500e24200e03e00de3b00dc3700da3300d83000d52d00d22a00ce2700" +
    "ca2500c52200c02000bb1f00b51d00b01b00ab1900a61700a115009c14009712009110008c0e00870c00820a00" +
    "7c08007807007305006e03006b0200",
  seaTemperatureAnomaly:
    "6b00db7400d67f00d38900cf9600ca9109cc7f1ad16031dc414be62264f1087cfb0094ff00aeff00caff00e3ff" +
    "03f8fa18fce52fffce47ffb660ff9e76ff8c88ff8497ff8ba4ff91b1ff98bdfe9ebff4a3bfe8a9bfdbb0bfd0b6" +
    "c2cab8cacab7d5d5ace2e2a2eded98f9f88dfff679ffea5effde43ffd025ffc209ffb601ffaa00ff9d00ff9100" +
    "ff8200ff7100ff5900ff3d00ff2100fe0900f90113f3002dec004ae60067de007dd30085bf0068ab00489a002c" +
    "88000f800000",
  seaIce:
    "1111110e000e1c001c3200324000404e004e630063710071870087950095a300a3b800b8c600c6dc00dcea00ea" +
    "f800f8f100ffe300ffcd00ffbf00ffb100ff9c00ff8e00ff7f00ff6a00ff5c00ff4700ff3900ff2a00ff1500ff" +
    "0700ff0010ff0021ff0031ff004aff005aff0073ff0084ff0094ff00adff00bdff00ceff00e6ff00f7ff00faf1" +
    "00f6e300f1d400eabf00e5b100de9c00d98e00d47f00cd6a00c95c00c24700bd3900b82a00b11500ac070faf00" +
    "1eb4002db90044c10053c60062cb0078d20087d7009edf00ade400bce900d2f000e1f500f8fd00fff800ffea00" +
    "ffd400ffc600ffb100ffa300ff9500ff7f00ff7100ff6300ff4e00ff4000ff2a00ff1c00ff0e00ff0909ff1a1a" +
    "ff3333ff4444ff5555ff6f6fff8080ff9999ffaaaaffbbbbffd5d5ffe6e6ffffff",
};

const STEPS = Object.fromEntries(
  SEA_KINDS.map((kind) => [
    kind,
    new Map((COLORS[kind].match(/.{6}/g) ?? []).map((color, step) => [parseInt(color, 16), step])),
  ]),
) as unknown as Readonly<Record<SeaKind, ReadonlyMap<number, number>>>;

/** The step of each color, by its red, green, and blue as one number. */
export function gibsSeaSteps(kind: SeaKind): ReadonlyMap<number, number> {
  return STEPS[kind];
}
