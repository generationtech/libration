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
/** Starts the public server: `node server.mjs <directory of the built app>`. See docs/HOSTING.md. */

import { createSiteServer } from "./server";
import { readSettings } from "./settings";
import { readSiteFiles } from "./siteFiles";

async function main(): Promise<void> {
  const settings = readSettings(process.env);
  const files = await readSiteFiles(process.argv[2] ?? "dist");
  const server = createSiteServer({ settings, files, fetch });
  server.listen(settings.port, settings.host, () => {
    const { origin, port, lookupsWithoutKey, proxies, offersOpenSky } = settings;
    console.log(
      `Libration for ${origin} on port ${port}: ${lookupsWithoutKey} lookups a day without a key, ${proxies} proxies in front, OpenSky ${offersOpenSky ? "on" : "off"}.`,
    );
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      server.close();
      server.closeAllConnections();
    });
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
