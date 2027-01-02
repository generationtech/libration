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
import { CELESTRAK_PAUSE_MS, createCelestrakFetch } from "./celestrakFetch";

const URL_OF_ISS = "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544";

function setup(answer: () => Promise<Response> = async () => new Response("the elements")) {
  const kept = new Map<string, string>();
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  };
  const fetchFn = vi.fn(answer);
  const clock = { nowMs: 1_000_000 };
  /** As after a reload: only the storage stays. */
  const open = () => createCelestrakFetch({ fetchFn, storage, nowMs: () => clock.nowMs });
  return { clock, fetchFn, kept, open };
}

describe("createCelestrakFetch", () => {
  it("asks once in two hours, also after a reload, and gives the same answer again", async () => {
    const { clock, fetchFn, open } = setup();
    expect(await (await open()(URL_OF_ISS)).text()).toBe("the elements");
    clock.nowMs += CELESTRAK_PAUSE_MS - 1;
    const again = await open()(URL_OF_ISS);
    expect(await again.text()).toBe("the elements");
    expect(again.headers.get("content-type")).toBe("text/plain");
    expect(fetchFn).toHaveBeenCalledTimes(1);
    clock.nowMs += 1;
    await open()(URL_OF_ISS);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["an error", async () => new Response("no", { status: 403 })],
    ["no answer", async () => Promise.reject(new TypeError("offline"))],
  ])("leaves it alone for two hours after %s", async (_name, answer) => {
    const { clock, fetchFn, open } = setup(answer);
    await open()(URL_OF_ISS).catch(() => undefined);
    clock.nowMs += CELESTRAK_PAUSE_MS - 1;
    expect((await open()(URL_OF_ISS)).ok).toBe(false);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("remembers each address by itself", async () => {
    const other = `${URL_OF_ISS}&FORMAT=CSV`;
    const { fetchFn, open } = setup();
    await open()(URL_OF_ISS);
    await open()(other);
    await open()(URL_OF_ISS);
    await open()(other);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("lets other sources through", async () => {
    const { fetchFn, open } = setup();
    const ask = open();
    await ask("https://api.wheretheiss.at/v1/x");
    await ask("https://api.wheretheiss.at/v1/x");
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("keeps to it without storage, and with a broken note in it", async () => {
    const { fetchFn } = setup();
    const ask = createCelestrakFetch({ fetchFn, storage: null, nowMs: () => 5 });
    await ask(URL_OF_ISS);
    await ask(URL_OF_ISS);
    expect(fetchFn).toHaveBeenCalledTimes(1);

    const broken = setup();
    broken.kept.set(`libration.celestrak.v2 ${URL_OF_ISS}`, "{");
    expect((await broken.open()(URL_OF_ISS)).ok).toBe(true);
  });
});
