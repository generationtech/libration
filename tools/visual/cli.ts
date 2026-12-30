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
 * `./dev shot` — capture DEV visual scenarios in headless Chromium, optionally
 * interact first, and optionally pixel-diff against earlier captures.
 *
 * Procedure and judgement: docs/VISUAL_VERIFICATION.md.
 */

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Browser, Page } from "playwright";
import {
  CANONICAL_VIEWPORT,
  capture,
  launchBrowser,
  openApp,
  readScenarioIds,
  settle,
  startAppServer,
  type ShotOptions,
  type Viewport,
} from "./harness";
import { decodeCapture } from "./baselineStore";
import { diffRgba } from "./pngDiff";

const HELP = `Usage: ./dev shot [scenario...] [options]

Captures PNG screenshots of the running application in headless Chromium.
With no scenario and no --all, captures ordinary startup as "plain".

Selection
  <scenario...>         DEV scenario ids (see --list)
  --all                 Every registered scenario
  --list                Print scenario ids and exit
  --param k=v           Extra query parameter, repeatable (e.g. eclipseStation=ge)
  --ref <git-ref>       Capture that commit instead of the working tree

Capture
  --out <dir>           Output directory (default .artifacts/visual/shots)
  --name <stem>         File stem; only with a single scenario
  --viewport <WxH>      Default ${CANONICAL_VIEWPORT.width}x${CANONICAL_VIEWPORT.height}
  --dpr <n>             Device scale factor (default 1)
  --canvas              Capture the render canvas only, without DOM overlays
  --hide-overlays       Hide DEV banner, tracking controls, Reset view, Config launcher
  --jobs <n>            Parallel browsers (default 6)

Interaction, applied in order before the final capture; repeatable
  --do key:<Key>                    Press a key (c, Escape, ArrowLeft, ...)
  --do click:<selector>             Playwright selector, e.g. click:text=Layers
  --do click:@x,y                   Click at CSS-pixel coordinates
  --do hover:<selector> | hover:@x,y
  --do wheel:@x,y,deltaY            Wheel at a point (negative deltaY zooms in)
  --do drag:@x1,y1>x2,y2            Pointer drag
  --do select:<selector>=<value>    Choose a <select> option by value or label
  --do fill:<selector>=<text>       Type into an input
  --do check:<selector> | uncheck:<selector>
  --do wait:<ms>
  --do shot:<stem>                  Intermediate capture after settling
  --do eval:<expression>            Print the JSON result of a page expression

Comparison
  --compare <dir>       Diff each capture against the same-named PNG in <dir>
  --diff-out <dir>      Where diff images go (default <out>-diff)
  --tolerance <n>       Per-channel difference ignored, 0-255 (default 0)
  --fail-on-diff        Exit non-zero when any capture differs

Exit status is non-zero on an unknown scenario or an uncaught page error.
`;

interface Options {
  scenarios: string[];
  all: boolean;
  list: boolean;
  params: Record<string, string>;
  ref: string | null;
  out: string;
  name: string | null;
  viewport: Viewport;
  dpr: number;
  canvasOnly: boolean;
  hideOverlays: boolean;
  jobs: number;
  actions: string[];
  compare: string | null;
  diffOut: string | null;
  tolerance: number;
  failOnDiff: boolean;
}

function fail(message: string): never {
  console.error(`shot: ${message}`);
  process.exit(2);
}

