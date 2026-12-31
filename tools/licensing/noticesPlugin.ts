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

import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { NOTICES_PATH } from "../../src/licensing/register";
import { noticesText, packageFolderOf, packageNotice } from "./notices";

const LICENSE_PATH = "/LICENSE.txt";

/**
 * Puts the notices and our own licence into the build, and stops the build when it holds a package that we may not
 * pass on. The dev server answers with the packages that `package.json` names.
 */
export function noticesPlugin(): Plugin {
  let sourceUrl: string | undefined;
  return {
    name: "libration-notices",
    configResolved(config) {
      sourceUrl = config.env.VITE_SOURCE_URL as string | undefined;
    },
    generateBundle(_options, bundle) {
      const folders = Object.values(bundle)
        .flatMap((file) => (file.type === "chunk" ? file.moduleIds : []))
        .flatMap((id) => packageFolderOf(id) ?? []);
      const source = noticesText([...new Set(folders)].map(packageNotice), sourceUrl);
      this.emitFile({ type: "asset", fileName: NOTICES_PATH.slice(1), source });
      this.emitFile({ type: "asset", fileName: LICENSE_PATH.slice(1), source: readFileSync("LICENSE", "utf8") });
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split("?")[0];
        if (path !== NOTICES_PATH && path !== LICENSE_PATH) {
          next();
          return;
        }
        const { dependencies } = JSON.parse(readFileSync("package.json", "utf8")) as {
          dependencies: Record<string, string>;
        };
        response.setHeader("content-type", "text/plain; charset=utf-8");
        response.end(
          path === LICENSE_PATH
            ? readFileSync("LICENSE", "utf8")
            : noticesText(
                Object.keys(dependencies)
                  .filter((name) => !name.startsWith("@tauri-apps/"))
                  .map((name) => packageNotice(`node_modules/${name}`)),
                sourceUrl,
              ),
        );
      });
    },
  };
}
