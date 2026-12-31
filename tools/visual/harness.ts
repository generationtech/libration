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
 * Headless visual harness: serves the application with a private Vite dev server
 * and drives it in headless Chromium.
 *
 * Development tooling only. It observes the running application through the
 * same DEV `?scenario=` fixtures a person would open; it is not a second
 * renderer and nothing under `src/` imports it.
 *
 * Use it from `tools/visual/cli.ts` (`./dev shot`) for ordinary captures and
 * `tools/visual/baselines.ts` (`./dev baselines`) for the committed baselines, or
 * import it from a throwaway script when a check needs bespoke interaction.
 */

import { createServer as createNetServer } from "node:net";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { NO_EXTRAS_VARIABLE } from "../extras/extrasPlugin";

export const CANONICAL_VIEWPORT = { width: 1920, height: 1080 } as const;

export interface Viewport {
  width: number;
  height: number;
}

export interface AppServer {
  /** Base URL with trailing slash, reachable only from inside the container. */
  url: string;
  close(): Promise<void>;
}

async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createNetServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

/**
 * Start a private dev server for `appRoot` (the repository, or a git worktree
 * inside it). It never touches port 1420, has no file watcher and no HMR
 * socket, and keeps its dependency cache apart from the interactive server's,
 * so it can run while `./dev up` is serving.
 */
export async function startAppServer(options: {
  appRoot: string;
  /** Directory that owns `node_modules`; defaults to `appRoot`. */
  repoRoot?: string;
  cacheKey?: string;
}): Promise<AppServer> {
  const appRoot = path.resolve(options.appRoot);
  const repoRoot = path.resolve(options.repoRoot ?? appRoot);
  const port = await findFreePort();
  process.env[NO_EXTRAS_VARIABLE] = "1";
  const server: ViteDevServer = await createServer({
    root: appRoot,
    configFile: path.join(appRoot, "vite.config.ts"),
    cacheDir: path.join(repoRoot, "node_modules", `.vite-visual-${options.cacheKey ?? "tree"}`),
    logLevel: "warn",
    clearScreen: false,
    server: {
      host: "127.0.0.1",
      port,
      strictPort: true,
      hmr: false,
      watch: null,
      fs: { allow: [repoRoot] },
    },
  });
  await server.listen();
  return {
    url: `http://127.0.0.1:${port}/`,
    close: () => server.close(),
  };
}

export async function launchBrowser(): Promise<Browser> {
  return chromium.launch({ headless: true });
}

export interface PageDiagnostics {
  /** Uncaught exceptions thrown in the page. */
  pageErrors: string[];
  consoleErrors: string[];
  consoleWarnings: string[];
  failedRequests: string[];
}

export interface OpenedPage {
  page: Page;
  diagnostics: PageDiagnostics;
  /** Text of the DEV scenario banner, or null when no scenario is applied. */
  banner: string | null;
  /** False when the frame kept changing (for example live, unpaused time). */
  stable: boolean;
  /** The settled viewport frame, before any interaction. */
  frame: Buffer;
  close(): Promise<void>;
}

export interface OpenOptions {
  /** DEV visual scenario id. Omit for ordinary startup. */
  scenario?: string;
  /** Extra query parameters (scenario sub-parameters such as `eclipseStation`). */
  params?: Record<string, string>;
  viewport?: Viewport;
  deviceScaleFactor?: number;
}

