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
import { describe, expect, it, vi } from "vitest";
import { createRelayClient } from "./relayClient";

const answering = (body: string, status = 200) =>
  vi.fn<typeof fetch>(async () => new Response(body, { status }));

describe("relay client", () => {
  it("marks its requests as this app's own", async () => {
    const fetchFn = answering('{"relay":1,"providers":[]}');
    await createRelayClient(fetchFn).setKey("adsbLol", "abcdefgh");
    const [path, init] = fetchFn.mock.calls[0]!;
    expect(path).toBe("/relay/providers/adsbLol/key");
    expect(init).toMatchObject({ method: "PUT", body: '{"apiKey":"abcdefgh"}', headers: { "x-libration": "1" } });
  });

  it("passes on what the relay reports", async () => {
    const client = createRelayClient(answering('{"relay":1,"problem":{"code":"quota","retryAtMs":5}}', 429));
    await expect(client.flight("DLH401")).rejects.toMatchObject({ problem: { code: "quota", retryAtMs: 5 } });
  });

  it("knows a server without a relay by its answer, or by none", async () => {
    const pages = [answering("<!doctype html>"), answering('{"some":"json"}'), answering("null")];
    const offline = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline"));
    for (const fetchFn of [...pages, offline]) {
      await expect(createRelayClient(fetchFn).status()).rejects.toMatchObject({ problem: { code: "noRelay" } });
    }
  });
});
