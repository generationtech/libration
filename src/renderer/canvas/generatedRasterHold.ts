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

/**
 * Keeps the image a layer shows until the next one has loaded.
 *
 * A generated image (`blob:`) stands for one moment and is replaced as time moves. Drawing nothing
 * while its successor loads would make the layer blink; keeping every one would fill the memory.
 */
export type GeneratedRasterHold = Readonly<{
  /** The image to draw for the layer: `src` once it has loaded, until then the one before. */
  srcToDraw(layerId: string, src: string): string;
  /** Lets go of the images of layers that asked for none since the last call. */
  endFrame(): void;
}>;

export function createGeneratedRasterHold(
  images: Readonly<{ isLoaded: (src: string) => boolean; release: (src: string) => void }>,
): GeneratedRasterHold {
  const shown = new Map<string, string>();
  const asked = new Set<string>();
  return {
    srcToDraw(layerId, src) {
      const before = shown.get(layerId);
      if (!src.startsWith("blob:") && before === undefined) return src;
      asked.add(layerId);
      if (before === src) return src;
      if (!images.isLoaded(src)) return before ?? src;
      if (before !== undefined) images.release(before);
      shown.set(layerId, src);
      return src;
    },
    endFrame() {
      for (const [layerId, src] of shown) {
        if (asked.has(layerId)) continue;
        images.release(src);
        shown.delete(layerId);
      }
      asked.clear();
    },
  };
}
