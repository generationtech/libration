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

import { presentationScaleForSize } from "./renderBridge";

/**
 * Keeps the root font size at the presentation scale, so controls sized in rem grow with the
 * instrument on a large screen. A percentage, so a reader's own browser font size still counts.
 * Returns a function that stops following the window.
 */
export function followPresentationScale(win: Window): () => void {
  const root = win.document.documentElement;
  const apply = (): void => {
    const scale = presentationScaleForSize(win.innerWidth, win.innerHeight);
    root.style.fontSize = scale === 1 ? "" : `${scale * 100}%`;
  };
  apply();
  win.addEventListener("resize", apply);
  return () => {
    win.removeEventListener("resize", apply);
    root.style.fontSize = "";
  };
}
