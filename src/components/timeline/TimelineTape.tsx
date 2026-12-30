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

/** The moving part of the timeline: dates that slide under a fixed line marking the time shown. */

import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { EARLIEST_NAVIGABLE_MS, LATEST_NAVIGABLE_MS } from "../../app/timeNavigation";
import { clampSpanMs, timelineGrid, timelineTicks } from "./timelineScale";

/** Movement below this is a click, which goes to the time under the pointer. */
const DRAG_THRESHOLD_PX = 4;
const WHEEL_ZOOM_PER_PX = 0.0015;

export type TimelineTapeProps = {
  shownMs: () => number;
  spanMsRef: RefObject<number>;
  onSpan: (spanMs: number) => void;
  timeZone: string;
  hour12: boolean;
  /** The time shown, in words. */
  valueText: string;
  /** The clock is held from `onScrubStart` to `onScrubEnd`. */
  onScrubStart: () => void;
  onScrub: (utcMs: number) => void;
  onScrubEnd: () => void;
  onJump: (utcMs: number) => void;
  onKey: (event: KeyboardEvent) => void;
};

type Drag = { pointerId: number; startX: number; startMs: number; moved: boolean };

export function TimelineTape(props: TimelineTapeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) {
      return;
    }
    const colors = tapeColors(canvas);
    let drawn = "";
    let handle = 0;
    const frame = (): void => {
      handle = requestAnimationFrame(frame);
      const { shownMs, spanMsRef, timeZone, hour12 } = propsRef.current;
      const { clientWidth: width, clientHeight: height } = canvas;
      if (width === 0) {
        return;
      }
      const scale = window.devicePixelRatio || 1;
      const msPerPx = spanMsRef.current / width;
      const key = [
        // A quarter of a device pixel: finer motion than that cannot be seen.
        Math.round((shownMs() / msPerPx) * scale * 4),
        Math.round((Date.now() / msPerPx) * scale),
        msPerPx, width, height, scale, timeZone, hour12, colors.font(),
      ].join("|");
      if (key === drawn) {
        return;
      }
      drawn = key;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawTape(ctx, colors, { width, height, msPerPx, shownMs: shownMs(), timeZone, hour12 });
    };
    frame();
    // Not passive, so the page behind does not zoom or scroll with the tape.
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      const { spanMsRef, onSpan, onJump, shownMs } = propsRef.current;
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        onJump(shownMs() + event.deltaX * unit * (spanMsRef.current / canvas.clientWidth));
      } else {
        onSpan(clampSpanMs(spanMsRef.current * Math.exp(event.deltaY * unit * WHEEL_ZOOM_PER_PX)));
      }
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(handle);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  const msPerPx = (canvas: HTMLCanvasElement): number =>
    props.spanMsRef.current / Math.max(1, canvas.clientWidth);

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>): void => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - drag.startX;
    if (!drag.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD_PX) {
        return;
      }
      drag.moved = true;
      drag.startMs = props.shownMs();
      props.onScrubStart();
    }
    props.onScrub(drag.startMs - dx * msPerPx(event.currentTarget));
  };

  const onPointerEnd = (event: PointerEvent<HTMLCanvasElement>): void => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    dragRef.current = null;
    if (drag.moved) {
      props.onScrubEnd();
    } else if (event.type === "pointerup") {
      const box = event.currentTarget.getBoundingClientRect();
      const fromCenter = event.clientX - (box.left + box.width / 2);
      props.onJump(props.shownMs() + fromCenter * msPerPx(event.currentTarget));
    }
  };

  return (
    <canvas
      ref={canvasRef}
      className="timeline__tape"
      role="slider"
      tabIndex={0}
      aria-label="Time shown"
      aria-valuemin={EARLIEST_NAVIGABLE_MS / 1000}
      aria-valuemax={LATEST_NAVIGABLE_MS / 1000}
      aria-valuenow={Math.round(props.shownMs() / 1000)}
      aria-valuetext={props.valueText}
      onKeyDown={props.onKey}
      onPointerDown={(event) => {
        if (event.button !== 0 || dragRef.current) {
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startMs: 0,
          moved: false,
        };
      }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    />
  );
}

type TapeColors = {
  font: () => string;
  ivory: string;
  soft: string;
  faint: string;
  line: string;
  brass: string;
};

function tapeColors(canvas: HTMLCanvasElement): TapeColors {
  const style = getComputedStyle(canvas);
  const read = (name: string): string => style.getPropertyValue(name).trim();
  return {
    // Read each time: the size follows the screen.
    font: () => `${style.fontSize} ${style.fontFamily}`,
    ivory: read("--ivory"),
    soft: read("--ivory-soft"),
    faint: read("--ivory-faint"),
    line: read("--hairline-strong"),
    brass: read("--brass"),
  };
}

function drawTape(
  ctx: CanvasRenderingContext2D,
  colors: TapeColors,
  view: {
    width: number;
    height: number;
    msPerPx: number;
    shownMs: number;
    timeZone: string;
    hour12: boolean;
  },
): void {
  const { width, height, msPerPx, shownMs, timeZone, hour12 } = view;
  const centerX = width / 2;
  const xAt = (utcMs: number): number => centerX + (utcMs - shownMs) / msPerPx;
  // Labels start before the edge, so they slide out instead of vanishing.
  const reachMs = (centerX + 48) * msPerPx;
  const ticks = timelineTicks({
    fromMs: shownMs - reachMs,
    toMs: shownMs + reachMs,
    grid: timelineGrid(msPerPx),
    timeZone,
    hour12,
  });
  ctx.clearRect(0, 0, width, height);
  ctx.font = colors.font();
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const nowMs = Date.now();
  for (const tick of ticks) {
    const x = xAt(tick.utcMs);
    // What has not happened yet is quieter.
    ctx.globalAlpha = tick.utcMs > nowMs ? 0.55 : 1;
    ctx.fillStyle = tick.label ? colors.faint : colors.line;
    ctx.fillRect(Math.round(x), 0, 1, height * (tick.label ? 0.36 : 0.2));
    if (tick.label) {
      ctx.fillStyle = tick.strong ? colors.ivory : colors.soft;
      ctx.fillText(tick.label, x, height * 0.48);
    }
  }
  ctx.globalAlpha = 1;
  const nowX = xAt(nowMs);
  if (nowX > -8 && nowX < width + 8) {
    ctx.fillStyle = colors.ivory;
    ctx.beginPath();
    ctx.moveTo(nowX - 4, 0);
    ctx.lineTo(nowX + 4, 0);
    ctx.lineTo(nowX, 6);
    ctx.fill();
  }
  ctx.fillStyle = colors.brass;
  ctx.fillRect(Math.round(centerX) - 1, 0, 2, height * 0.44);
}
