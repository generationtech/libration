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
import { useCallback, useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useUserPresets } from "../../app/useUserPresets";
import {
  defaultLibrationConfigV2,
  normalizeLibrationConfig,
  type LibrationConfigV2,
} from "../../config/v2/librationConfig";
import { PresetsSection } from "./PresetsSection";

function Harness() {
  const ref = useRef(defaultLibrationConfigV2());
  const [, rerender] = useState(0);
  const updateConfig = useCallback((updater: (draft: LibrationConfigV2) => void) => {
    const draft = normalizeLibrationConfig(ref.current);
    updater(draft);
    ref.current = normalizeLibrationConfig(draft);
    rerender((n) => n + 1);
  }, []);
  const ui = useUserPresets(localStorage, ref, updateConfig);
  return <PresetsSection config={ref.current} ui={ui} />;
}

const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const names = () =>
  screen
    .queryAllByRole("button", { name: /^Delete / })
    .map((button) => button.getAttribute("aria-label")!.replace("Delete ", ""));

async function save(name: string): Promise<void> {
  await userEvent.type(screen.getByRole("textbox", { name: "New preset name" }), `${name}{Enter}`);
}

describe("PresetsSection", () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it("shows which presets are in use, and more than one can be", async () => {
    render(<Harness />);
    expect(screen.getByRole("button", { name: "Factory look is in use" })).toBeDisabled();
    await press("Use Night sky");
    await press("Use Large text");
    expect(screen.getByRole("button", { name: "Night sky is in use" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Large text is in use" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Use Factory look" })).toBeEnabled();
  });

  it("does not save without a name or without anything to keep", async () => {
    render(<Harness />);
    const saveButton = screen.getByRole("button", { name: "Save" });
    expect(saveButton).toBeDisabled();
    await userEvent.type(screen.getByRole("textbox", { name: "New preset name" }), "Wall");
    expect(saveButton).toBeEnabled();
    for (const part of ["Map and light", "Layers", "Instrument and fonts", "Pin style"]) {
      await userEvent.click(screen.getByRole("checkbox", { name: `Keep ${part}` }));
    }
    expect(saveButton).toBeDisabled();
  });

  it("puts a deleted or updated preset back", async () => {
    render(<Harness />);
    await save("Wall");
    await press("Use Night sky");
    await press("Update Wall");
    expect(screen.getByRole("button", { name: "Wall is in use" })).toBeInTheDocument();
    await press("Put it back");
    expect(screen.getByRole("button", { name: "Use Wall" })).toBeInTheDocument();

    await press("Delete Wall");
    expect(names()).toEqual([]);
    await press("Put it back");
    expect(names()).toEqual(["Wall"]);
    expect(screen.queryByRole("button", { name: "Put it back" })).not.toBeInTheDocument();
  });

  it("renames in place; Escape leaves the name and goes no further", async () => {
    let escapes = 0;
    const onKeyDown = () => (escapes += 1);
    render(<Harness />);
    await save("Wall");
    await press("Rename Wall");
    const field = () => screen.getByRole("textbox", { name: "New name for Wall" });
    expect(field()).toHaveFocus();
    window.addEventListener("keydown", onKeyDown);
    await userEvent.keyboard("{Escape}");
    window.removeEventListener("keydown", onKeyDown);
    expect(escapes).toBe(0);
    expect(names()).toEqual(["Wall"]);

    await press("Rename Wall");
    await userEvent.clear(field());
    await userEvent.keyboard("Office{Enter}");
    expect(names()).toEqual(["Office"]);
    expect(localStorage.getItem("libration.userPresets.v1")).toContain("Office");
  });
});
