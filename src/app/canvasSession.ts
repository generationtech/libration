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

/** Runs the app on one canvas: backend, resize, pointer input, and the frame loop. */

import { addEquirectBaseMapImageLoadFailure } from "../layers/baseMapEquirectImageExclusions";
import { CanvasRenderBackend } from "../renderer/canvasRenderBackend";
import { renderAppFrame, type AppFrameListener, type AppSession } from "./appFrame";
import { createViewportFromCanvas } from "./renderBridge";
import { runAnimationFrameLoop } from "./renderLoop";
import { attachScenePointerInput } from "./scenePointerInput";

/** Starts drawing; the returned function stops and releases the canvas. */
export function startCanvasSession(
  canvas: HTMLCanvasElement,
  session: AppSession,
  listener: AppFrameListener,
): () => void {
  let stopped = false;
  let frameNumber = 0;
  let stopLoop: (() => void) | null = null;

  const renderFrame = (): void => {
    if (stopped) return;
    frameNumber += 1;
    session.profiler.frame(() =>
      renderAppFrame(session, listener, canvas, backend, frameNumber),
    );
  };
  const backend = new CanvasRenderBackend(
    canvas,
    renderFrame,
    addEquirectBaseMapImageLoadFailure,
    session.profiler,
  );
  const onResize = (): void => {
    if (stopped) return;
    backend.resize(createViewportFromCanvas(canvas));
    renderFrame();
  };
  const resizeObserver =
    typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
  resizeObserver?.observe(canvas);
  const detachPointerInput = attachScenePointerInput(canvas, session.view);

  void (async () => {
    await backend.initialize(createViewportFromCanvas(canvas));
    if (stopped) {
      backend.dispose();
      return;
    }
    stopLoop = runAnimationFrameLoop(renderFrame);
    window.addEventListener("resize", onResize);
  })();

  return () => {
    stopped = true;
    detachPointerInput();
    session.view.layout = null;
    resizeObserver?.disconnect();
    stopLoop?.();
    window.removeEventListener("resize", onResize);
    backend.dispose();
  };
}
