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
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { saveSetupTurns } from "./config/setupTurns";
import { defaultLibrationConfigV2 } from "./config/v2/librationConfig";
import { persistWorkingV2, WORKING_V2_LOCAL_STORAGE_KEY } from "./config/v2/workingV2Persistence";

const list = () => screen.getByRole("list", { name: "Setups that take turns" });
const shownNow = () => within(list()).getByText("Shown now").parentElement!.textContent;

async function openGeneral(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.keyboard("c");
  await user.click(screen.getByRole("tab", { name: "General" }));
}

describe("setups that take turns", () => {
  beforeEach(() => {
    localStorage.clear();
    persistWorkingV2(localStorage, defaultLibrationConfigV2());
  });
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    localStorage.clear();
  });

  it("are chosen in the panel, and leave the stored settings alone", async () => {
    const user = userEvent.setup();
    const stored = localStorage.getItem(WORKING_V2_LOCAL_STORAGE_KEY);
    render(<App />);
    await openGeneral(user);
    const add = () => screen.getByRole("combobox", { name: "Add a setup to the list" });
    await user.selectOptions(add(), "Quiet map");
    await user.selectOptions(add(), "Large text");
    await user.click(screen.getByRole("checkbox", { name: "Setups take turns" }));
    expect(shownNow()).toContain("Quiet map");
    expect(screen.getByRole("button", { name: "Quiet map is in use" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Show the next one" }));
    expect(shownNow()).toContain("Large text");
    expect(screen.getByRole("button", { name: "Use Quiet map" })).toBeEnabled();
    expect(localStorage.getItem(WORKING_V2_LOCAL_STORAGE_KEY)).toBe(stored);
    await user.click(screen.getByRole("checkbox", { name: "Setups take turns" }));
    expect(screen.getByRole("button", { name: "Use Large text" })).toBeEnabled();
  });

  it("go on by themselves, but not while the settings are open", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    const user = userEvent.setup({ delay: null });
    saveSetupTurns(localStorage, {
      on: true,
      by: "interval",
      everyMinutes: 1,
      turns: [
        { setup: "builtIn:quiet", fromMinute: 0 },
        { setup: "builtIn:largeText", fromMinute: 0 },
      ],
    });
    render(<App />);
    await openGeneral(user);
    expect(shownNow()).toContain("Quiet map");
    act(() => void vi.advanceTimersByTime(120_000));
    expect(shownNow()).toContain("Quiet map");
    await user.keyboard("{Escape}");
    act(() => void vi.advanceTimersByTime(61_000));
    await openGeneral(user);
    expect(shownNow()).toContain("Large text");
  });
});