function parseArgs(argv: string[]): Options {
  const options: Options = {
    scenarios: [],
    all: false,
    list: false,
    params: {},
    ref: null,
    out: ".artifacts/visual/shots",
    name: null,
    viewport: { ...CANONICAL_VIEWPORT },
    dpr: 1,
    canvasOnly: false,
    hideOverlays: false,
    jobs: 6,
    actions: [],
    compare: null,
    diffOut: null,
    tolerance: 0,
    failOnDiff: false,
  };
  const value = (flag: string, index: number): string => {
    const next = argv[index];
    if (next === undefined) fail(`${flag} needs a value`);
    return next;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    switch (arg) {
      case "-h":
      case "--help":
        process.stdout.write(HELP);
        process.exit(0);
        break;
      case "--all":
        options.all = true;
        break;
      case "--list":
        options.list = true;
        break;
      case "--canvas":
        options.canvasOnly = true;
        break;
      case "--hide-overlays":
        options.hideOverlays = true;
        break;
      case "--fail-on-diff":
        options.failOnDiff = true;
        break;
      case "--param": {
        const pair = value(arg, (i += 1));
        const eq = pair.indexOf("=");
        if (eq < 1) fail(`--param expects k=v, got "${pair}"`);
        options.params[pair.slice(0, eq)] = pair.slice(eq + 1);
        break;
      }
      case "--ref":
        options.ref = value(arg, (i += 1));
        break;
      case "--out":
        options.out = value(arg, (i += 1));
        break;
      case "--name":
        options.name = value(arg, (i += 1));
        break;
      case "--viewport": {
        const match = /^(\d+)x(\d+)$/.exec(value(arg, (i += 1)));
        if (!match) fail("--viewport expects WxH, e.g. 1920x1080");
        options.viewport = { width: Number(match[1]), height: Number(match[2]) };
        break;
      }
      case "--dpr":
        options.dpr = Number(value(arg, (i += 1)));
        break;
      case "--jobs":
        options.jobs = Math.max(1, Number(value(arg, (i += 1))));
        break;
      case "--do":
        options.actions.push(value(arg, (i += 1)));
        break;
      case "--compare":
        options.compare = value(arg, (i += 1));
        break;
      case "--diff-out":
        options.diffOut = value(arg, (i += 1));
        break;
      case "--tolerance":
        options.tolerance = Number(value(arg, (i += 1)));
        break;
      default:
        if (arg.startsWith("-")) fail(`unknown option ${arg} (see --help)`);
        options.scenarios.push(arg);
    }
  }
  return options;
}

function parsePoint(text: string): { x: number; y: number } {
  const match = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(text);
  if (!match) fail(`expected x,y but got "${text}"`);
  return { x: Number(match[1]), y: Number(match[2]) };
}

function splitAssignment(text: string, verb: string): [string, string] {
  const eq = text.lastIndexOf("=");
  if (eq < 1) fail(`${verb} expects <selector>=<value>, got "${text}"`);
  return [text.slice(0, eq), text.slice(eq + 1)];
}

async function runAction(page: Page, action: string, shotPath: (stem: string) => string, shot: ShotOptions): Promise<void> {
  const colon = action.indexOf(":");
  if (colon < 1) fail(`--do expects verb:argument, got "${action}"`);
  const verb = action.slice(0, colon);
  const arg = action.slice(colon + 1);
  switch (verb) {
    case "key":
      await page.keyboard.press(arg);
      break;
    case "click":
      if (arg.startsWith("@")) {
        const p = parsePoint(arg.slice(1));
        await page.mouse.click(p.x, p.y);
      } else {
        await page.locator(arg).first().click();
      }
      break;
    case "hover":
      if (arg.startsWith("@")) {
        const p = parsePoint(arg.slice(1));
        await page.mouse.move(p.x, p.y);
      } else {
        await page.locator(arg).first().hover();
      }
      break;
    case "wheel": {
      const match = /^@(.+),(-?\d+(?:\.\d+)?)$/.exec(arg);
      if (!match) fail(`wheel expects @x,y,deltaY, got "${arg}"`);
      const p = parsePoint(match[1] as string);
      await page.mouse.move(p.x, p.y);
      await page.mouse.wheel(0, Number(match[2]));
      break;
    }
    case "drag": {
      const [from, to] = arg.replace(/^@/, "").split(">");
      if (!from || !to) fail(`drag expects @x1,y1>x2,y2, got "${arg}"`);
      const a = parsePoint(from);
      const b = parsePoint(to);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 12 });
      await page.mouse.up();
      break;
    }
    case "select": {
      const [selector, choice] = splitAssignment(arg, verb);
      const locator = page.locator(selector).first();
      await locator.selectOption(choice).catch(() => locator.selectOption({ label: choice }));
      break;
    }
    case "fill": {
      const [selector, text] = splitAssignment(arg, verb);
      await page.locator(selector).first().fill(text);
      break;
    }
    case "check":
      await page.locator(arg).first().check();
      break;
    case "uncheck":
      await page.locator(arg).first().uncheck();
      break;
    case "wait":
      await page.waitForTimeout(Number(arg));
      break;
    case "shot":
      await settle(page);
      await capture(page, shotPath(arg), shot);
      console.log(`  wrote ${shotPath(arg)}`);
      break;
    case "eval": {
      const result: unknown = await page.evaluate(arg);
      console.log(`  eval ${arg} => ${JSON.stringify(result)}`);
      break;
    }
    default:
      fail(`unknown --do verb "${verb}"`);
  }
}

