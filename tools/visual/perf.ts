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
import type { Browser, Page } from "playwright";
import { launchBrowser, openApp, startAppServer } from "./harness";

const DEFAULT_SCENARIOS = ["baseline", "night", "solar-eclipse-2017", "clouds", "milky-way", "planetary-objects"];

/** Fast enough that product time passes a full second, and so rebuilds illumination, every frame. */
const PLAYBACK_SPEED = 120;

/**
 * The frame budget: the most main-thread work, in ms, the median frame may take.
 *
 * With time still or live, 10 leaves the browser the rest of a 60 Hz frame. Playback
 * rebuilds the illumination raster every frame and does not reach 60 Hz; its limits
 * only keep it from getting slower.
 */
const BUDGET = [
  { scenario: "baseline", play: false, maxMedianWorkMs: 10 },
  { scenario: "milky-way", play: false, maxMedianWorkMs: 10 },
  { scenario: "zoomed", play: false, maxMedianWorkMs: 15 },
  { scenario: "live-aircraft", play: false, maxMedianWorkMs: 10 },
  { scenario: "wind", play: false, maxMedianWorkMs: 18 },
  { scenario: "sea-currents", play: false, maxMedianWorkMs: 20 },
  { scenario: "baseline", play: true, maxMedianWorkMs: 45 },
  { scenario: "solar-eclipse-2017", play: true, maxMedianWorkMs: 70 },
];

const USAGE = `Usage: ./dev perf [scenario...] [--play] [--steps N]
       ./dev perf --check

Prints median and 95th-percentile times in ms for each scenario
(default: ${DEFAULT_SCENARIOS.join(", ")}).
Run it with nothing else busy on the machine.

  --play      Play Demo time at ${PLAYBACK_SPEED}x instead of holding it still
  --steps N   Steps listed per scenario (default 6, at most 10)
  --check     Compare a fixed set of scenarios with the frame budget
`;

/** Enough for a steady median: about three seconds in headless Chromium. */
const SAMPLE_FRAMES = 60;

/** A slow frame should not make a scenario take minutes. */
const MAX_SAMPLE_MS = 8_000;

interface Row {
  step: string;
  medianMs: number;
  p95Ms: number;
}

interface Sample {
  frames: number;
  rows: Row[];
}

async function startPlayback(page: Page): Promise<void> {
  await page.keyboard.press("c");
  await page.getByRole("tab", { name: "Data", exact: true }).click();
  await page.getByLabel("Playback speed").fill(String(PLAYBACK_SPEED));
  await page.getByRole("button", { name: "Resume demo playback" }).click();
  await page.getByRole("button", { name: "Pause demo playback" }).waitFor();
  await page.keyboard.press("Escape");
}

async function sampleFrames(browser: Browser, url: string, scenario: string, play: boolean): Promise<Sample> {
  const opened = await openApp(browser, url, { scenario });
  try {
    if (opened.banner === null || opened.banner.includes("unknown scenario")) {
      throw new Error(`scenario "${scenario}" was not applied`);
    }
    const { page } = opened;
    if (play) {
      await startPlayback(page);
    }
    await page.keyboard.press("p");
    const overlay = page.getByTestId("performance-overlay");
    const deadline = Date.now() + MAX_SAMPLE_MS;
    let frames = 0;
    while (frames < SAMPLE_FRAMES && Date.now() < deadline) {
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
    return { frames, rows };
  } finally {
    await opened.close();
  }
}

function workMs({ rows, frames }: Sample): number {
  const work = rows.find((row) => row.step === "frame work");
  if (!work || !Number.isFinite(work.medianMs) || frames === 0) {
    throw new Error("the performance overlay reported no frame work");
  }
  return work.medianMs;
}

async function checkBudget(browser: Browser, url: string): Promise<number> {
  let over = 0;
  for (const { scenario, play, maxMedianWorkMs } of BUDGET) {
    let measuredMs = workMs(await sampleFrames(browser, url, scenario, play));
    if (measuredMs > maxMedianWorkMs) {
      // Something else may have been busy; a real regression is still there the second time.
      measuredMs = Math.min(measuredMs, workMs(await sampleFrames(browser, url, scenario, play)));
    }
    const isOver = measuredMs > maxMedianWorkMs;
    over += isOver ? 1 : 0;
    const name = `${scenario}${play ? " (playing)" : ""}`;
    console.log(`${isOver ? "FAIL" : "ok  "} ${name}: ${measuredMs.toFixed(1)} ms of ${maxMedianWorkMs}`);
  }
  console.log(`frame budget: ${BUDGET.length - over}/${BUDGET.length} within budget`);
  return over === 0 ? 0 : 1;
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      steps: { type: "string", default: "6" },
      play: { type: "boolean", default: false },
      check: { type: "boolean", default: false },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  const steps = Number(values.steps);
  if (!Number.isInteger(steps) || steps < 0 || (values.check && positionals.length > 0)) {
    console.error(USAGE);
    return 2;
  }
  const server = await startAppServer({ appRoot: process.cwd() });
  // One page at a time: parallel pages would compete for the CPU being measured.
  const browser = await launchBrowser();
  try {
    if (values.check) {
      return await checkBudget(browser, server.url);
    }
    for (const scenario of positionals.length > 0 ? positionals : DEFAULT_SCENARIOS) {
      const { frames, rows } = await sampleFrames(browser, server.url, scenario, values.play);
      console.log(`\n${scenario}${values.play ? " (playing)" : ""} (${frames} frames)`);
      for (const row of rows.slice(0, 2 + steps)) {
        console.log(`  ${row.step.padEnd(48)}${row.medianMs.toFixed(2).padStart(9)}${row.p95Ms.toFixed(2).padStart(9)}`);
      }
    }
    return 0;
  } finally {
    await browser.close();
    await server.close();
  }
}

process.exit(await main());
