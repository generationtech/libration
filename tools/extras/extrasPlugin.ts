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
 * Lets the dev server and the preview, which are for one household, use the fonts in the `extras` folder. It does
 * nothing in a build, and the public server does not know it: those fonts are not ours to pass on.
 */

import { readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import type { Plugin } from "vite";
import { EXTRAS_FONT_PATH, EXTRAS_META } from "../../src/userFonts/extrasFolder";
import type { UserFontId } from "../../src/userFonts/userFontSlots";
import { EXTRAS_FOLDER, extrasFonts } from "./extrasFonts";

/** Set for the committed screenshots, which must be the same with and without extras. */
export const NO_EXTRAS_VARIABLE = "LIBRATION_NO_EXTRAS";

export function extrasPlugin(folder = EXTRAS_FOLDER): Plugin {
  return {
    name: "libration-extras",
    apply: (_config, { command }) => command === "serve" && process.env[NO_EXTRAS_VARIABLE] === undefined,
    transformIndexHtml: (html) => withExtras(html, folder),
    configureServer(server) {
      server.middlewares.use((request, response, next) => answerFont(folder, request, response, next));
    },
    configurePreviewServer(server) {
      const page = join(server.config.root, server.config.build.outDir, "index.html");
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split("?")[0];
        if (path !== "/" && path !== "/index.html") {
          answerFont(folder, request, response, next);
          return;
        }
        response.setHeader("content-type", "text/html; charset=utf-8");
        response.setHeader("cache-control", "no-cache");
        response.end(withExtras(readFileSync(page, "utf8"), folder));
      });
    },
  };
}

/** Names the fonts in the page, so that a page without any asks for nothing. */
export function withExtras(html: string, folder: string): string {
  const ids = [...extrasFonts(folder).fonts.keys()];
  return ids.length === 0
    ? html
    : html.replace("</head>", `  <meta name="${EXTRAS_META}" content="${ids.join(" ")}" />\n  </head>`);
}

function answerFont(folder: string, request: IncomingMessage, response: ServerResponse, next: () => void): void {
  const path = request.url?.split("?")[0] ?? "";
  if (!path.startsWith(EXTRAS_FONT_PATH)) {
    next();
    return;
  }
  const font = extrasFonts(folder).fonts.get(path.slice(EXTRAS_FONT_PATH.length) as UserFontId);
  response.statusCode = font === undefined ? 404 : 200;
  response.setHeader("cache-control", "no-cache");
  response.setHeader("content-type", font === undefined ? "text/plain" : "application/octet-stream");
  response.end(font);
}
