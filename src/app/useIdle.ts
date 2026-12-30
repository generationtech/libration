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

import { useEffect, useState } from "react";

const INPUT_EVENTS = ["pointermove", "pointerdown", "keydown", "wheel", "focusin", "change"] as const;

/** True once `delayMs` pass without pointer, wheel, or keyboard input. Never true while `paused`. */
export function useIdle(delayMs: number, paused: boolean): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (paused) {
      setIdle(false);
      return;
    }
    let timer = 0;
    const restart = (): void => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), delayMs);
    };
    restart();
    for (const type of INPUT_EVENTS) {
      window.addEventListener(type, restart, { passive: true });
    }
    return () => {
      window.clearTimeout(timer);
      for (const type of INPUT_EVENTS) {
        window.removeEventListener(type, restart);
      }
    };
  }, [delayMs, paused]);
  return idle;
}
