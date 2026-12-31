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

import type { AuroraGlow } from "../core/auroraGlow";

export const AURORA_KIND = "aurora" as const;

export type AuroraPayload = { readonly kind: typeof AURORA_KIND; readonly glow: AuroraGlow };

export function isAuroraPayload(data: unknown): data is AuroraPayload {
  return typeof data === "object" && data !== null && (data as { kind?: unknown }).kind === AURORA_KIND;
}
