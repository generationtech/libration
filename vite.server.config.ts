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

import { defineConfig } from "vite";

/** Joins the public server and what it needs into one file that Node runs without any packages. */
export default defineConfig({
  publicDir: false,
  build: {
    ssr: "tools/server/main.ts",
    outDir: "dist-server",
    target: "node24",
    rollupOptions: { output: { entryFileNames: "server.mjs" } },
  },
});
