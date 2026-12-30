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
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { UserPresetsUi } from "../../app/useUserPresets";
import { takeParts } from "../../config/v2/configParts";
import { defaultLibrationConfigV2 } from "../../config/v2/librationConfig";
import { writeSettingsFile } from "../../config/v2/settingsFile";
import { SettingsFileSection } from "./SettingsFileSection";

const config = defaultLibrationConfigV2();
const preset = { name: "Wall", ...takeParts(config, ["layers"]) };

function show(added = 1) {
  const ui = { presets: [], use: vi.fn(), add: vi.fn(() => added) };
  render(<SettingsFileSection config={config} ui={ui as unknown as UserPresetsUi} />);
  return ui;
}

const open = (text: string) =>
  userEvent.upload(
    screen.getByLabelText("Settings file"),
    new File([text], "wall.json", { type: "application/json" }),
  );

describe("SettingsFileSection", () => {
  afterEach(cleanup);

  it("shows what is in a file and changes nothing until asked", async () => {
    const ui = show();
    await open(writeSettingsFile({ config, presets: [preset] }, Date.UTC(2030, 5, 15, 12)));
    expect(await screen.findByText("wall.json")).toBeInTheDocument();
    expect(screen.getByText("Saved June 15, 2030")).toBeInTheDocument();
    expect(ui.use).not.toHaveBeenCalled();
    expect(ui.add).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Use these settings" }));
    expect(ui.use).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "Add 1 preset" }));
    expect(ui.add).toHaveBeenCalledWith([preset]);
    expect(screen.getByRole("status")).toHaveTextContent("1 preset added to yours.");
  });

  it("says when there was nothing new, and when a file cannot be used", async () => {
    show(0);
    await open(writeSettingsFile({ presets: [preset] }, 0));
    await userEvent.click(await screen.findByRole("button", { name: "Add 1 preset" }));
    expect(screen.queryByRole("button", { name: "Use these settings" })).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("You already have every preset");
    await open("hello");
    expect(await screen.findByText("This is not a file saved by Libration.")).toBeInTheDocument();
    expect(screen.queryByText("wall.json")).toBeNull();
  });
});
