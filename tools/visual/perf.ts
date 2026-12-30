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
 * Frame timings per DEV scenario, read from the application's own performance
 * overlay. Run through `./dev perf`.
 *
 * Headless Chromium draws in software, so the "draw" steps and the interval are
 * slower here than on a machine with a GPU. "plan" steps are plain JavaScript and
 * comparable.
 */

import { parseArgs } from "node:util";
import { FRAME_PROFILE_WINDOW } from "../../src/core/frameProfiler";
import { launchBrowser, openApp, startAppServer } from "./harness";

const DEFAULT_SCENARIOS = ["baseline", "night", "solar-eclipse-2017", "clouds", "milky-way", "planetary-objects"];

const USAGE = `Usage: ./dev perf [scenario...] [--steps N]

Prints median and 95th-percentile times in ms for each scenario
(default: ${DEFAULT_SCENARIOS.join(", ")}).

  --steps N   Steps listed per scenario (default 6, at most 10)
`;

/** A slow frame should not make a scenario take minutes. */
const MAX_SAMPLE_MS = 8_000;

interface Row {
  step: string;
  medianMs: number;
  p95Ms: number;
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { steps: { type: "string", default: "6" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  const steps = Number(values.steps);
  if (!Number.isInteger(steps) || steps < 0) {
    console.error(USAGE);
    return 2;
  }
  const server = await startAppServer({ appRoot: process.cwd() });
  // One page at a time: parallel pages would compete for the CPU being measured.
  const browser = await launchBrowser();
  try {
    for (const scenario of positionals.length > 0 ? positionals : DEFAULT_SCENARIOS) {
      const opened = await openApp(browser, server.url, { scenario });
      if (opened.banner === null || opened.banner.includes("unknown scenario")) {
        throw new Error(`scenario "${scenario}" was not applied`);
      }
      const { page } = opened;
      await page.keyboard.press("p");
      const overlay = page.getByTestId("performance-overlay");
      const deadline = Date.now() + MAX_SAMPLE_MS;
      let frames = 0;
      while (frames < FRAME_PROFILE_WINDOW && Date.now() < deadline) {
        await page.waitForTimeout(250);
        frames = Number(await overlay.getAttribute("data-frames"));
      }
      const rows = await overlay.locator("tbody tr").evaluateAll((elements): Row[] =>
        elements.map((element) => ({
          step: element.getAttribute("data-step") ?? "",
          medianMs: Number(element.children[1]?.textContent),
          p95Ms: Number(element.children[2]?.textContent),
        })),
      );
      console.log(`\n${scenario} (${frames} frames)`);
      for (const row of rows.slice(0, 2 + steps)) {
        console.log(`  ${row.step.padEnd(48)}${row.medianMs.toFixed(2).padStart(9)}${row.p95Ms.toFixed(2).padStart(9)}`);
      }
      await opened.close();
    }
    return 0;
  } finally {
    await browser.close();
    await server.close();
  }
}

process.exit(await main());
