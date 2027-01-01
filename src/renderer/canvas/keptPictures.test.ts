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

import { describe, expect, it, vi } from "vitest";
import type { RenderPlan } from "../renderPlan/renderPlanTypes";
import { KeptPictures } from "./keptPictures";

function context(e = 0) {
  const transform = { a: 1, b: 0, c: 0, d: 1, e, f: 0 };
  const canvas = { width: 100, height: 50, ownerDocument: null as unknown };
  const ctx = {
    canvas,
    globalAlpha: 1,
    getTransform: () => transform,
    setTransform: vi.fn(),
    resetTransform: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    drawImage: vi.fn(),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, canvas, transform, drawImage: ctx.drawImage };
}

function setUp(canMakeCanvas = true) {
  const target = context();
  const made: ReturnType<typeof context>[] = [];
  target.canvas.ownerDocument = {
    createElement: () => {
      const own = context();
      made.push(own);
      return { getContext: () => (canMakeCanvas ? own.ctx : null) };
    },
  };
  const pictures = new KeptPictures();
  const drawPlan = vi.fn();
  const draw = (plan: RenderPlan, layerId = "a") => pictures.draw(target.ctx, layerId, plan, drawPlan);
  return { target, made, pictures, drawPlan, draw };
}

describe("KeptPictures", () => {
  it("draws a plan once, and its picture every time", () => {
    const { target, made, drawPlan, draw } = setUp();
    const plan: RenderPlan = { items: [] };
    draw(plan);
    draw(plan);
    expect(drawPlan).toHaveBeenCalledExactlyOnceWith(made[0]!.ctx);
    expect(target.drawImage).toHaveBeenCalledTimes(2);
  });

  it("draws anew for another plan, place or size", () => {
    const { target, drawPlan, draw } = setUp();
    const plan: RenderPlan = { items: [] };
    draw(plan);
    draw({ items: [] });
    draw(plan);
    target.transform.e = 5;
    draw(plan);
    target.canvas.width = 200;
    draw(plan);
    expect(drawPlan).toHaveBeenCalledTimes(5);
  });

  it("lets go of what is no longer shown", () => {
    const { pictures, made, draw } = setUp();
    const plan: RenderPlan = { items: [] };
    draw(plan, "a");
    draw(plan, "b");
    pictures.keepOnly(new Set(["b"]));
    draw(plan, "b");
    expect(made).toHaveLength(2);
    draw(plan, "a");
    expect(made).toHaveLength(3);
  });

  it("draws straight away where there can be no second canvas", () => {
    const { target, drawPlan, draw } = setUp(false);
    draw({ items: [] });
    expect(drawPlan).toHaveBeenCalledExactlyOnceWith(target.ctx);
  });
});
