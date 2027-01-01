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
import type { RenderPlan } from "../renderPlan/renderPlanTypes";

type Picture = {
  readonly ctx: CanvasRenderingContext2D;
  plan: RenderPlan | null;
  /** Where on the canvas it was drawn, and how opaque. */
  place: string;
};

/**
 * Pictures of plans that take long to draw and come again unchanged ({@link RenderPlan.isKept}), one for
 * each layer.
 */
export class KeptPictures {
  private readonly pictures = new Map<string, Picture>();

  /** Draws the plan with `drawPlan`, or its picture if there is one. */
  draw(
    ctx: CanvasRenderingContext2D,
    layerId: string,
    plan: RenderPlan,
    drawPlan: (ctx: CanvasRenderingContext2D) => void,
  ): void {
    const picture = this.pictures.get(layerId) ?? newPicture(ctx.canvas.ownerDocument);
    if (picture === null) {
      drawPlan(ctx);
      return;
    }
    this.pictures.set(layerId, picture);
    const { width, height } = ctx.canvas;
    const transform = ctx.getTransform();
    const { a, b, c, d, e, f } = transform;
    const place = [width, height, a, b, c, d, e, f, ctx.globalAlpha].join();
    if (picture.plan !== plan || picture.place !== place) {
      // This also clears it, and everything that was set on it.
      picture.ctx.canvas.width = width;
      picture.ctx.canvas.height = height;
      picture.ctx.setTransform(transform);
      picture.ctx.globalAlpha = ctx.globalAlpha;
      drawPlan(picture.ctx);
      picture.plan = plan;
      picture.place = place;
    }
    ctx.save();
    ctx.resetTransform();
    ctx.globalAlpha = 1;
    ctx.drawImage(picture.ctx.canvas, 0, 0);
    ctx.restore();
  }

  /** Lets go of the pictures of all other layers: each is as large as the display. */
  keepOnly(layerIds: ReadonlySet<string>): void {
    for (const layerId of [...this.pictures.keys()]) {
      if (!layerIds.has(layerId)) {
        this.pictures.delete(layerId);
      }
    }
  }
}

function newPicture(document: Document): Picture | null {
  const ctx = document.createElement("canvas").getContext("2d");
  return ctx && { ctx, plan: null, place: "" };
}
