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
 * The text of `THIRD_PARTY_NOTICES.txt`: what the register lists and the npm packages in the build, with every licence
 * in full. Several licences ask that their text go wherever the work goes, so the build carries it.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LICENCES, REGISTER, REGISTER_GROUPS, SOURCE_CODE_URL, type LicenceId } from "../../src/licensing/register";

/** Licences of code that may go into a build that is as a whole under the AGPL 3.0. */
const ALLOWED: readonly string[] = [
  "0BSD",
  "Apache-2.0",
  "BlueOak-1.0.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "CC0-1.0",
  "ISC",
  "MIT",
  "Zlib",
];

const TEXTS = "src/licensing/texts";

/** Packages that leave their licence out of what they publish; the text is from their repository. */
const TEXT_OF_PACKAGE: Readonly<Record<string, string>> = {
  "astronomy-engine": `${TEXTS}/astronomy-engine-MIT.txt`,
};

const TEXT_OF_LICENCE: Partial<Record<LicenceId, string>> = {
  "CC0-1.0": `${TEXTS}/CC0-1.0.txt`,
  "CC-BY-4.0": `${TEXTS}/CC-BY-4.0.txt`,
  "ODbL-1.0": `${TEXTS}/ODbL-1.0.txt`,
  "ODC-By-1.0": `${TEXTS}/ODC-By-1.0.txt`,
};

const RULE = "=".repeat(80);

/** The folder of the npm package a module of the build is from; `undefined` for our own code. */
export function packageFolderOf(moduleId: string): string | undefined {
  // Small helpers that Vite writes into the build itself.
  if (moduleId.startsWith("\0vite/") || moduleId.startsWith("\0commonjs")) {
    return join("node_modules", "vite");
  }
  return /^\0?(.*\/node_modules\/(?:@[^/]+\/)?[^/?]+)/.exec(moduleId.replace(/\\/g, "/"))?.[1];
}

export type PackageNotice = {
  readonly name: string;
  readonly version: string;
  readonly licence: string;
  readonly text: string;
};

export function packageNotice(folder: string): PackageNotice {
  const { name, version, license } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as {
    name: string;
    version: string;
    license?: string;
  };
  if (license === undefined || !ALLOWED.includes(license)) {
    throw new Error(`${name} is in the build, but its licence (${license ?? "none given"}) is not one we may pass on.`);
  }
  const own = readdirSync(folder).find((file) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(file));
  const path = own === undefined ? TEXT_OF_PACKAGE[name] : join(folder, own);
  if (path === undefined || !existsSync(path)) {
    throw new Error(`${name} is in the build, but the text of its licence is not in the package. Add it to ${TEXTS}.`);
  }
  // A package that Apache's licence covers may have a notice that must go along.
  const notice = readdirSync(folder).find((file) => /^notice(\.(md|txt))?$/i.test(file));
  const text = [path, ...(notice === undefined ? [] : [join(folder, notice)])]
    .map((file) => readFileSync(file, "utf8").trim())
    .join("\n\n");
  return { name, version, licence: license, text };
}

export function noticesText(packages: readonly PackageNotice[], sourceUrl = SOURCE_CODE_URL): string {
  const parts = [
    [
      "Libration",
      "Copyright (C) 2026 Ken McDonald",
      "",
      "Libration is free software under the GNU Affero General Public License, version 3.",
      "The license is in LICENSE.txt beside this file. The source code is at",
      sourceUrl,
      "",
      "What follows was made by others. Each part keeps its own license, and is not",
      "under the license of Libration.",
    ].join("\n"),
  ];

  for (const group of REGISTER_GROUPS) {
    const entries = REGISTER.filter((entry) => entry.group === group.id).map((entry) =>
      [
        entry.title,
        `  Credit: ${entry.credit}`,
        `  License: ${LICENCES[entry.licence].name}`,
        `  Source: ${entry.source}`,
        ...(entry.changes === undefined ? [] : [`  Changes: ${entry.changes}`]),
        ...(entry.note === undefined ? [] : [`  Note: ${entry.note}`]),
      ].join("\n"),
    );
    parts.push(`${RULE}\n${group.title.toUpperCase()}\n${RULE}\n\n${entries.join("\n\n")}`);
  }

  const code = [...packages].sort((a, b) => a.name.localeCompare(b.name));
  parts.push(
    `${RULE}\nCODE\n${RULE}\n\n${code.map((p) => `${p.name} ${p.version}\n  License: ${p.licence}`).join("\n\n")}`,
  );

  const used = new Set(REGISTER.map((entry) => entry.licence));
  const texts: [string, string][] = [
    ...code.map((p): [string, string] => [`${p.name} ${p.version}`, p.text]),
    ...REGISTER.flatMap((entry): [string, string][] =>
      entry.licenceFile === undefined ? [] : [[entry.title, readFileSync(entry.licenceFile, "utf8")]],
    ),
    ...(Object.entries(TEXT_OF_LICENCE) as [LicenceId, string][])
      .filter(([id]) => used.has(id))
      .map(([id, path]): [string, string] => [LICENCES[id].name, readFileSync(path, "utf8")]),
  ];
  parts.push(...texts.map(([title, text]) => `${RULE}\nLICENSE TEXT: ${title}\n${RULE}\n\n${text.trim()}`));
  return `${parts.join("\n\n")}\n`;
}
