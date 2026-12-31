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
/** Connects the relay to a Node HTTP server; as a Vite plugin, to the dev server and the preview. */

import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { RELAY_PATH } from "../../src/relay/relayApi";
import { createKeyStore } from "./keyStore";
import { createRelay, type Relay } from "./relay";

const MAX_BODY_BYTES = 10_000;

export function relayPlugin(): Plugin {
  let middleware: ReturnType<typeof relayMiddleware> | undefined;
  const connect = (server: { middlewares: { use(handler: RelayMiddleware): unknown } }) => {
    middleware ??= relayMiddleware(createRelay({ keys: createKeyStore(), fetch }));
    server.middlewares.use(middleware);
  };
  return { name: "libration-relay", configureServer: connect, configurePreviewServer: connect };
}

export type RelayMiddleware = (
  request: IncomingMessage,
  response: ServerResponse,
  next: () => void,
) => void;

export function relayMiddleware(relay: Relay): RelayMiddleware {
  return (request, response, next) => {
    const url = request.url ?? "";
    if (!url.startsWith(`${RELAY_PATH}/`)) {
      next();
      return;
    }
    void readBody(request)
      .then((body) => relay({ method: request.method ?? "GET", url, headers: request.headers, body }))
      .then((answer) => {
        response.writeHead(answer.status, {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        });
        response.end(JSON.stringify(answer.body));
      })
      .catch(() => response.destroy());
  };
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new Error("The request is too large.");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}
