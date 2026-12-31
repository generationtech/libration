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
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  defaultLibrationConfigV2,
  type LibrationConfigV2,
} from "../../config/v2/librationConfig";
import { ConfigShell } from "./ConfigShell";
import { SETTINGS_VIEWS, searchSettings, type SettingsEntry } from "./settingsSearch";

/** The Config panel asks the relay which keys it has; there is none here. */
beforeAll(() => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
});

const onClose = vi.fn();
const updateConfig = vi.fn();

function show(config: LibrationConfigV2 = defaultLibrationConfigV2()) {
  render(
    <ConfigShell workingV2Ref={{ current: config }} updateConfig={updateConfig} onClose={onClose} />,
  );
  return screen.getByRole("searchbox", { name: "Search settings" });
}

const results = () =>
  Array.from(document.querySelectorAll(".config-result"), (el) =>
    Array.from(el.children, (part) => part.textContent),
  );

describe("searchSettings", () => {
  const view = SETTINGS_VIEWS[0]!;
  const entry = (label: string, path: string[], phrases: string[] = []): SettingsEntry => ({
    view,
    label,
    path,
    phrases,
  });
  const entries = [
    entry("Main font", ["General", "Text"], ["Orbitron", "Zürich Sans"]),
    entry("Text size", ["Pins"]),
    entry("Eclipse", ["Layers"], ["Text under it"]),
  ];
  const found = (query: string) =>
    searchSettings(entries, query).map((match) => [match.entry.label, match.because]);

  it("puts names before places, and places before choices", () => {
    expect(found("text")).toEqual([
      ["Text size", null],
      ["Main font", null],
      ["Eclipse", "Text under it"],
    ]);
  });

  it("needs every word, from its start, and ignores case and accents", () => {
    expect(found("FONT gen")).toEqual([["Main font", null]]);
    expect(found("font pins")).toEqual([]);
    expect(found("ont")).toEqual([]);
    expect(found("zurich")).toEqual([["Main font", "Zürich Sans"]]);
    expect(found(" - ")).toEqual([]);
  });
});

describe("Settings search", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("finds every tab and topic by name", async () => {
    const field = show();
    await userEvent.click(field);
    for (const { path } of SETTINGS_VIEWS) {
      fireEvent.change(field, { target: { value: path.join(" ") } });
      const label = path[path.length - 1];
      const place = path.length > 1 ? path[0] : "Tab";
      expect(results(), path.join(" ")).toContainEqual([label, place]);
    }
    expect(updateConfig).not.toHaveBeenCalled();
  });

  it("goes to a setting in a topic that was not open", async () => {
    const field = show();
    await userEvent.type(field, "lunar locus");
    expect(screen.queryByRole("tab", { name: "Layers" })).toBeNull();
    const [first] = results();
    expect(first![0]).toBe("Lunar locus");
    await userEvent.type(field, "{Enter}");
    expect(field).toHaveValue("");
    expect(screen.getByRole("tab", { name: "Layers" })).toHaveAttribute("aria-selected", "true");
    expect(document.querySelector(".config-found")).toHaveTextContent("Lunar locus");
  });

  it("can go to one result after another in the same tab", async () => {
    const field = show();
    for (const [query, topic] of [
      ["planet symbol size", "spaceObjects"],
      ["cloud opacity", "weather"],
    ]) {
      await userEvent.type(field, `${query}{Enter}`);
      const layers = within(document.getElementById("config-panel-layers")!);
      expect(layers.getByRole("combobox", { name: "Layers topic" })).toHaveValue(topic);
    }
  });

  it("clears with Escape, and says when nothing is found", async () => {
    const closes = vi.fn();
    window.addEventListener("keydown", closes);
    const field = show();
    await userEvent.type(field, "zebra");
    expect(screen.getByText("No setting has “zebra”.")).toBeInTheDocument();
    closes.mockClear();
    await userEvent.type(field, "{Escape}");
    expect(field).toHaveValue("");
    expect(closes).not.toHaveBeenCalled();
    await userEvent.type(field, "{Escape}");
    expect(closes).toHaveBeenCalledOnce();
    window.removeEventListener("keydown", closes);
  });

  it("moves through results with the arrow keys", async () => {
    const field = show();
    await userEvent.type(field, "color{ArrowDown}{ArrowDown}");
    expect(document.activeElement).toBe(document.querySelectorAll(".config-result")[1]);
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(field).toHaveFocus();
  });
});
