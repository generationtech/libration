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
 * Writes the bundled list of volcanoes from the pages of NOAA's list and from NASA's list of eruptions.
 * `src/assets/earth/README.md` says where both come from.
 */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { type NoaaVolcano, volcanoRow } from "./volcanoesLib";

const OUTPUT = "src/assets/earth/volcanoes.bin";

const [folder, eruptionsPath] = process.argv.slice(2);
if (!folder || !eruptionsPath) {
  throw new Error("Give the folder with the pages of volcanoes, and the path of the list of eruptions.");
}
const read = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
const { events } = read(eruptionsPath) as { events: { sources: { url: string }[] }[] };
const eruptedIds = new Set(
  events.flatMap(({ sources }) => sources.flatMap(({ url }) => /[?&]vn=(\d+)/.exec(url)?.[1] ?? [])),
);
const volcanoes = readdirSync(folder)
  .filter((name) => name.endsWith(".json"))
  .sort()
  .flatMap((name) => (read(join(folder, name)) as { items: NoaaVolcano[] }).items);
const rows = volcanoes.flatMap((volcano) => {
  const row = volcanoRow(volcano, eruptedIds);
  return row ? [row] : [];
});
const file = gzipSync(JSON.stringify(rows), { level: 9 });
writeFileSync(OUTPUT, file);
console.log(`${OUTPUT}: ${file.length} bytes, ${rows.length} of ${volcanoes.length} volcanoes`);
