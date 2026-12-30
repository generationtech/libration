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

/** Reports how long a named step of the frame takes. Steps must not nest. */
export interface FrameProbe {
  measure<T>(step: string, run: () => T): T;
}

export const NO_FRAME_PROBE: FrameProbe = { measure: (_step, run) => run() };

export type FrameTiming = { medianMs: number; p95Ms: number };

export type FrameProfileSummary = {
  frames: number;
  /** From the start of one frame to the start of the next. */
  interval: FrameTiming;
  /** Main-thread time inside the frame. */
  work: FrameTiming;
  /** Steps of the latest frame, most expensive first. */
  steps: (FrameTiming & { step: string })[];
};

type FrameRecord = { intervalMs: number | null; workMs: number; steps: Map<string, number> };

/** Frames kept: two seconds at 60 Hz. */
export const FRAME_PROFILE_WINDOW = 120;

/**
 * Times the steps of recent frames while enabled, and only calls through otherwise.
 *
 * It sees main-thread time. A GPU-backed canvas defers drawing past the call, so a
 * frame held up there shows as an interval longer than the work.
 */
export class FrameProfiler implements FrameProbe {
  private records: FrameRecord[] = [];
  private current: Map<string, number> | null = null;
  private lastStartMs: number | null = null;
  private isEnabled = false;

  constructor(private readonly clockMs: () => number = () => performance.now()) {}

  get enabled(): boolean {
    return this.isEnabled;
  }

  setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    this.records = [];
    this.lastStartMs = null;
  }

  frame(run: () => void): void {
    if (!this.isEnabled) {
      run();
      return;
    }
    const startMs = this.clockMs();
    const steps = new Map<string, number>();
    this.current = steps;
    try {
      run();
    } finally {
      this.current = null;
    }
    this.records.push({
      intervalMs: this.lastStartMs === null ? null : startMs - this.lastStartMs,
      workMs: this.clockMs() - startMs,
      steps,
    });
    this.lastStartMs = startMs;
    if (this.records.length > FRAME_PROFILE_WINDOW) {
      this.records.shift();
    }
  }

  measure<T>(step: string, run: () => T): T {
    const steps = this.current;
    if (!steps) {
      return run();
    }
    const startMs = this.clockMs();
    try {
      return run();
    } finally {
      steps.set(step, (steps.get(step) ?? 0) + this.clockMs() - startMs);
    }
  }

  /** Null until two frames have been seen. */
  summary(): FrameProfileSummary | null {
    const { records } = this;
    const latest = records[records.length - 1];
    if (!latest || records.length < 2) {
      return null;
    }
    const steps = [...latest.steps.keys()].map((step) => ({
      step,
      ...timingOf(records.flatMap((r) => r.steps.get(step) ?? [])),
    }));
    return {
      frames: records.length,
      interval: timingOf(records.flatMap((r) => r.intervalMs ?? [])),
      work: timingOf(records.map((r) => r.workMs)),
      steps: steps.sort((a, b) => b.medianMs - a.medianMs),
    };
  }
}

function timingOf(valuesMs: number[]): FrameTiming {
  const sorted = [...valuesMs].sort((a, b) => a - b);
  const at = (fraction: number): number =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0;
  return { medianMs: at(0.5), p95Ms: at(0.95) };
}
