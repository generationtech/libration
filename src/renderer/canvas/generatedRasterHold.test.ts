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

import { describe, expect, it } from "vitest";
import { createGeneratedRasterHold } from "./generatedRasterHold";

function setup() {
  const loaded = new Set<string>();
  const released: string[] = [];
  const hold = createGeneratedRasterHold({
    isLoaded: (src) => loaded.has(src),
    release: (src) => released.push(src),
  });
  return { hold, loaded, released };
}

describe("createGeneratedRasterHold", () => {
  it("shows the image before until the next one has loaded, then lets it go", () => {
    const { hold, loaded, released } = setup();
    loaded.add("blob:a");
    expect(hold.srcToDraw("clouds", "blob:a")).toBe("blob:a");
    expect(hold.srcToDraw("clouds", "blob:b")).toBe("blob:a");
    expect(released).toEqual([]);
    loaded.add("blob:b");
    expect(hold.srcToDraw("clouds", "blob:b")).toBe("blob:b");
    expect(released).toEqual(["blob:a"]);
  });

  it("does not bring back an image after the layer was gone for a frame", () => {
    const { hold, loaded, released } = setup();
    loaded.add("blob:a");
    hold.srcToDraw("clouds", "blob:a");
    hold.endFrame();
    expect(released).toEqual([]);
    hold.endFrame();
    expect(released).toEqual(["blob:a"]);
    expect(hold.srcToDraw("clouds", "blob:b")).toBe("blob:b");
  });

  it("leaves stored maps alone", () => {
    const { hold, released } = setup();
    expect(hold.srcToDraw("base", "/maps/a.jpg")).toBe("/maps/a.jpg");
    expect(hold.srcToDraw("base", "/maps/b.jpg")).toBe("/maps/b.jpg");
    hold.endFrame();
    expect(released).toEqual([]);
  });
});
