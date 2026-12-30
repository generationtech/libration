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
import type { FrameProfiler, FrameTiming } from "../../core/frameProfiler";
import "./PerformanceOverlay.css";

const REFRESH_MS = 500;
const STEP_ROWS = 10;

/** Recent frame timings. Mounted only while shown, and the profiler runs only then. */
export function PerformanceOverlay({ profiler }: { profiler: FrameProfiler }) {
  const [summary, setSummary] = useState(() => profiler.summary());
  useEffect(() => {
    profiler.setEnabled(true);
    const timer = window.setInterval(() => setSummary(profiler.summary()), REFRESH_MS);
    return () => {
      window.clearInterval(timer);
      profiler.setEnabled(false);
    };
  }, [profiler]);

  return (
    <div
      className="performance-overlay"
      data-testid="performance-overlay"
      data-frames={summary?.frames ?? 0}
    >
      <table>
        <thead>
          <tr>
            <th>{summary ? `${(1000 / summary.interval.medianMs).toFixed(0)} fps` : "measuring"}</th>
            <th>median ms</th>
            <th>p95 ms</th>
          </tr>
        </thead>
        {summary ? (
          <tbody>
            <TimingRow label="frame interval" timing={summary.interval} />
            <TimingRow label="frame work" timing={summary.work} />
            {summary.steps.slice(0, STEP_ROWS).map((step) => (
              <TimingRow key={step.step} label={step.step} timing={step} />
            ))}
          </tbody>
        ) : null}
      </table>
    </div>
  );
}

function TimingRow({ label, timing }: { label: string; timing: FrameTiming }) {
  return (
    <tr data-step={label}>
      <td>{label}</td>
      <td>{timing.medianMs.toFixed(2)}</td>
      <td>{timing.p95Ms.toFixed(2)}</td>
    </tr>
  );
}
