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
/** The files of the built app. Only what is there when the server starts can ever be served. */

import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { pipeline } from "node:stream";
import { promisify } from "node:util";
import { gzip } from "node:zlib";

const TYPES: Readonly<Record<string, { readonly type: string; readonly shrinks?: true }>> = {
  ".html": { type: "text/html; charset=utf-8", shrinks: true },
  ".js": { type: "text/javascript; charset=utf-8", shrinks: true },
  ".css": { type: "text/css; charset=utf-8", shrinks: true },
  ".svg": { type: "image/svg+xml", shrinks: true },
  ".bin": { type: "application/octet-stream", shrinks: true },
  ".ttf": { type: "font/ttf", shrinks: true },
  ".otf": { type: "font/otf", shrinks: true },
  ".txt": { type: "text/plain; charset=utf-8", shrinks: true },
  ".jpg": { type: "image/jpeg" },
  ".webp": { type: "image/webp" },
};

/** The build puts a hash of the content in the names of these files, so they never change. */
const HASHED = "/assets/";

type SiteFile = {
  readonly path: string;
  readonly headers: Readonly<Record<string, string | number>>;
  readonly etag: string;
  /** Present when the file is sent smaller to browsers that accept it. */
  readonly gzipped?: Buffer;
};

export type SiteFiles = ReadonlyMap<string, SiteFile>;

export async function readSiteFiles(directory: string): Promise<SiteFiles> {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const files = new Map<string, SiteFile>();
  await Promise.all(
    entries.map(async (entry) => {
      const kind = TYPES[extname(entry.name).toLowerCase()];
      if (!entry.isFile() || !kind) {
        return;
      }
      const path = join(entry.parentPath, entry.name);
      const url = `/${relative(directory, path).split(sep).join("/")}`;
      const content = await readFile(path);
      files.set(url, {
        path,
        etag: `"${createHash("sha256").update(content).digest("base64url").slice(0, 27)}"`,
        headers: {
          "content-type": kind.type,
          "content-length": (await stat(path)).size,
          "cache-control": url.startsWith(HASHED)
            ? "public, max-age=31536000, immutable"
            : url.endsWith(".html")
              ? "no-cache"
              : "public, max-age=86400",
        },
        ...(kind.shrinks ? { gzipped: await promisify(gzip)(content) } : {}),
      });
    }),
  );
  const start = files.get("/index.html");
  if (!start) {
    throw new Error(`There is no built app in ${directory}`);
  }
  return files.set("/", start);
}

export function sendSiteFile(
  files: SiteFiles,
  request: IncomingMessage,
  response: ServerResponse,
): void {
  const isHead = request.method === "HEAD";
  if (request.method !== "GET" && !isHead) {
    response.writeHead(405, { allow: "GET, HEAD" }).end();
    return;
  }
  const file = files.get(pathOf(request.url ?? "/"));
  if (!file) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
    return;
  }
  const acceptsGzip = /\bgzip\b/.test(String(request.headers["accept-encoding"] ?? ""));
  const small = acceptsGzip ? file.gzipped : undefined;
  const headers = {
    ...file.headers,
    ...(file.gzipped ? { vary: "accept-encoding" } : {}),
    ...(small ? { "content-encoding": "gzip", "content-length": small.length } : {}),
    // A tag names the bytes that are sent, and the smaller ones are others.
    etag: small ? file.etag.replace(/"$/, '-gzip"') : file.etag,
  };
  if (request.headers["if-none-match"] === headers.etag) {
    const { "content-length": _none, ...unchanged } = headers;
    response.writeHead(304, unchanged).end();
    return;
  }
  response.writeHead(200, headers);
  if (isHead) {
    response.end();
  } else if (small) {
    response.end(small);
  } else {
    pipeline(createReadStream(file.path), response, () => undefined);
  }
}

function pathOf(url: string): string {
  try {
    return decodeURIComponent(url.split("?")[0]!);
  } catch {
    return "";
  }
}
