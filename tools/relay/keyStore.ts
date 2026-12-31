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
/** The user's keys, in a file that only the user can read. */

import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { FlightProviderId } from "../../src/relay/relayApi";
import { RelayError } from "./providerAnswer";

export type KeyStore = {
  apiKey(provider: FlightProviderId): Promise<string | null>;
  setApiKey(provider: FlightProviderId, apiKey: string | null): Promise<void>;
};

/** What a provider needs differs: some have one key, some a name and a secret. */
type KeyFile = Record<string, { readonly apiKey?: unknown } | undefined>;

export function defaultKeyFilePath(): string {
  const directory = process.env.LIBRATION_CONFIG_DIR || join(homedir(), ".config", "libration");
  return join(directory, "provider-keys.json");
}

export function createKeyStore(path: string = defaultKeyFilePath()): KeyStore {
  let writing: Promise<unknown> = Promise.resolve();
  return {
    async apiKey(provider) {
      const key = (await read(path))[provider]?.apiKey;
      return typeof key === "string" && key !== "" ? key : null;
    },
    setApiKey(provider, apiKey) {
      const change = writing.then(async () => {
        // A file that cannot be read is not written over: it may hold other keys.
        const { [provider]: _replaced, ...others } = await read(path);
        await write(path, apiKey === null ? others : { ...others, [provider]: { apiKey } });
      });
      writing = change.catch(() => undefined);
      return change;
    },
  };
}

async function read(path: string): Promise<KeyFile> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {};
    }
    throw new RelayError("storage");
  }
  try {
    const file: unknown = JSON.parse(text);
    if (typeof file === "object" && file !== null && !Array.isArray(file)) {
      return file as KeyFile;
    }
  } catch {
    // Not JSON: the same as any other unreadable file.
  }
  throw new RelayError("storage");
}

async function write(path: string, file: KeyFile): Promise<void> {
  const draft = `${path}.${process.pid}.new`;
  try {
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await writeFile(draft, `${JSON.stringify(file, null, 2)}\n`, { mode: 0o600 });
    await chmod(draft, 0o600);
    await rename(draft, path);
  } catch {
    throw new RelayError("storage");
  }
}
