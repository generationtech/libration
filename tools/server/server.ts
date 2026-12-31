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
 * Serves the built app and its relay to the public (ADR 0058). It keeps nothing about visitors:
 * counts and answers are in memory, and no address or question is written anywhere.
 */

import { createServer, type Server } from "node:http";
import type { Fetch } from "../relay/providerAnswer";
import { createRelay } from "../relay/relay";
import { relayMiddleware } from "../relay/relayMiddleware";
import { securityHeaders } from "./securityHeaders";
import type { ServerSettings } from "./settings";
import { sendSiteFile, type SiteFiles } from "./siteFiles";
import { visitorOf } from "./visitorOf";

const REQUEST_TIMEOUT_MS = 30_000;

export function createSiteServer(options: {
  readonly settings: Pick<ServerSettings, "origin" | "lookupsWithoutKey" | "proxies" | "offersOpenSky">;
  readonly files: SiteFiles;
  readonly fetch: Fetch;
  readonly warn?: (message: string) => void;
}): Server {
  const { settings, files, fetch, warn = console.warn } = options;
  const { origin, lookupsWithoutKey, proxies, offersOpenSky } = settings;
  const site = { origin, lookupsWithoutKey, offersOpenSky };
  const relay = relayMiddleware(createRelay({ fetch, site }), (request) => visitorOf(request, proxies));
  const safe = securityHeaders(origin);
  let hasWarned = proxies > 0;

  const server = createServer((request, response) => {
    if (!hasWarned && request.headers["x-forwarded-for"] !== undefined) {
      hasWarned = true;
      warn("Requests come through a proxy, so all visitors look like one. Set LIBRATION_PROXIES.");
    }
    for (const [name, value] of Object.entries(safe)) {
      response.setHeader(name, value);
    }
    relay(request, response, () => sendSiteFile(files, request, response));
  });
  server.requestTimeout = REQUEST_TIMEOUT_MS;
  server.headersTimeout = REQUEST_TIMEOUT_MS;
  return server;
}
