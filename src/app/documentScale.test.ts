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

// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from "vitest";
import { followPresentationScale } from "./documentScale";

const root = document.documentElement;
const original = { width: window.innerWidth, height: window.innerHeight };

function resizeTo(width: number, height: number): void {
  Object.assign(window, { innerWidth: width, innerHeight: height });
  window.dispatchEvent(new Event("resize"));
}

describe("followPresentationScale", () => {
  afterEach(() => {
    Object.assign(window, { innerWidth: original.width, innerHeight: original.height });
  });

  it("doubles the root font size on a 4K screen and leaves 1080p alone", () => {
    resizeTo(1920, 1080);
    const stop = followPresentationScale(window);
    expect(root.style.fontSize).toBe("");
    resizeTo(3840, 2160);
    expect(root.style.fontSize).toBe("200%");
    resizeTo(1920, 1080);
    expect(root.style.fontSize).toBe("");
    stop();
  });

  it("restores the root font size and stops following once stopped", () => {
    resizeTo(3840, 2160);
    const stop = followPresentationScale(window);
    stop();
    expect(root.style.fontSize).toBe("");
    resizeTo(3840, 2160);
    expect(root.style.fontSize).toBe("");
  });
});