interface CaptureReport {
  name: string;
  file: string;
  banner: string | null;
  stable: boolean;
  unknownScenario: boolean;
  pageErrors: string[];
  consoleErrors: string[];
  failedRequests: string[];
  diff: string | null;
  differs: boolean;
}

function git(repoRoot: string, args: string[]): string {
  return execFileSync("git", ["-C", repoRoot, ...args], { encoding: "utf8" }).trim();
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const repoRoot = process.cwd();

  let appRoot = repoRoot;
  let worktree: string | null = null;
  if (options.ref) {
    const key = options.ref.replace(/[^A-Za-z0-9._-]+/g, "_");
    worktree = path.join(repoRoot, ".artifacts", "worktrees", key);
    if (existsSync(worktree)) git(repoRoot, ["worktree", "remove", "--force", worktree]);
    await mkdir(path.dirname(worktree), { recursive: true });
    git(repoRoot, ["worktree", "add", "--detach", "--force", worktree, options.ref]);
    appRoot = worktree;
    console.log(`shot: serving ${options.ref} (${git(worktree, ["rev-parse", "--short", "HEAD"])})`);
  }

  const cleanupWorktree = async (): Promise<void> => {
    if (!worktree) return;
    try {
      git(repoRoot, ["worktree", "remove", "--force", worktree]);
    } catch {
      await rm(worktree, { recursive: true, force: true });
      git(repoRoot, ["worktree", "prune"]);
    }
  };

  let exitCode = 0;
  try {
    const known = await readScenarioIds(appRoot);
    if (options.list) {
      console.log(known.join("\n"));
      return;
    }
    const requested = options.all ? known : options.scenarios;
    for (const id of requested) {
      if (!known.includes(id)) fail(`unknown scenario "${id}" (see ./dev shot --list)`);
    }
    if (options.name && requested.length > 1) fail("--name needs a single scenario");
    // An empty request is ordinary startup: no scenario, persisted or factory config.
    const targets: (string | null)[] = requested.length > 0 ? requested : [null];

    const outDir = path.resolve(repoRoot, options.out);
    const diffDir = path.resolve(repoRoot, options.diffOut ?? `${options.out}-diff`);
    const compareDir = options.compare ? path.resolve(repoRoot, options.compare) : null;
    const shot: ShotOptions = { canvasOnly: options.canvasOnly, hideOverlays: options.hideOverlays };

    const server = await startAppServer({ appRoot, repoRoot, cacheKey: worktree ? "ref" : "tree" });
    const reports: CaptureReport[] = [];
    try {
      let next = 0;
      const capturePages = async (browser: Browser): Promise<void> => {
        for (;;) {
          const index = next;
          next += 1;
          if (index >= targets.length) return;
          const scenario = targets[index] ?? null;
          const name = options.name ?? scenario ?? "plain";
          const file = path.join(outDir, `${name}.png`);
          const opened = await openApp(browser, server.url, {
            scenario: scenario ?? undefined,
            params: options.params,
            viewport: options.viewport,
            deviceScaleFactor: options.dpr,
          });
          try {
            for (const action of options.actions) {
              await runAction(opened.page, action, (stem) => path.join(outDir, `${stem}.png`), shot);
            }
            const stable = options.actions.length > 0 ? await settle(opened.page) : opened.stable;
            await capture(opened.page, file, shot);

            const report: CaptureReport = {
              name,
              file: path.relative(repoRoot, file),
              banner: opened.banner,
              stable,
              unknownScenario: (await opened.page.locator(".visual-scenario-banner--error").count()) > 0,
              pageErrors: opened.diagnostics.pageErrors,
              consoleErrors: opened.diagnostics.consoleErrors,
              failedRequests: opened.diagnostics.failedRequests,
              diff: null,
              differs: false,
            };

            if (compareDir) {
              const basePath = path.join(compareDir, `${name}.png`);
              if (!existsSync(basePath)) {
                report.diff = "no baseline";
              } else {
                const result = diffRgba(
                  await decodeCapture(await readFile(basePath)),
                  await decodeCapture(await readFile(file)),
                  options.tolerance,
                );
                if (!result.comparable) {
                  report.differs = true;
                  report.diff = `size ${result.width}x${result.height} -> ${result.otherWidth}x${result.otherHeight}`;
                } else if (result.differingPixels === 0) {
                  report.diff = "identical";
                } else {
                  report.differs = true;
                  const b = result.bounds;
                  const diffPath = path.join(diffDir, `${name}.png`);
                  await mkdir(diffDir, { recursive: true });
                  if (result.diffPng) await writeFile(diffPath, result.diffPng);
                  report.diff =
                    `${result.differingPixels} px (${(result.differingFraction * 100).toFixed(3)}%), ` +
                    `max delta ${result.maxChannelDelta}, ` +
                    `box ${b ? `${b.x},${b.y} ${b.width}x${b.height}` : "-"} -> ${path.relative(repoRoot, diffPath)}`;
                }
              }
            }
            reports.push(report);
          } finally {
            await opened.close();
          }
        }
      };
      // One browser each: pages in a shared browser wait on a single compositor.
      const worker = async (): Promise<void> => {
        const browser = await launchBrowser();
        try {
          await capturePages(browser);
        } finally {
          await browser.close();
        }
      };
      await Promise.all(Array.from({ length: Math.min(options.jobs, targets.length) }, worker));
    } finally {
      await server.close();
    }

    reports.sort((a, b) => a.name.localeCompare(b.name));
    for (const r of reports) {
      const notes: string[] = [];
      if (r.unknownScenario) notes.push("UNKNOWN SCENARIO");
      if (!r.stable) notes.push("frame did not settle");
      if (r.pageErrors.length > 0) notes.push(`${r.pageErrors.length} page error(s)`);
      if (r.consoleErrors.length > 0) notes.push(`${r.consoleErrors.length} console error(s)`);
      if (r.failedRequests.length > 0) notes.push(`${r.failedRequests.length} failed request(s)`);
      console.log(`${r.file}${r.diff ? `  [${r.diff}]` : ""}${notes.length > 0 ? `  !! ${notes.join("; ")}` : ""}`);
      if (r.banner) console.log(`    ${r.banner}`);
      for (const line of [...r.pageErrors, ...r.consoleErrors, ...r.failedRequests].slice(0, 6)) {
        console.log(`    ${line.split("\n")[0]}`);
      }
    }
    if (compareDir) {
      const differing = reports.filter((r) => r.differs).length;
      console.log(`shot: ${reports.length - differing}/${reports.length} match ${path.relative(repoRoot, compareDir)}`);
      if (options.failOnDiff && differing > 0) exitCode = 1;
    }
    if (reports.some((r) => r.unknownScenario || r.pageErrors.length > 0)) exitCode = 1;
  } finally {
    await cleanupWorktree();
  }
  process.exit(exitCode);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