export function buildAppUrl(baseUrl: string, options: OpenOptions): string {
  const url = new URL(baseUrl);
  if (options.scenario) {
    url.searchParams.set("scenario", options.scenario);
  }
  for (const [key, value] of Object.entries(options.params ?? {})) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

/** How long the frame must stay unchanged before it counts as settled. */
const SETTLE_QUIET_MS = 1500;

export interface SettledFrame {
  /** False when the frame kept changing (for example live, unpaused time). */
  stable: boolean;
  /** The last viewport frame seen, as PNG. */
  png: Buffer;
}

/**
 * Wait until viewport screenshots stay byte-identical for `SETTLE_QUIET_MS`,
 * and return the settled frame.
 *
 * Scenarios pause product time, so a settled page stops changing once fonts and
 * rasters have decoded. An unpaused clock never settles; the caller is told.
 *
 * Frames are read over CDP with fast PNG encoding: the same pixels as
 * `page.screenshot()` in about a third of the time.
 */
export async function settleFrame(
  page: Page,
  options: { attempts?: number; intervalMs?: number } = {},
): Promise<SettledFrame> {
  const attempts = options.attempts ?? 24;
  const intervalMs = options.intervalMs ?? 250;
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForLoadState("networkidle").catch(() => undefined);
  const cdp = await page.context().newCDPSession(page);
  const frame = async (): Promise<Buffer> => {
    const shot = await cdp.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
    return Buffer.from(shot.data, "base64");
  };
  try {
    let png = await frame();
    let unchangedSince = Date.now();
    for (let i = 1; i < attempts; i += 1) {
      await page.waitForTimeout(intervalMs);
      const current = await frame();
      if (!png.equals(current)) {
        png = current;
        unchangedSince = Date.now();
      } else if (Date.now() - unchangedSince >= SETTLE_QUIET_MS) {
        return { stable: true, png };
      }
    }
    return { stable: false, png };
  } finally {
    await cdp.detach();
  }
}

/** {@link settleFrame} for callers that only need to know whether it settled. */
export async function settle(page: Page, options: { attempts?: number; intervalMs?: number } = {}): Promise<boolean> {
  return (await settleFrame(page, options)).stable;
}

/**
 * Open the application in a fresh browser context sized before navigation, so
 * the canvas initializes at the requested viewport.
 */
export async function openApp(browser: Browser, baseUrl: string, options: OpenOptions = {}): Promise<OpenedPage> {
  const viewport = options.viewport ?? CANONICAL_VIEWPORT;
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: options.deviceScaleFactor ?? 1,
    // Fixed so local wall-time formatting cannot vary with the host.
    timezoneId: "UTC",
    locale: "en-US",
  });
  const page = await context.newPage();
  const diagnostics: PageDiagnostics = {
    pageErrors: [],
    consoleErrors: [],
    consoleWarnings: [],
    failedRequests: [],
  };
  page.on("pageerror", (error) => diagnostics.pageErrors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") diagnostics.consoleErrors.push(message.text());
    if (message.type() === "warning") diagnostics.consoleWarnings.push(message.text());
  });
  page.on("requestfailed", (request) => {
    diagnostics.failedRequests.push(`${request.method()} ${request.url()} — ${request.failure()?.errorText ?? "failed"}`);
  });

  const url = buildAppUrl(baseUrl, options);
  const mounted = async (timeoutMs: number): Promise<boolean> =>
    page
      .waitForSelector("canvas.render-canvas", { state: "attached", timeout: timeoutMs })
      .then(() => true)
      .catch(() => false);
  await page.goto(url, { waitUntil: "load" });
  if (!(await mounted(15_000))) {
    const firstAttempt = JSON.stringify(diagnostics, null, 2);
    diagnostics.pageErrors.length = 0;
    diagnostics.consoleErrors.length = 0;
    diagnostics.consoleWarnings.length = 0;
    diagnostics.failedRequests.length = 0;
    console.error(`harness: ${url} did not mount; reloading once. First attempt:\n${firstAttempt}`);
    await page.reload({ waitUntil: "load" });
    if (!(await mounted(30_000))) {
      await context.close();
      throw new Error(`Application did not mount at ${url}:\n${JSON.stringify(diagnostics, null, 2)}`);
    }
  }
  // A blinking caret in a focused field would keep the frame from settling, and the toolbar fades
  // away when idle, which would make a capture depend on how long it took.
  await page.addStyleTag({
    content: "* { caret-color: transparent !important; } .scene-controls, .side-panel--passing { opacity: 1 !important; pointer-events: auto !important; }",
  });
  const settled = await settleFrame(page);
  const bannerLocator = page.locator(".visual-scenario-banner").first();
  const banner = (await bannerLocator.count()) > 0 ? ((await bannerLocator.textContent()) ?? "").trim() : null;

  return {
    page,
    diagnostics,
    banner,
    stable: settled.stable,
    frame: settled.png,
    close: () => context.close(),
  };
}

export interface ShotOptions {
  /** Capture only the render canvas, without DOM overlays. */
  canvasOnly?: boolean;
  /** Hide the DEV banner and the toolbar. */
  hideOverlays?: boolean;
  /** Clip rectangle in CSS pixels. Ignored with `canvasOnly`. */
  clip?: { x: number; y: number; width: number; height: number };
}

const HIDE_OVERLAYS_CSS = `
  .visual-scenario-banner,
  .scene-controls { visibility: hidden !important; }
`;

export async function capture(page: Page, filePath: string, options: ShotOptions = {}): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const style = options.hideOverlays ? await page.addStyleTag({ content: HIDE_OVERLAYS_CSS }) : null;
  try {
    if (options.canvasOnly) {
      await page.locator("canvas.render-canvas").screenshot({ path: filePath });
    } else {
      await page.screenshot({ path: filePath, clip: options.clip });
    }
  } finally {
    await style?.evaluate((node) => (node as Element).remove());
  }
}

/** Scenario ids, read from the registry source so the two cannot drift. */
export async function readScenarioIds(appRoot: string): Promise<string[]> {
  const source = await readFile(path.join(appRoot, "src", "dev", "visualScenarios.ts"), "utf8");
  const match = /VISUAL_SCENARIO_IDS\s*=\s*\[([\s\S]*?)\]\s*as const/.exec(source);
  if (!match) {
    throw new Error("VISUAL_SCENARIO_IDS not found in src/dev/visualScenarios.ts");
  }
  return [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}
