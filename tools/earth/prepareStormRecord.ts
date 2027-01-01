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
 * Makes `src/assets/earth/tropical-storms.bin` from NOAA's record of storms.
 * `src/assets/earth/README.md` says where to get it.
 *
 *   ./dev npm run earth:storms -- path/to/ibtracs.since1980.list.v04r01.csv
 */

import { createReadStream, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { gzipSync } from "node:zlib";
import { decodeStormRecord } from "../../src/core/stormRecord";
import { encodeStormRecord, stormRowReader, type StormRow } from "./stormRecordLib";

const OUTPUT = "src/assets/earth/tropical-storms.bin";

const [path] = process.argv.slice(2);
if (!path) {
  throw new Error("Give the path of the record.");
}
const rows: StormRow[] = [];
let read: ReturnType<typeof stormRowReader> | null = null;
for await (const line of createInterface({ input: createReadStream(path) })) {
  if (!read) {
    read = stormRowReader(line);
    continue;
  }
  const row = read(line);
  if (row) rows.push(row);
}
const bytes = encodeStormRecord(rows);
const file = gzipSync(bytes, { level: 9 });
writeFileSync(OUTPUT, file);
const storms = decodeStormRecord(bytes).stormsBetween(-Infinity, Infinity);
console.log(
  `${OUTPUT}: ${file.length} bytes, ${storms.length} storms with ${storms.reduce((sum, { track }) => sum + track.length, 0)} places`,
);
