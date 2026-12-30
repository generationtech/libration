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
 * Deterministic per-channel **display-style gamma adjustment** on sRGB 8-bit samples in place.
 *
 * For each R/G/B byte `c` (0–255), the transform is:
 *
 * ```txt
 * c' = round( clamp( (c / 255)^γ, 0, 1 ) * 255 )
 * ```
 *
 * - **α is unchanged** (byte-for-byte).
 * - **γ = 1** is a no-op.
 * - **γ &lt; 1** brightens (lifts) midtones: e.g. mid gray moves toward white.
 * - **γ &gt; 1** deepens (darkens) midtones: e.g. mid gray moves toward black.
 *
 * This matches common “gamma” sliders in imaging tools: raise γ to add weight in darks (e.g. bring
 * out detail on Blue Marble) or lower γ to open shadows.
 */
export function applyBaseMapGammaToRgba8(
  rgba: Uint8ClampedArray,
  gamma: number,
): void {
  if (gamma === 1 || !Number.isFinite(gamma)) {
    return;
  }
  const adjusted = new Uint8Array(256);
  for (let c = 0; c < 256; c++) {
    adjusted[c] = Math.round(255 * Math.max(0, Math.min(1, Math.pow(c / 255, gamma))));
  }
  const n = rgba.length;
  for (let i = 0; i < n; i += 4) {
    if (rgba[i + 3] === 0) {
      continue;
    }
    rgba[i] = adjusted[rgba[i]!]!;
    rgba[i + 1] = adjusted[rgba[i + 1]!]!;
    rgba[i + 2] = adjusted[rgba[i + 2]!]!;
  }
}
