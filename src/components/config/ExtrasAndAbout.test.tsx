/** @vitest-environment happy-dom */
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

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LICENCES, REGISTER } from "../../licensing/register";
import { USER_FONT_SLOTS } from "../../userFonts/userFontSlots";
import { AboutTab } from "./AboutTab";
import { UserFontsSection } from "./UserFontsSection";

afterEach(cleanup);

describe("AboutTab", () => {
  it("credits everything in the register, with its licence and source", () => {
    render(<AboutTab />);
    const text = document.body.textContent ?? "";
    for (const entry of REGISTER) {
      expect(text, entry.id).toContain(entry.credit);
      expect(text, entry.id).toContain(LICENCES[entry.licence].name);
      expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toContain(entry.source);
    }
  });

  it("offers the source code, the license, and the notices", () => {
    render(<AboutTab />);
    expect(screen.getByRole("link", { name: "Source code" })).toHaveAttribute("href", expect.stringContaining("https://"));
    expect(screen.getByRole("link", { name: "License of Libration" })).toHaveAttribute("href", "/LICENSE.txt");
    expect(screen.getByRole("link", { name: /All notices/ })).toHaveAttribute("href", "/THIRD_PARTY_NOTICES.txt");
  });
});

describe("UserFontsSection", () => {
  const show = (inUse: ReadonlySet<string> = new Set(), fromExtras: ReadonlySet<string> = new Set()) => {
    const fonts = {
      inUse: () => inUse,
      fromExtras: () => fromExtras,
      subscribe: () => () => undefined,
      restore: async () => undefined,
      add: vi.fn(async () => ({ added: [USER_FONT_SLOTS[2]!], unknown: ["notes.zip"], isKept: false })),
      remove: vi.fn(async () => undefined),
    };
    render(<UserFontsSection fonts={fonts} />);
    return fonts;
  };

  it("says what stands in for each original, and where the author offers it", () => {
    show();
    expect(screen.getByText("Wallpoet stands in")).toBeInTheDocument();
    expect(screen.getByText("Libration Flip stands in")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kremlin at DaFont" })).toHaveAttribute(
      "href",
      "https://www.dafont.com/kremlin.font",
    );
  });

  it("adds the chosen files and says what became of each", async () => {
    const { add } = show();
    const file = new File(["x"], "kremlin.zip");
    fireEvent.change(screen.getByLabelText("Font files"), { target: { files: [file] } });
    expect(
      await screen.findByText(/In use now: Kremlin\. None of these fonts found in: notes\.zip\. .*again after a reload/),
    ).toBeInTheDocument();
    expect(add).toHaveBeenCalledWith([file]);
  });

  it("says which come from the extras folder, and does not offer to remove them", () => {
    const all = new Set(USER_FONT_SLOTS.map(({ id }) => id));
    show(all, new Set(["computer"]));
    expect(screen.getByText("All three are in use.")).toBeInTheDocument();
    expect(screen.getByText(/From the extras folder of this copy\. By Miles Inc/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove Computer" })).toBeNull();
    expect(screen.getByRole("button", { name: "Remove Kremlin" })).toBeInTheDocument();
  });

  it("removes one that is in use", async () => {
    const { remove } = show(new Set(["kremlin"]));
    fireEvent.click(screen.getByRole("button", { name: "Remove Kremlin" }));
    expect(await screen.findByText("Kremlin is removed.")).toBeInTheDocument();
    expect(remove).toHaveBeenCalledWith("kremlin");
  });
});
