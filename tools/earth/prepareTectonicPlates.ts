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
 * Makes the bundled tectonic plates from the PB2002 data set.
 *
 *   ./dev npm run earth:plates -- path/to/PB2002_steps.json path/to/PB2002_plates.json
 */

import { readFileSync, writeFileSync } from "node:fs";
import { zipEarthMap } from "./earthMapFile";
import {
  type PlateOutline,
  type PlateStep,
  joinPlateBoundaries,
  placePlateNames,
} from "./tectonicPlatesLib";

const OUTPUT = "src/assets/earth/tectonic-plates.bin";

const [stepsPath, platesPath] = process.argv.slice(2);
if (!stepsPath || !platesPath) {
  throw new Error("Give the paths of the files of steps and of plates.");
}
const read = <T>(path: string): T[] =>
  (JSON.parse(readFileSync(path, "utf8")) as { features: T[] }).features;
const steps = read<{ properties: PlateStep }>(stepsPath).map(({ properties }) => properties);
const lines = joinPlateBoundaries(steps);
const names = placePlateNames(read<PlateOutline>(platesPath), lines);
const file = zipEarthMap(lines, names);
writeFileSync(OUTPUT, file);
console.log(`${OUTPUT}: ${file.length} bytes, ${lines.length} lines, ${names.length} names`);
