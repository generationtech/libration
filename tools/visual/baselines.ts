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
 * `./dev baselines` — compare every DEV scenario with its committed screenshot,
 * or accept the current rendering as the new baseline. `check` is part of
 * `./dev check`.
 *
 * Procedure and judgement: docs/VISUAL_VERIFICATION.md.
 */

import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Browser } from "playwright";
import { BASELINE_DIR, BASELINE_EXTENSION, decodeCapture, encodeBaseline, orphanedBaselines } from "./baselineStore";
import { launchBrowser, openApp, readScenarioIds, settleFrame, startAppServer } from "./harness";
import { diffRgba, type PngDiffResult, type Rgba } from "./pngDiff";

const HELP = `Usage: ./dev baselines <command> [scenario...] [options]

  check [scenario...]        Compare with the committed baselines (default: all)
  update <scenario...>       Accept the current rendering of these scenarios
  update --all               Accept every scenario; drop baselines without one

  --jobs <n>                 Concurrent browsers (default 6)

Baselines live in ${BASELINE_DIR}/. A failed check writes the new capture and a
diff image (changed pixels in magenta) under .artifacts/visual/baseline-check/.
`;

const FAILURE_DIR = ".artifacts/visual/baseline-check";
/** Extra settling passes before a mismatch is believed. */
const MISMATCH_RETRIES = 2;

function fail(message: string): never {
  console.error(`baselines: ${message}`);
  process.exit(2);
}

function samePixels(a: Rgba, b: Rgba): boolean {
  return a.width === b.width && a.height === b.height && Buffer.compare(a.data, b.data) === 0;
}

function describe(diff: PngDiffResult): string {
  if (!diff.comparable) return `size ${diff.width}x${diff.height} -> ${diff.otherWidth}x${diff.otherHeight}`;
  const b = diff.bounds;
  return (
    `${diff.differingPixels} px (${(diff.differingFraction * 100).toFixed(3)}%), ` +
    `max delta ${diff.maxChannelDelta}, box ${b ? `${b.x},${b.y} ${b.width}x${b.height}` : "-"}`
  );
}

interface Outcome {
  id: string;
  problems: string[];
  note: string | null;
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  if (command === undefined || command === "-h" || command === "--help") {
    process.stdout.write(HELP);
    return;
  }
  if (command !== "check" && command !== "update") fail(`unknown command "${command}" (see --help)`);

  let all = false;
  let jobs = 6;
  const requested: string[] = [];
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i] as string;
    if (arg === "--all") all = true;
    else if (arg === "--jobs") {
      jobs = Number(rest[(i += 1)]);
      if (!Number.isInteger(jobs) || jobs < 1) fail("--jobs needs a positive number");
    } else if (arg.startsWith("-")) fail(`unknown option ${arg} (see --help)`);
    else requested.push(arg);
  }
  if (all && requested.length > 0) fail("name scenarios or pass --all, not both");
  if (command === "update" && !all && requested.length === 0) fail("update needs scenario ids, or --all");

  const repoRoot = process.cwd();
  const baselineDir = path.join(repoRoot, BASELINE_DIR);
  const failureDir = path.join(repoRoot, FAILURE_DIR);
  const baselinePath = (id: string): string => path.join(baselineDir, `${id}${BASELINE_EXTENSION}`);

  const known = await readScenarioIds(repoRoot);
  for (const id of requested) {
    if (!known.includes(id)) fail(`unknown scenario "${id}" (see ./dev shot --list)`);
  }
  const everything = requested.length === 0;
  const targets = everything ? known : requested;
  const orphaned = orphanedBaselines(known, existsSync(baselineDir) ? await readdir(baselineDir) : []);

  await rm(failureDir, { recursive: true, force: true });
  await mkdir(baselineDir, { recursive: true });

  const server = await startAppServer({ appRoot: repoRoot });
  const outcomes: Outcome[] = [];

  const visit = async (browser: Browser, id: string): Promise<Outcome> => {
    const opened = await openApp(browser, server.url, { scenario: id });
    try {
      const problems: string[] = [];
      let note: string | null = null;
      let stable = opened.stable;
      let png = opened.frame;
      let current = await decodeCapture(png);
      const file = baselinePath(id);
      const baseline = existsSync(file) ? await decodeCapture(await readFile(file)) : null;

      let matches = baseline !== null && samePixels(baseline, current);
      if (baseline && command === "check") {
        // A raster that decodes late can settle twice. Only an exact match ends this early.
        for (let retry = 1; !matches && retry <= MISMATCH_RETRIES; retry += 1) {
          const settled = await settleFrame(opened.page);
          stable = settled.stable;
          png = settled.png;
          current = await decodeCapture(png);
          matches = samePixels(baseline, current);
          if (matches) note = `matched only after ${retry} extra settling pass(es)`;
        }
      }

      if (!opened.banner?.startsWith(`scenario: ${id} `)) problems.push(`wrong banner: ${opened.banner ?? "none"}`);
      if (!stable) problems.push("frame did not settle");
      for (const error of opened.diagnostics.pageErrors) problems.push(`page error: ${error.split("\n")[0]}`);

      if (command === "check") {
        if (!baseline) problems.push("no baseline");
        if (!matches) {
          await mkdir(failureDir, { recursive: true });
          await writeFile(path.join(failureDir, `${id}.png`), png);
        }
        if (baseline && !matches) {
          const diff = diffRgba(baseline, current);
          if (diff.diffPng) await writeFile(path.join(failureDir, `${id}.diff.png`), diff.diffPng);
          problems.push(`differs: ${describe(diff)}`);
        }
      } else if (problems.length === 0) {
        if (matches) {
          note = "unchanged";
        } else {
          const encoded = await encodeBaseline(png);
          if (!samePixels(await decodeCapture(encoded), current)) throw new Error(`${id}: baseline encoding is not lossless`);
          await writeFile(file, encoded);
          note = baseline ? `updated: ${describe(diffRgba(baseline, current))}` : "created";
        }
      }
      return { id, problems, note };
    } finally {
      await opened.close();
    }
  };

  try {
    const queue = [...targets];
    // One browser each: pages in a shared browser wait on a single compositor.
    const worker = async (): Promise<void> => {
      const browser = await launchBrowser();
      try {
        for (let id = queue.shift(); id !== undefined; id = queue.shift()) outcomes.push(await visit(browser, id));
      } finally {
        await browser.close();
      }
    };
    await Promise.all(Array.from({ length: Math.min(jobs, targets.length) }, worker));
  } finally {
    await server.close();
  }

  if (everything) {
    for (const id of orphaned) {
      if (command === "update") {
        await rm(baselinePath(id));
        outcomes.push({ id, problems: [], note: "removed: no such scenario" });
      } else {
        outcomes.push({ id, problems: ["baseline has no scenario"], note: null });
      }
    }
  }

  outcomes.sort((a, b) => a.id.localeCompare(b.id));
  for (const { id, problems, note } of outcomes) {
    for (const problem of problems) console.log(`FAIL ${id}: ${problem}`);
    if (note) console.log(`     ${id}: ${note}`);
  }
  const failed = outcomes.filter((o) => o.problems.length > 0).length;
  console.log(`baselines: ${outcomes.length - failed}/${outcomes.length} ${command === "check" ? "match" : "accepted"}`);
  if (failed > 0) {
    if (command === "check") {
      console.log(`Captures and diffs are in ${FAILURE_DIR}/. Look at them; if the change is intended:`);
      console.log("  ./dev baselines update <scenario...>");
    }
    process.exit(1);
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
