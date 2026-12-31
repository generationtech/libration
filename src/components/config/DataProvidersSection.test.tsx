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
/** @vitest-environment happy-dom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RelayFailure } from "../../relay/relayClient";
import { DataProvidersSection } from "./DataProvidersSection";

const answer = (hasKey: boolean, lookupsWithoutKey: number | null = null) => ({
  providers: [{ id: "adsbLol" as const, hasKey }],
  lookupsWithoutKey,
});
const KEY = "a-key-of-my-own";

function show(hasKey = false) {
  const client = {
    status: vi.fn(async () => answer(hasKey)),
    setKey: vi.fn(async () => answer(true)),
    removeKey: vi.fn(async () => answer(false)),
  };
  render(<DataProvidersSection client={client} />);
  return client;
}

const field = (): HTMLInputElement => screen.getByLabelText("Key for adsb.lol");
const save = (key: string): void => {
  fireEvent.change(field(), { target: { value: key } });
  fireEvent.click(screen.getByRole("button", { name: "Save key" }));
};

describe("DataProvidersSection", () => {
  afterEach(cleanup);

  it("hands a key to the server and forgets it", async () => {
    const { setKey } = show();
    await vi.waitFor(() => expect(field()).toBeEnabled());
    save(` ${KEY} `);
    expect(await screen.findByText("The key is saved in this browser.")).toBeInTheDocument();
    expect(setKey).toHaveBeenCalledWith("adsbLol", KEY);
    expect(field().value).toBe("");
    expect(field().placeholder).toBe("A key is set");
    expect(document.body.innerHTML).not.toContain(KEY);
  });

  it("refuses what cannot be a key", async () => {
    const { setKey } = show();
    await vi.waitFor(() => expect(field()).toBeEnabled());
    save("short");
    expect(screen.getByText("This does not look like a key.")).toBeInTheDocument();
    expect(setKey).not.toHaveBeenCalled();
  });

  it("removes a key", async () => {
    const { removeKey } = show(true);
    fireEvent.click(await screen.findByRole("button", { name: "Remove key" }));
    expect(await screen.findByText("The key is removed.")).toBeInTheDocument();
    expect(removeKey).toHaveBeenCalledWith("adsbLol");
    expect(screen.queryByRole("button", { name: "Remove key" })).toBeNull();
  });

  it("says so when there is no server for it", async () => {
    const status = vi.fn(async () => {
      throw new RelayFailure({ code: "noRelay" });
    });
    render(<DataProvidersSection client={{ ...show(), status }} />);
    expect(await screen.findByText(/this copy is served without it/)).toBeInTheDocument();
  });

  it.each([
    [null, /Up to 500 lookups a day/],
    [25, /up to 25 lookups a day each/],
    [0, /you need a key/],
  ])("says what a visitor without a key gets (%s)", async (lookups, text) => {
    render(
      <DataProvidersSection client={{ ...show(), status: async () => answer(false, lookups) }} />,
    );
    expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
  });
});
