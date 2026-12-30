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
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { WORKING_V2_LOCAL_STORAGE_KEY } from "./config/v2/workingV2Persistence";

const welcome = () => screen.queryByRole("region", { name: "Welcome to Libration" });
const stored = () => JSON.parse(localStorage.getItem(WORKING_V2_LOCAL_STORAGE_KEY)!);

describe("the first-visit welcome", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("shows once, and sets the place, the hours, and what to start with", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(welcome()).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox", { name: "Your place" }), "Tokyo");
    await user.click(screen.getByRole("button", { name: "24-hour" }));
    await user.click(screen.getByRole("button", { name: /^Quiet map/ }));
    expect(screen.getByRole("button", { name: /^Quiet map/, pressed: true })).toBeInTheDocument();
    expect(stored().chrome.displayTime).toMatchObject({
      topBandAnchor: { mode: "fixedCity", cityId: "city.tokyo" },
      topBandMode: "local24",
    });
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(welcome()).not.toBeInTheDocument();
    cleanup();
    render(<App />);
    expect(welcome()).not.toBeInTheDocument();
  });

  it("does not come back after it is closed with nothing chosen", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard("{Escape}");
    expect(welcome()).not.toBeInTheDocument();
    expect(localStorage.getItem(WORKING_V2_LOCAL_STORAGE_KEY)).toBeNull();
    cleanup();
    render(<App />);
    expect(welcome()).not.toBeInTheDocument();
  });

  it("can be shown again from the settings", async () => {
    const user = userEvent.setup();
    localStorage.setItem("libration.welcomed.v1", "yes");
    render(<App />);
    await user.keyboard("c");
    await user.click(screen.getByRole("tab", { name: "General" }));
    await user.click(screen.getByRole("button", { name: "Show it again" }));
    expect(welcome()).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
