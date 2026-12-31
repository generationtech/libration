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

/** One record for each row, by the names in the first one. Fields in quotes may hold commas, quotes, and line ends. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]];
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows[rows.length - 1]!.push(quoted?.split('""').join('"') ?? plain!);
    if (end !== ",") {
      rows.push([]);
    }
  }
  const [names, ...records] = rows.filter((row) => row.length > 1 || row[0]);
  return records.map((row) => Object.fromEntries(names!.map((name, i) => [name, row[i] ?? ""])));
}
